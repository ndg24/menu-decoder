import { NextRequest, NextResponse } from 'next/server';
import { streamObject } from 'ai';
import { verifyAuth } from '@/lib/auth';
import { checkAndIncrementRateLimit } from '@/lib/rate-limit';
import { getGoogleProvider, GEMINI_MODEL, MENU_SYSTEM_PROMPT, MenuAnalysisSchema, DishSchema } from '@/lib/gemini';
import { resolveFoodImage } from '@/lib/image-resolver';
import { createSSEStream } from '@/lib/sse';
import type { AnalyzeMenuEvent, StreamedDish } from '@/lib/sse-events';
import type { z } from 'zod';

type Dish = z.infer<typeof DishSchema>;
type PartialDishes = ReadonlyArray<Partial<Dish> | undefined> | undefined;

function flushDish(dish: Dish, send: (evt: AnalyzeMenuEvent) => void): Promise<void> {
  return resolveFoodImage(dish.name).then((image_url) => {
    const streamedDish: StreamedDish = { ...dish, image_url };
    send({ event: 'dish', data: streamedDish });
  });
}

export async function POST(req: NextRequest) {
  const uid = await verifyAuth(req);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { allowed } = await checkAndIncrementRateLimit(uid);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Daily limit reached. Try again tomorrow!' },
      { status: 429 }
    );
  }

  let body: { image?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { image, mimeType } = body;
  if (!image || !mimeType) {
    return NextResponse.json({ error: 'Missing image or mimeType' }, { status: 400 });
  }

  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedMimes.includes(mimeType)) {
    return NextResponse.json({ error: 'Invalid image type' }, { status: 400 });
  }

  return createSSEStream<AnalyzeMenuEvent>(
    async (send) => {
      const result = streamObject({
        model: getGoogleProvider()(GEMINI_MODEL),
        schema: MenuAnalysisSchema,
        system: MENU_SYSTEM_PROMPT,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'file', data: image, mediaType: mimeType },
              { type: 'text', text: 'Please analyze this menu.' },
            ],
          },
        ],
      });

      // If the stream throws before we reach `await result.object` below,
      // that promise would otherwise be left rejected with no handler.
      result.object.catch(() => {});

      let nextIndexToEmit = 0;
      const pending: Promise<void>[] = [];

      for await (const partial of result.partialObjectStream) {
        const dishes = partial.dishes as PartialDishes;
        const sealedUpTo = Math.max(0, (dishes?.length ?? 0) - 1);

        while (nextIndexToEmit < sealedUpTo) {
          const parsed = DishSchema.safeParse(dishes![nextIndexToEmit]);
          if (parsed.success) {
            pending.push(flushDish(parsed.data, send));
          }
          nextIndexToEmit += 1;
        }
      }

      const final = await result.object;

      if (final.error === 'not_a_menu') {
        send({ event: 'not_a_menu', data: {} });
        return;
      }

      const finalDishes = final.dishes ?? [];
      for (let i = nextIndexToEmit; i < finalDishes.length; i++) {
        pending.push(flushDish(finalDishes[i], send));
      }

      await Promise.all(pending);
      send({ event: 'done', data: { count: finalDishes.length } });
    },
    () => ({ event: 'error', data: { message: 'Failed to analyze menu. Please try again.' } })
  );
}
