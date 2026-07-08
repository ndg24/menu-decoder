import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { resolveFoodImage } from '@/lib/image-resolver';

export async function GET(req: NextRequest) {
  const uid = await verifyAuth(req);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const dish = req.nextUrl.searchParams.get('dish');
  if (!dish) return NextResponse.json({ error: 'Missing dish parameter' }, { status: 400 });

  const imageUrl = await resolveFoodImage(dish);
  return NextResponse.json({ url: imageUrl });
}
