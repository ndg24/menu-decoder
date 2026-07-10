import { describe, it, expect, beforeEach } from 'vitest';
import { vi } from 'vitest';

const { appsArr, initializeApp, authFn, firestoreFn, certFn } = vi.hoisted(() => {
  const appsArr: unknown[] = [];
  return {
    appsArr,
    initializeApp: vi.fn(() => {
      appsArr.push({});
    }),
    authFn: vi.fn(() => ({ verifyIdToken: vi.fn() })),
    firestoreFn: vi.fn(() => ({ collection: vi.fn() })),
    certFn: vi.fn((opts: unknown) => opts),
  };
});

vi.mock('firebase-admin', () => ({
  apps: appsArr,
  initializeApp,
  credential: { cert: certFn },
  auth: authFn,
  firestore: firestoreFn,
}));

describe('firebase-admin lazy init', () => {
  beforeEach(() => {
    vi.resetModules();
    appsArr.length = 0;
    initializeApp.mockClear();
    authFn.mockClear();
    firestoreFn.mockClear();
  });

  it('initializes the admin app exactly once across multiple getter calls', async () => {
    const mod = await import('./firebase-admin');

    mod.getAdminAuth();
    mod.getFirestore();
    mod.getAdminAuth();

    expect(initializeApp).toHaveBeenCalledTimes(1);
  });

  it('does not re-initialize if an app already exists', async () => {
    appsArr.push({});
    const mod = await import('./firebase-admin');

    mod.getAdminAuth();

    expect(initializeApp).not.toHaveBeenCalled();
  });

  it('getAdminAuth returns the mocked auth namespace result', async () => {
    const mod = await import('./firebase-admin');
    expect(mod.getAdminAuth()).toBeDefined();
    expect(authFn).toHaveBeenCalled();
  });

  it('getFirestore returns the mocked firestore namespace result', async () => {
    const mod = await import('./firebase-admin');
    expect(mod.getFirestore()).toBeDefined();
    expect(firestoreFn).toHaveBeenCalled();
  });
});
