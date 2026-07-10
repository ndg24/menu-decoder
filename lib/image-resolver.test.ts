import { describe, it, expect, vi, beforeEach } from 'vitest';

const { objectExistsMock, r2SendMock } = vi.hoisted(() => ({
  objectExistsMock: vi.fn(),
  r2SendMock: vi.fn(),
}));

vi.mock('./r2', () => ({
  objectExists: objectExistsMock,
  getR2: () => ({ send: r2SendMock }),
  getR2Bucket: () => 'test-bucket',
  getR2PublicUrl: () => 'https://cdn.test.local',
}));

import { resolveFoodImage } from './image-resolver';

describe('resolveFoodImage', () => {
  beforeEach(() => {
    objectExistsMock.mockReset();
    r2SendMock.mockReset();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('returns the R2 public URL immediately on a cache hit, without calling fetch', async () => {
    objectExistsMock.mockResolvedValue(true);

    const url = await resolveFoodImage('Pad See Ew');

    expect(url).toBe('https://cdn.test.local/images/pad_see_ew.jpg');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('falls back to Custom Search, uploads to R2, and returns the R2 URL on cache miss', async () => {
    objectExistsMock.mockResolvedValue(false);
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ items: [{ link: 'https://example.com/pad-thai.jpg' }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        headers: { get: () => 'image/jpeg' },
        arrayBuffer: async () => new ArrayBuffer(8),
      });
    r2SendMock.mockResolvedValue({});

    const url = await resolveFoodImage('Pad Thai');

    expect(url).toBe('https://cdn.test.local/images/pad_thai.jpg');
    expect(r2SendMock).toHaveBeenCalledTimes(1);
  });

  it('returns the raw external URL if the R2 upload fetch fails', async () => {
    objectExistsMock.mockResolvedValue(false);
    (fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ items: [{ link: 'https://example.com/pad-thai.jpg' }] }),
      })
      .mockRejectedValueOnce(new Error('timeout'));

    const url = await resolveFoodImage('Pad Thai');

    expect(url).toBe('https://example.com/pad-thai.jpg');
    expect(r2SendMock).not.toHaveBeenCalled();
  });

  it('returns an empty string when Custom Search responds not-ok', async () => {
    objectExistsMock.mockResolvedValue(false);
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false });

    await expect(resolveFoodImage('Obscure Dish')).resolves.toBe('');
  });

  it('returns an empty string when Custom Search finds no results', async () => {
    objectExistsMock.mockResolvedValue(false);
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true, json: async () => ({ items: [] }) });

    await expect(resolveFoodImage('Obscure Dish')).resolves.toBe('');
  });

  it('returns an empty string when Custom Search throws', async () => {
    objectExistsMock.mockResolvedValue(false);
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network down'));

    await expect(resolveFoodImage('Obscure Dish')).resolves.toBe('');
  });

  it('normalizes the dish name into the cache key (lowercase, non-alnum -> underscore)', async () => {
    objectExistsMock.mockResolvedValue(true);

    const url = await resolveFoodImage('Kare-Kare (Oxtail Stew)!');

    expect(url).toBe('https://cdn.test.local/images/kare_kare__oxtail_stew__.jpg');
  });
});
