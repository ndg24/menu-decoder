import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { verifyAuthMock, rateLimitMock, streamObjectMock, resolveFoodImageMock } = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  rateLimitMock: vi.fn(),
  streamObjectMock: vi.fn(),
  resolveFoodImageMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/rate-limit', () => ({ checkAndIncrementRateLimit: rateLimitMock }));
vi.mock('ai', () => ({ streamObject: streamObjectMock }));
vi.mock('@/lib/gemini', async () => {
  const { z } = await import('zod');
  const DishSchema = z.object({
    name: z.string(),
    original_name: z.string().nullable().optional(),
    description: z.string(),
    similar_to: z.array(z.string()),
    flavor_tags: z.array(z.string()),
  });
  return {
    getGoogleProvider: () => (model: string) => ({ model }),
    GEMINI_MODEL: 'gemini-flash-latest',
    MENU_SYSTEM_PROMPT: 'system prompt',
    MenuAnalysisSchema: z.object({ error: z.string().optional(), dishes: z.array(DishSchema).optional() }),
    DishSchema,
  };
});
vi.mock('@/lib/image-resolver', () => ({ resolveFoodImage: resolveFoodImageMock }));

import { POST } from './route';

function makeRequest(body?: unknown, rawBody?: string) {
  return new NextRequest('http://localhost/api/analyze-menu', {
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

describe('POST /api/analyze-menu', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    rateLimitMock.mockReset();
    streamObjectMock.mockReset();
    resolveFoodImageMock.mockReset();
    verifyAuthMock.mockResolvedValue('user-1');
    rateLimitMock.mockResolvedValue({ allowed: true, remaining: 14 });
  });

  it('returns 401 when unauthenticated', async () => {
    verifyAuthMock.mockResolvedValue(null);
    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    expect(res.status).toBe(401);
  });

  it('returns 429 when the daily rate limit is reached', async () => {
    rateLimitMock.mockResolvedValue({ allowed: false, remaining: 0 });
    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    expect(res.status).toBe(429);
  });

  it('returns 400 on invalid JSON body', async () => {
    const res = await POST(makeRequest(undefined, 'not-json'));
    expect(res.status).toBe(400);
  });

  it('returns 400 when image or mimeType is missing', async () => {
    const res = await POST(makeRequest({ image: 'abc' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for an unsupported mime type', async () => {
    const res = await POST(makeRequest({ image: 'abc', mimeType: 'application/pdf' }));
    expect(res.status).toBe(400);
  });

  it('streams a not_a_menu event and no dish events when the image is not a menu', async () => {
    streamObjectMock.mockReturnValue(fakeStreamObjectResult([], { error: 'not_a_menu' }));

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    const events = await readSSEEvents(res);

    expect(events).toEqual([{ event: 'not_a_menu', data: {} }]);
    expect(resolveFoodImageMock).not.toHaveBeenCalled();
  });

  it('emits an error event (not a 500) when streamObject throws mid-stream', async () => {
    streamObjectMock.mockReturnValue({
      partialObjectStream: (async function* () {
        throw new Error('boom');
      })(),
      object: Promise.reject(new Error('boom')),
    });

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    expect(res.status).toBe(200);
    const events = await readSSEEvents(res);

    expect(events).toEqual([
      { event: 'error', data: { message: 'Failed to analyze menu. Please try again.' } },
    ]);
  });

  it('flushes each dish as soon as the next one starts, resolves images concurrently, and emits done last', async () => {
    const pad = { name: 'Pad Thai', description: 'd1', similar_to: ['x'], flavor_tags: ['sweet'] };
    const tomYum = { name: 'Tom Yum', description: 'd2', similar_to: ['y'], flavor_tags: ['sour'] };

    streamObjectMock.mockReturnValue(
      fakeStreamObjectResult(
        [{ dishes: [pad] }, { dishes: [pad, tomYum] }],
        { dishes: [pad, tomYum] }
      )
    );

    // Dish 2's image resolves before dish 1's — arrival order should follow
    // resolution order, not menu order.
    resolveFoodImageMock.mockImplementation((name: string) =>
      name === 'Pad Thai'
        ? new Promise((resolve) => setTimeout(() => resolve('https://cdn/pad-thai.jpg'), 10))
        : Promise.resolve('https://cdn/tom-yum.jpg')
    );

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    const events = await readSSEEvents(res);

    expect(resolveFoodImageMock).toHaveBeenCalledTimes(2);
    expect(events.map((e) => e.event)).toEqual(['dish', 'dish', 'done']);
    expect(events[0].data).toMatchObject({ name: 'Tom Yum', image_url: 'https://cdn/tom-yum.jpg' });
    expect(events[1].data).toMatchObject({ name: 'Pad Thai', image_url: 'https://cdn/pad-thai.jpg' });
    expect(events[2]).toEqual({ event: 'done', data: { count: 2 } });
  });
});
