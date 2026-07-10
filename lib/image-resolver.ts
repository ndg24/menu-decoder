import { getR2, getR2Bucket, getR2PublicUrl, objectExists } from './r2';
import { PutObjectCommand } from '@aws-sdk/client-s3';

function normalizeKey(dishName: string): string {
  return dishName.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 100);
}

export async function resolveFoodImage(dishName: string): Promise<string> {
  const key = `images/${normalizeKey(dishName)}.jpg`;

  // 1. Check R2 cache
  if (await objectExists(key)) {
    return `${getR2PublicUrl()}/${key}`;
  }

  // 2. Try Google Custom Search
  try {
    const query = encodeURIComponent(`${dishName} food photo`);
    const url = `https://www.googleapis.com/customsearch/v1?key=${process.env.GOOGLE_CUSTOM_SEARCH_API_KEY}&cx=${process.env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID}&q=${query}&searchType=image&num=1&safe=active`;

    const searchRes = await fetch(url);
    if (searchRes.ok) {
      const data = await searchRes.json();
      const imageUrl: string | undefined = data.items?.[0]?.link;

      if (imageUrl) {
        try {
          const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(5000) });
          if (imgRes.ok) {
            const buffer = await imgRes.arrayBuffer();
            const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
            await getR2().send(new PutObjectCommand({
              Bucket: getR2Bucket(),
              Key: key,
              Body: Buffer.from(buffer),
              ContentType: contentType,
            }));
            return `${getR2PublicUrl()}/${key}`;
          }
        } catch {
          return imageUrl;
        }
      }
    }
  } catch {
    // Fall through to placeholder
  }

  // 3. Return empty string — frontend shows 🍽️ emoji placeholder
  return '';
}
