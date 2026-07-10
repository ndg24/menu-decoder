import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isFoodRelated } from './guardrails';

describe('isFoodRelated', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('returns true when food label scores above threshold', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        labels: ['food and cuisine', 'unrelated topic'],
        scores: [0.92, 0.08],
      }),
    });

    await expect(isFoodRelated('what is miso?')).resolves.toBe(true);
  });

  it('returns false when food label scores below threshold', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        labels: ['food and cuisine', 'unrelated topic'],
        scores: [0.4, 0.6],
      }),
    });

    await expect(isFoodRelated('who is the president?')).resolves.toBe(false);
  });

  it('returns false when the food label is missing from the response', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ labels: ['unrelated topic'], scores: [1] }),
    });

    await expect(isFoodRelated('random text')).resolves.toBe(false);
  });

  it('fails open (returns true) when the response is not ok', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false });

    await expect(isFoodRelated('anything')).resolves.toBe(true);
  });

  it('fails open (returns true) when fetch throws', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network down'));

    await expect(isFoodRelated('anything')).resolves.toBe(true);
  });
});
