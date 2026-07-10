import { describe, it, expect } from 'vitest';
import { getRedis } from './redis';

describe('getRedis', () => {
  it('returns the same client instance on repeated calls (lazy singleton)', () => {
    expect(getRedis()).toBe(getRedis());
  });
});
