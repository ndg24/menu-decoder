import { describe, it, expect, vi, beforeEach } from 'vitest';

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

class FakeS3Client {
  send = sendMock;
}

class FakeHeadObjectCommand {
  constructor(public input: unknown) {}
}

class FakePutObjectCommand {
  constructor(public input: unknown) {}
}

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: FakeS3Client,
  HeadObjectCommand: FakeHeadObjectCommand,
  PutObjectCommand: FakePutObjectCommand,
}));

describe('lib/r2', () => {
  beforeEach(() => {
    vi.resetModules();
    sendMock.mockReset();
  });

  it('getR2 returns the same client instance on repeated calls (lazy singleton)', async () => {
    const { getR2 } = await import('./r2');
    expect(getR2()).toBe(getR2());
  });

  it('objectExists returns true when the HEAD request resolves', async () => {
    sendMock.mockResolvedValue({});
    const { objectExists } = await import('./r2');
    await expect(objectExists('images/pad_thai.jpg')).resolves.toBe(true);
  });

  it('objectExists returns false when the HEAD request rejects', async () => {
    sendMock.mockRejectedValue(new Error('not found'));
    const { objectExists } = await import('./r2');
    await expect(objectExists('images/missing.jpg')).resolves.toBe(false);
  });
});
