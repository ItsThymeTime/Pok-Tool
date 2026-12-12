import { afterEach, describe, expect, it, vi } from 'vitest';
import { PICTURE_BACKGROUND } from './limits';
import { fitWithin, shrinkPicture } from './picture';

describe('fitWithin', () => {
  it('fitWithin scales the longer side down to the max', () => {
    expect(fitWithin(1024, 512, 256)).toEqual({ width: 256, height: 128 });
    expect(fitWithin(300, 900, 256)).toEqual({ width: 85, height: 256 });
  });

  it('fitWithin never scales up', () => {
    expect(fitWithin(100, 50, 256)).toEqual({ width: 100, height: 50 });
  });
});

describe('shrinkPicture', () => {
  afterEach(() => vi.restoreAllMocks());

  it('a transparent picture gets a solid background before it is drawn', async () => {
    const calls: string[] = [];
    const context = {
      fillStyle: '',
      fillRect: vi.fn(() => calls.push(`fill ${context.fillStyle}`)),
      drawImage: vi.fn(() => calls.push('draw')),
    };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 512, height: 256, close: vi.fn() })),
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,X');
    const url = await shrinkPicture(new File(['x'], 'cutout.png', { type: 'image/png' }));
    expect(url).toBe('data:image/jpeg;base64,X');
    // JPEG has no transparency: without a fill, transparent pixels turn black.
    expect(calls).toEqual([`fill ${PICTURE_BACKGROUND}`, 'draw']);
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 256, 128);
    vi.unstubAllGlobals();
  });
});
