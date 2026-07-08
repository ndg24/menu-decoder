import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { checkAndIncrementRateLimit } from '@/lib/rate-limit';
import { isFoodRelated } from '@/lib/guardrails';
import { getRedis } from '@/lib/redis';
import { getGemini, GEMINI_MODEL, DISH_SYSTEM_PROMPT, DISH_RESPONSE_SCHEMA } from '@/lib/gemini';
import { resolveFoodImage } from '@/lib/image-resolver';

function normalizeQuery(q: string): string {
  return q.toLowerCase().trim().replace(/\s+/g, ' ');
}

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
    return NextResponse.json(typeof cached === 'string' ? JSON.parse(cached) : cached);
  }

  const { allowed } = await checkAndIncrementRateLimit(uid);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Daily limit reached. Try again tomorrow!' },
      { status: 429 }
    );
  }

  let parsed: { name?: string; description?: string; similar_to?: string[]; flavor_tags?: string[]; error?: string };
  try {
    const response = await getGemini().models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: 'user', parts: [{ text: query }] }],
      config: {
        systemInstruction: DISH_SYSTEM_PROMPT,
        temperature: 0,
        maxOutputTokens: 400,
        responseMimeType: 'application/json',
        responseSchema: DISH_RESPONSE_SCHEMA,
      },
    });

    parsed = JSON.parse(response.text ?? '');
  } catch {
    return NextResponse.json({ error: 'Failed to get dish info. Please try again.' }, { status: 500 });
  }

  if (parsed.error === 'not_food_related') {
    return NextResponse.json(
      { error: 'I can only help with food and menu questions!' },
      { status: 400 }
    );
  }

  const imageUrl = await resolveFoodImage(parsed.name ?? query);
  const result = { ...parsed, image_url: imageUrl };

  await getRedis().set(cacheKey, JSON.stringify(result), { ex: 60 * 60 * 24 * 30 });

  return NextResponse.json(result);
}
