import '@testing-library/jest-dom/vitest';

// jsdom doesn't implement scrollIntoView; stub it for component tests that
// mount components relying on it (e.g. ChatScreen's auto-scroll-to-bottom).
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// Dummy env vars so lazy-getter lib modules (getGemini, getRedis, getR2,
// getAdminAuth/getFirestore) can be constructed in tests that don't
// explicitly vi.mock them, without needing real secrets.
process.env.GEMINI_API_KEY ??= 'test-gemini-key';
process.env.UPSTASH_REDIS_REST_URL ??= 'https://example.upstash.io';
process.env.UPSTASH_REDIS_REST_TOKEN ??= 'test-token';
process.env.R2_ACCOUNT_ID ??= 'test-account';
process.env.R2_ACCESS_KEY_ID ??= 'test-key';
process.env.R2_SECRET_ACCESS_KEY ??= 'test-secret';
process.env.R2_BUCKET_NAME ??= 'test-bucket';
process.env.R2_PUBLIC_URL ??= 'https://cdn.test.local';
process.env.GOOGLE_CUSTOM_SEARCH_API_KEY ??= 'test-search-key';
process.env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID ??= 'test-engine-id';
process.env.HUGGINGFACE_API_KEY ??= 'test-hf-key';
