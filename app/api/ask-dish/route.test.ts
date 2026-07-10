import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  verifyAuthMock,
  rateLimitMock,
  isFoodRelatedMock,
  redisGetMock,
  redisSetMock,
  generateContentMock,
  resolveFoodImageMock,
} = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  rateLimitMock: vi.fn(),
  isFoodRelatedMock: vi.fn(),
  redisGetMock: vi.fn(),
  redisSetMock: vi.fn(),
  generateContentMock: vi.fn(),
  resolveFoodImageMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/rate-limit', () => ({ checkAndIncrementRateLimit: rateLimitMock }));
vi.mock('@/lib/guardrails', () => ({ isFoodRelated: isFoodRelatedMock }));
vi.mock('@/lib/redis', () => ({
  getRedis: () => ({ get: redisGetMock, set: redisSetMock }),
}));
vi.mock('@/lib/gemini', () => ({
  getGemini: () => ({ models: { generateContent: generateContentMock } }),
  GEMINI_MODEL: 'gemini-flash-latest',
  DISH_SYSTEM_PROMPT: 'system prompt',
  DISH_RESPONSE_SCHEMA: {},
}));
vi.mock('@/lib/image-resolver', () => ({ resolveFoodImage: resolveFoodImageMock }));

import { POST } from './route';

function makeRequest(body?: unknown, rawBody?: string) {
  return new NextRequest('http://localhost/api/ask-dish', {
    method: 'POST',
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
}

describe('POST /api/ask-dish', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    rateLimitMock.mockReset();
    isFoodRelatedMock.mockReset();
    redisGetMock.mockReset();
    redisSetMock.mockReset();
    generateContentMock.mockReset();
    resolveFoodImageMock.mockReset();

    verifyAuthMock.mockResolvedValue('user-1');
    isFoodRelatedMock.mockResolvedValue(true);
    redisGetMock.mockResolvedValue(null);
    rateLimitMock.mockResolvedValue({ allowed: true, remaining: 14 });
  });

  it('returns 401 when unauthenticated', async () => {
    verifyAuthMock.mockResolvedValue(null);

    const res = await POST(makeRequest({ query: 'what is miso?' }));

    expect(res.status).toBe(401);
  });

  it('returns 400 on invalid JSON body', async () => {
    const res = await POST(makeRequest(undefined, 'not-json'));

    expect(res.status).toBe(400);
  });

  it('returns 400 when the query is missing', async () => {
    const res = await POST(makeRequest({}));

    expect(res.status).toBe(400);
  });

  it('returns 400 when the query exceeds 300 characters', async () => {
    const res = await POST(makeRequest({ query: 'a'.repeat(301) }));

    expect(res.status).toBe(400);
  });

  it('returns 400 and skips the rate limit when the query is not food-related', async () => {
    isFoodRelatedMock.mockResolvedValue(false);

    const res = await POST(makeRequest({ query: 'who is the president?' }));

    expect(res.status).toBe(400);
    expect(rateLimitMock).not.toHaveBeenCalled();
  });

  it('returns a cached response immediately, skipping the rate limit and Gemini entirely', async () => {
    const cached = { name: 'Miso', description: 'desc', similar_to: [], flavor_tags: [], image_url: 'https://cdn/miso.jpg' };
    redisGetMock.mockResolvedValue(JSON.stringify(cached));

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    const json = await res.json();

    expect(json).toEqual(cached);
    expect(rateLimitMock).not.toHaveBeenCalled();
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('returns 429 on cache miss when the daily rate limit is reached', async () => {
    rateLimitMock.mockResolvedValue({ allowed: false, remaining: 0 });

    const res = await POST(makeRequest({ query: 'what is miso?' }));

    expect(res.status).toBe(429);
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('returns 500 when Gemini fails', async () => {
    generateContentMock.mockRejectedValue(new Error('boom'));

    const res = await POST(makeRequest({ query: 'what is miso?' }));

    expect(res.status).toBe(500);
  });

  it('returns 400 when the question is not food related per Gemini', async () => {
    generateContentMock.mockResolvedValue({ text: JSON.stringify({ error: 'not_food_related' }) });

    const res = await POST(makeRequest({ query: 'what is miso?' }));

    expect(res.status).toBe(400);
  });

  it('resolves an image, caches for 30 days, and returns the dish on a cache miss', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({ name: 'Miso', description: 'desc', similar_to: ['soy'], flavor_tags: ['umami'] }),
    });
    resolveFoodImageMock.mockResolvedValue('https://cdn/miso.jpg');

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      name: 'Miso',
      description: 'desc',
      similar_to: ['soy'],
      flavor_tags: ['umami'],
      image_url: 'https://cdn/miso.jpg',
    });
    expect(redisSetMock).toHaveBeenCalledWith(
      'dish:what is miso?',
      JSON.stringify(json),
      { ex: 60 * 60 * 24 * 30 }
    );
  });
});
