import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth';
import { getRateLimitStatus } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  const uid = await verifyAuth(req);
  if (!uid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const status = await getRateLimitStatus(uid);
  return NextResponse.json(status);
}
