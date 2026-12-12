import { describe, expect, it } from 'vitest';
import { fitWithin } from './picture';

describe('fitWithin', () => {
  it('fitWithin scales the longer side down to the max', () => {
    expect(fitWithin(1024, 512, 256)).toEqual({ width: 256, height: 128 });
    expect(fitWithin(300, 900, 256)).toEqual({ width: 85, height: 256 });
  });

  it('fitWithin never scales up', () => {
    expect(fitWithin(100, 50, 256)).toEqual({ width: 100, height: 50 });
  });
});
