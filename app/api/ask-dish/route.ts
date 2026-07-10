import { NextRequest, NextResponse } from 'next/server';
import { streamObject } from 'ai';
import { verifyAuth } from '@/lib/auth';
import { checkAndIncrementRateLimit } from '@/lib/rate-limit';
import { isFoodRelated } from '@/lib/guardrails';
import { getRedis } from '@/lib/redis';
import { getGoogleProvider, GEMINI_MODEL, DISH_SYSTEM_PROMPT, DishQuerySchema } from '@/lib/gemini';
import { resolveFoodImage } from '@/lib/image-resolver';
import { createSSEStream } from '@/lib/sse';
import type { AskDishEvent, StreamedDish } from '@/lib/sse-events';

function normalizeQuery(q: string): string {
  return q.toLowerCase().trim().replace(/\s+/g, ' ');
}

const failMessage = () => ({ event: 'error' as const, data: { message: 'Failed to get dish info. Please try again.' } });

export async function POST(req: NextRequest) {
  const uid = await verifyAuth(req);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { query?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { query } = body;
  if (!query || typeof query !== 'string') {
    return NextResponse.json({ error: 'Missing query' }, { status: 400 });
  }

  if (query.length > 300) {
    return NextResponse.json({ error: 'Query too long (max 300 characters)' }, { status: 400 });
  }

  const foodRelated = await isFoodRelated(query);
  if (!foodRelated) {
    return NextResponse.json(
      { error: 'I can only help with food and menu questions!' },
      { status: 400 }
    );
  }

  const cacheKey = `dish:${normalizeQuery(query)}`;
  const cached = await getRedis().get<string>(cacheKey);
  if (cached) {
    const cachedDish = (typeof cached === 'string' ? JSON.parse(cached) : cached) as StreamedDish;
    return createSSEStream<AskDishEvent>(async (send) => {
      send({ event: 'dish', data: cachedDish });
      send({ event: 'done', data: {} });
    }, failMessage);
  }

  const { allowed } = await checkAndIncrementRateLimit(uid);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Daily limit reached. Try again tomorrow!' },
      { status: 429 }
    );
  }

  return createSSEStream<AskDishEvent>(async (send) => {
    const result = streamObject({
      model: getGoogleProvider()(GEMINI_MODEL),
      schema: DishQuerySchema,
      system: DISH_SYSTEM_PROMPT,
      temperature: 0,
      messages: [{ role: 'user', content: query }],
    });

    // If the stream throws before we reach `await result.object` below,
    // that promise would otherwise be left rejected with no handler.
    result.object.catch(() => {});

    // Kick off the image lookup as soon as the text fields are structurally
    // complete, rather than waiting for the whole stream to settle.
    let imagePromise: Promise<string> | null = null;

    for await (const partial of result.partialObjectStream) {
      if (!imagePromise && partial.name && partial.description && partial.similar_to && partial.flavor_tags) {
        imagePromise = resolveFoodImage(partial.name);
      }
    }

    const final = await result.object;

    if (final.error === 'not_food_related') {
      send({ event: 'not_food_related', data: {} });
      return;
    }

    const imageUrl = await (imagePromise ?? resolveFoodImage(final.name ?? query));
    const dish: StreamedDish = {
      name: final.name ?? query,
      description: final.description ?? '',
      similar_to: final.similar_to ?? [],
      flavor_tags: final.flavor_tags ?? [],
      image_url: imageUrl,
    };

    await getRedis().set(cacheKey, JSON.stringify(dish), { ex: 60 * 60 * 24 * 30 });

    send({ event: 'dish', data: dish });
    send({ event: 'done', data: {} });
  }, failMessage);
}
