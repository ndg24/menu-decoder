import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  verifyAuthMock,
  rateLimitMock,
  isFoodRelatedMock,
  redisGetMock,
  redisSetMock,
  streamObjectMock,
  resolveFoodImageMock,
} = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  rateLimitMock: vi.fn(),
  isFoodRelatedMock: vi.fn(),
  redisGetMock: vi.fn(),
  redisSetMock: vi.fn(),
  streamObjectMock: vi.fn(),
  resolveFoodImageMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/rate-limit', () => ({ checkAndIncrementRateLimit: rateLimitMock }));
vi.mock('@/lib/guardrails', () => ({ isFoodRelated: isFoodRelatedMock }));
vi.mock('@/lib/redis', () => ({ getRedis: () => ({ get: redisGetMock, set: redisSetMock }) }));
vi.mock('ai', () => ({ streamObject: streamObjectMock }));
vi.mock('@/lib/gemini', async () => {
  const { z } = await import('zod');
  return {
    getGoogleProvider: () => (model: string) => ({ model }),
    GEMINI_MODEL: 'gemini-flash-latest',
    DISH_SYSTEM_PROMPT: 'system prompt',
    DishQuerySchema: z.object({
      error: z.string().optional(),
      name: z.string().optional(),
      description: z.string().optional(),
      similar_to: z.array(z.string()).optional(),
      flavor_tags: z.array(z.string()).optional(),
    }),
  };
});
vi.mock('@/lib/image-resolver', () => ({ resolveFoodImage: resolveFoodImageMock }));

import { POST } from './route';

function makeRequest(body?: unknown, rawBody?: string) {
  return new NextRequest('http://localhost/api/ask-dish', {
    method: 'POST',
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
}

function fakeStreamObjectResult<T>(partials: unknown[], final: T) {
  return {
    partialObjectStream: (async function* () {
      for (const p of partials) yield p;
    })(),
    object: Promise.resolve(final),
  };
}

async function readSSEEvents(res: Response): Promise<Array<{ event: string; data: unknown }>> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const events: Array<{ event: string; data: unknown }> = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
  }
  for (const frame of buffer.split('\n\n').filter(Boolean)) {
    const eventLine = frame.split('\n').find((l) => l.startsWith('event: '))!;
    const dataLine = frame.split('\n').find((l) => l.startsWith('data: '))!;
    events.push({ event: eventLine.slice(7), data: JSON.parse(dataLine.slice(6)) });
  }
  return events;
}

describe('POST /api/ask-dish', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    rateLimitMock.mockReset();
    isFoodRelatedMock.mockReset();
    redisGetMock.mockReset();
    redisSetMock.mockReset();
    streamObjectMock.mockReset();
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

  it('streams a cached response immediately, skipping the rate limit and Gemini entirely', async () => {
    const cached = { name: 'Miso', description: 'desc', similar_to: [], flavor_tags: [], image_url: 'https://cdn/miso.jpg' };
    redisGetMock.mockResolvedValue(JSON.stringify(cached));

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      { event: 'dish', data: cached },
      { event: 'done', data: {} },
    ]);
    expect(rateLimitMock).not.toHaveBeenCalled();
    expect(streamObjectMock).not.toHaveBeenCalled();
  });

  it('returns 429 on cache miss when the daily rate limit is reached', async () => {
    rateLimitMock.mockResolvedValue({ allowed: false, remaining: 0 });
    const res = await POST(makeRequest({ query: 'what is miso?' }));
    expect(res.status).toBe(429);
    expect(streamObjectMock).not.toHaveBeenCalled();
  });

  it('emits an error event (not a 500) when streamObject throws mid-stream', async () => {
    streamObjectMock.mockReturnValue({
      partialObjectStream: (async function* () {
        throw new Error('boom');
      })(),
      object: Promise.reject(new Error('boom')),
    });

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    expect(res.status).toBe(200);
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      { event: 'error', data: { message: 'Failed to get dish info. Please try again.' } },
    ]);
  });

  it('streams a not_food_related event when Gemini says the question is not food related', async () => {
    streamObjectMock.mockReturnValue(fakeStreamObjectResult([], { error: 'not_food_related' }));

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    const events = await readSSEEvents(res);

    expect(events).toEqual([{ event: 'not_food_related', data: {} }]);
    expect(resolveFoodImageMock).not.toHaveBeenCalled();
  });

  it('resolves an image, caches for 30 days, and streams the dish on a cache miss', async () => {
    const partial = { name: 'Miso', description: 'desc', similar_to: ['soy'], flavor_tags: ['umami'] };
    streamObjectMock.mockReturnValue(fakeStreamObjectResult([partial], partial));
    resolveFoodImageMock.mockResolvedValue('https://cdn/miso.jpg');

    const res = await POST(makeRequest({ query: 'what is miso?' }));
    const events = await readSSEEvents(res);

    const expectedDish = { name: 'Miso', description: 'desc', similar_to: ['soy'], flavor_tags: ['umami'], image_url: 'https://cdn/miso.jpg' };
    expect(events).toEqual([
      { event: 'dish', data: expectedDish },
      { event: 'done', data: {} },
    ]);
    expect(redisSetMock).toHaveBeenCalledWith(
      'dish:what is miso?',
      JSON.stringify(expectedDish),
      { ex: 60 * 60 * 24 * 30 }
    );
  });
});
