import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { verifyIdTokenMock } = vi.hoisted(() => ({ verifyIdTokenMock: vi.fn() }));

vi.mock('./firebase-admin', () => ({
  getAdminAuth: () => ({ verifyIdToken: verifyIdTokenMock }),
}));

import { verifyAuth } from './auth';

function makeRequest(headers?: Record<string, string>) {
  return new NextRequest('http://localhost/api/test', { headers });
}

describe('verifyAuth', () => {
  beforeEach(() => {
    verifyIdTokenMock.mockReset();
  });

  it('returns null when no Authorization header is present', async () => {
    await expect(verifyAuth(makeRequest())).resolves.toBeNull();
    expect(verifyIdTokenMock).not.toHaveBeenCalled();
  });

  it('returns null when the header is not a Bearer token', async () => {
    await expect(verifyAuth(makeRequest({ Authorization: 'Basic abc123' }))).resolves.toBeNull();
    expect(verifyIdTokenMock).not.toHaveBeenCalled();
  });

  it('returns the uid when the token verifies successfully', async () => {
    verifyIdTokenMock.mockResolvedValue({ uid: 'user-123' });
    await expect(verifyAuth(makeRequest({ Authorization: 'Bearer good-token' }))).resolves.toBe('user-123');
    expect(verifyIdTokenMock).toHaveBeenCalledWith('good-token');
  });

  it('returns null when verifyIdToken rejects', async () => {
    verifyIdTokenMock.mockRejectedValue(new Error('invalid token'));
    await expect(verifyAuth(makeRequest({ Authorization: 'Bearer bad-token' }))).resolves.toBeNull();
  });
});
