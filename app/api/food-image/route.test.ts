import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { verifyAuthMock, resolveFoodImageMock } = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  resolveFoodImageMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/image-resolver', () => ({ resolveFoodImage: resolveFoodImageMock }));

import { GET } from './route';

function makeRequest(searchParams?: string) {
  return new NextRequest(`http://localhost/api/food-image${searchParams ?? ''}`, {
    headers: { Authorization: 'Bearer token' },
  });
}

describe('GET /api/food-image', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    resolveFoodImageMock.mockReset();
    verifyAuthMock.mockResolvedValue('user-1');
  });

  it('returns 401 when unauthenticated', async () => {
    verifyAuthMock.mockResolvedValue(null);

    const res = await GET(makeRequest('?dish=Pad+Thai'));

    expect(res.status).toBe(401);
  });

  it('returns 400 when the dish parameter is missing', async () => {
    const res = await GET(makeRequest());

    expect(res.status).toBe(400);
  });

  it('returns the resolved image url', async () => {
    resolveFoodImageMock.mockResolvedValue('https://cdn/pad-thai.jpg');

    const res = await GET(makeRequest('?dish=Pad+Thai'));
    const json = await res.json();

    expect(json).toEqual({ url: 'https://cdn/pad-thai.jpg' });
    expect(resolveFoodImageMock).toHaveBeenCalledWith('Pad Thai');
  });
});
