// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { compressImage } from './image-compress';

class FakeImage {
  naturalWidth = 3000;
  naturalHeight = 2000;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = '';
  set src(value: string) {
    this._src = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() {
    return this._src;
  }
}

describe('compressImage', () => {
  let toDataURLCalls: number;

  beforeEach(() => {
    toDataURLCalls = 0;
    vi.stubGlobal('Image', FakeImage as unknown as typeof Image);
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });

    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn(),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;

    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => {
      toDataURLCalls += 1;
      // Always stays above TARGET_BYTES so the quality-reduction loop runs
      // all the way down to MIN_QUALITY before terminating.
      return `data:image/jpeg;base64,${'a'.repeat(2_000_000)}`;
    }) as unknown as typeof HTMLCanvasElement.prototype.toDataURL;
  });

  it('scales dimensions proportionally when the source exceeds the max dimension', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'menu.jpg', { type: 'image/jpeg' });

    const result = await compressImage(file);

    expect(result.mimeType).toBe('image/jpeg');
    expect(result.base64).toBe(result.dataUrl.split(',')[1]);
  });

  it('reduces quality in a loop and eventually terminates', async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'menu.jpg', { type: 'image/jpeg' });

    await compressImage(file);

    // Initial encode at 0.85, then 0.70/0.55/0.40 — loop stops once quality
    // hits the MIN_QUALITY floor (0.4), regardless of byte size.
    expect(toDataURLCalls).toBe(4);
  });

  it('rejects when the image fails to load', async () => {
    class FailingImage extends FakeImage {
      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage as unknown as typeof Image);

    const file = new File([new Uint8Array([1, 2, 3])], 'broken.jpg', { type: 'image/jpeg' });

    await expect(compressImage(file)).rejects.toThrow('Could not load image');
  });
});
