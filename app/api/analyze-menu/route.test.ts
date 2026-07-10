import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { verifyAuthMock, rateLimitMock, generateContentMock, resolveFoodImageMock } = vi.hoisted(() => ({
  verifyAuthMock: vi.fn(),
  rateLimitMock: vi.fn(),
  generateContentMock: vi.fn(),
  resolveFoodImageMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ verifyAuth: verifyAuthMock }));
vi.mock('@/lib/rate-limit', () => ({ checkAndIncrementRateLimit: rateLimitMock }));
vi.mock('@/lib/gemini', () => ({
  getGemini: () => ({ models: { generateContent: generateContentMock } }),
  GEMINI_MODEL: 'gemini-flash-latest',
  MENU_SYSTEM_PROMPT: 'system prompt',
  MENU_RESPONSE_SCHEMA: {},
}));
vi.mock('@/lib/image-resolver', () => ({ resolveFoodImage: resolveFoodImageMock }));

import { POST } from './route';

function makeRequest(body?: unknown, rawBody?: string) {
  return new NextRequest('http://localhost/api/analyze-menu', {
    method: 'POST',
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json' },
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
}

describe('POST /api/analyze-menu', () => {
  beforeEach(() => {
    verifyAuthMock.mockReset();
    rateLimitMock.mockReset();
    generateContentMock.mockReset();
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

  it('returns 500 when Gemini fails', async () => {
    generateContentMock.mockRejectedValue(new Error('boom'));

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));

    expect(res.status).toBe(500);
  });

  it('returns 200 with not_a_menu when the image is not a menu', async () => {
    generateContentMock.mockResolvedValue({ text: JSON.stringify({ error: 'not_a_menu' }) });

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ error: 'not_a_menu' });
    expect(resolveFoodImageMock).not.toHaveBeenCalled();
  });

  it('resolves an image for each dish and returns them all', async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        dishes: [
          { name: 'Pad Thai', description: 'desc', similar_to: ['x'], flavor_tags: ['sweet'] },
          { name: 'Tom Yum', description: 'desc2', similar_to: ['y'], flavor_tags: ['sour'] },
        ],
      }),
    });
    resolveFoodImageMock.mockResolvedValueOnce('https://cdn/pad-thai.jpg');
    resolveFoodImageMock.mockResolvedValueOnce('https://cdn/tom-yum.jpg');

    const res = await POST(makeRequest({ image: 'abc', mimeType: 'image/jpeg' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(resolveFoodImageMock).toHaveBeenCalledTimes(2);
    expect(json.dishes).toEqual([
      { name: 'Pad Thai', description: 'desc', similar_to: ['x'], flavor_tags: ['sweet'], image_url: 'https://cdn/pad-thai.jpg' },
      { name: 'Tom Yum', description: 'desc2', similar_to: ['y'], flavor_tags: ['sour'], image_url: 'https://cdn/tom-yum.jpg' },
    ]);
  });
});
