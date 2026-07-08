import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { checkAndIncrementRateLimit } from '@/lib/rate-limit';
import { getGemini, GEMINI_MODEL, MENU_SYSTEM_PROMPT, MENU_RESPONSE_SCHEMA } from '@/lib/gemini';
import { resolveFoodImage } from '@/lib/image-resolver';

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

  let parsed: { dishes?: unknown[]; error?: string };
  try {
    const response = await getGemini().models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: image } },
            { text: 'Please analyze this menu.' },
          ],
        },
      ],
      config: {
        systemInstruction: MENU_SYSTEM_PROMPT,
        temperature: 0,
        maxOutputTokens: 800,
        responseMimeType: 'application/json',
        responseSchema: MENU_RESPONSE_SCHEMA,
      },
    });

    parsed = JSON.parse(response.text ?? '');
  } catch {
    return NextResponse.json({ error: 'Failed to analyze menu. Please try again.' }, { status: 500 });
  }

  if (parsed.error === 'not_a_menu') {
    return NextResponse.json({ error: 'not_a_menu' }, { status: 200 });
  }

  const dishes = parsed.dishes as Array<{
    name: string;
    original_name?: string | null;
    description: string;
    similar_to: string[];
    flavor_tags: string[];
  }>;

  const dishesWithImages = await Promise.all(
    dishes.map(async (dish) => ({
      ...dish,
      image_url: await resolveFoodImage(dish.name),
    }))
  );

  return NextResponse.json({ dishes: dishesWithImages });
}
