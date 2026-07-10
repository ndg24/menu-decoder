import { describe, it, expect, vi, beforeEach } from 'vitest';

interface FakeDoc {
  exists: boolean;
  data: () => Record<string, unknown> | undefined;
}

const { runTransactionMock, getMock, setMock, docMock, refObj } = vi.hoisted(() => {
  const getMock = vi.fn();
  return {
    runTransactionMock: vi.fn(),
    getMock,
    setMock: vi.fn(),
    docMock: vi.fn(),
    refObj: { get: getMock },
  };
});

vi.mock('./firebase-admin', () => ({
  getFirestore: () => ({
    collection: () => ({
      doc: (...args: unknown[]) => {
        docMock(...args);
        return refObj;
      },
    }),
    runTransaction: runTransactionMock,
  }),
}));

import { checkAndIncrementRateLimit, getRateLimitStatus } from './rate-limit';

function fakeDoc(data?: Record<string, unknown>): FakeDoc {
  return { exists: data !== undefined, data: () => data };
}

const today = new Date().toISOString().split('T')[0];

describe('checkAndIncrementRateLimit', () => {
  beforeEach(() => {
    runTransactionMock.mockReset();
    setMock.mockReset();
    getMock.mockReset();
    docMock.mockReset();
  });

  it('allows a fresh user and sets count to 1', async () => {
    runTransactionMock.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        get: async () => fakeDoc(undefined),
        set: setMock,
      };
      return cb(tx);
    });

    const result = await checkAndIncrementRateLimit('user-1');

    expect(result).toEqual({ allowed: true, remaining: 14 });
    expect(setMock).toHaveBeenCalledWith(
      refObj,
      expect.objectContaining({ daily_calls: { count: 1, reset_date: today } }),
      { merge: true }
    );
  });

  it('allows a user at 14 calls today and increments to 15', async () => {
    runTransactionMock.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        get: async () => fakeDoc({ daily_calls: { count: 14, reset_date: today } }),
        set: setMock,
      };
      return cb(tx);
    });

    const result = await checkAndIncrementRateLimit('user-1');

    expect(result).toEqual({ allowed: true, remaining: 0 });
  });

  it('rejects a user already at the daily limit and does not write', async () => {
    runTransactionMock.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        get: async () => fakeDoc({ daily_calls: { count: 15, reset_date: today } }),
        set: setMock,
      };
      return cb(tx);
    });

    const result = await checkAndIncrementRateLimit('user-1');

    expect(result).toEqual({ allowed: false, remaining: 0 });
    expect(setMock).not.toHaveBeenCalled();
  });

  it('treats a stale reset_date as a fresh count of 0', async () => {
    runTransactionMock.mockImplementation(async (cb: (tx: unknown) => unknown) => {
      const tx = {
        get: async () => fakeDoc({ daily_calls: { count: 15, reset_date: '2000-01-01' } }),
        set: setMock,
      };
      return cb(tx);
    });

    const result = await checkAndIncrementRateLimit('user-1');

    expect(result).toEqual({ allowed: true, remaining: 14 });
  });
});

describe('getRateLimitStatus', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('returns count 0 remaining=limit for a fresh user', async () => {
    getMock.mockResolvedValue(fakeDoc(undefined));

    await expect(getRateLimitStatus('user-1')).resolves.toEqual({
      count: 0,
      limit: 15,
      remaining: 15,
    });
  });

  it('returns the current count and remaining for an active user today', async () => {
    getMock.mockResolvedValue(fakeDoc({ daily_calls: { count: 5, reset_date: today } }));

    await expect(getRateLimitStatus('user-1')).resolves.toEqual({
      count: 5,
      limit: 15,
      remaining: 10,
    });
  });

  it('ignores a stale reset_date', async () => {
    getMock.mockResolvedValue(fakeDoc({ daily_calls: { count: 15, reset_date: '2000-01-01' } }));

    await expect(getRateLimitStatus('user-1')).resolves.toEqual({
      count: 0,
      limit: 15,
      remaining: 15,
    });
  });
});
