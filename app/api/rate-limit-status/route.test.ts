import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { verifyAuthMock, getRateLimitStatusMock } = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  getRateLimitStatusMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/rate-limit', () => ({ getRateLimitStatus: getRateLimitStatusMock }));

import { GET } from './route';

function makeRequest() {
  return new NextRequest('http://localhost/api/rate-limit-status', {
    headers: { Authorization: 'Bearer token' },
  });
}

describe('GET /api/rate-limit-status', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    getRateLimitStatusMock.mockReset();
    verifyAuthMock.mockResolvedValue('user-1');
  });

  it('returns 401 when unauthenticated', async () => {
    verifyAuthMock.mockResolvedValue(null);

    const res = await GET(makeRequest());

    expect(res.status).toBe(401);
  });

  it('returns the rate limit status', async () => {
    getRateLimitStatusMock.mockResolvedValue({ count: 3, limit: 15, remaining: 12 });

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(json).toEqual({ count: 3, limit: 15, remaining: 12 });
    expect(getRateLimitStatusMock).toHaveBeenCalledWith('user-1');
  });
});
