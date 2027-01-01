import { describe, expect, it } from 'vitest';
import {
  decodeWindow,
  clusterGlyphBoxes,
  extractGlyphs,
  measureHpBarFill,
  normalizeGlyph,
  parseHpText,
  readHpFromPanel,
  whiteMask,
  type BinMask,
} from './hpText';
import type { RgbaImage, TileBox } from './types';

function maskOf(rows: string[]): BinMask {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const bits = new Uint8Array(w * h);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '#') bits[y * w + x] = 1;
    });
  });
  return { bits, w, h };
}

function blankImage(w: number, h: number): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = 255;
  return { data, width: w, height: h };
}

function fillRgb(img: RgbaImage, x0: number, y0: number, w: number, h: number, r: number, g: number, b: number): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const i = (y * img.width + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
}

describe('parseHpText', () => {
  it('parses percent form', () => {
    expect(parseHpText('100%')).toEqual({ percent: 100 });
    expect(parseHpText('7%')).toEqual({ percent: 7 });
  });

  it('parses fraction form with exact hp', () => {
    expect(parseHpText('157/157')).toEqual({ percent: 100, current: 157, max: 157 });
    expect(parseHpText('40/160')).toEqual({ percent: 25, current: 40, max: 160 });
  });

  it('rejects invalid hp text', () => {
    expect(parseHpText('')).toBeNull();
    expect(parseHpText('101%')).toBeNull();
    expect(parseHpText('200/100')).toBeNull();
    expect(parseHpText('07:00')).toBeNull();
  });
});

describe('whiteMask', () => {
  it('uses a threshold relative to the brightest pixel in the region', () => {
    const img: RgbaImage = { data: new Uint8ClampedArray(4 * 2 * 4), width: 4, height: 2 };
    const set = (x: number, y: number, v: number) => {
      const i = (y * img.width + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    };
    set(0, 0, 40);
    set(1, 0, 160);
    set(2, 0, 210);
    set(3, 0, 255);

    const mask = whiteMask(img, { x: 0, y: 0, w: 4, h: 1 });
    expect(Array.from(mask.bits)).toEqual([0, 0, 1, 1]);
  });
});

describe('extractGlyphs', () => {
  it('trims disconnected vertical noise before splitting a wide glyph run', () => {
    const w = 20;
    const h = 30;
    const bits = new Uint8Array(w * h);
    for (let y = 5; y <= 15; y++) {
      for (let x = 2; x < 16; x++) bits[y * w + x] = 1;
    }
    for (let x = 2; x < 16; x++) bits[25 * w + x] = 1;

    const { boxes } = extractGlyphs({ bits, w, h }, { shear: 0, runFactor: 2 });

    expect(boxes).toHaveLength(2);
    expect(boxes.every((box) => box.y === 5 && box.h === 11)).toBe(true);
    expect(boxes[0].x).toBe(2);
    expect(boxes[0].w + boxes[1].w).toBe(14);
  });
});

describe('clusterGlyphBoxes', () => {
  it('splits boxes separated by a wide gap into clusters', () => {
    const g = (x: number): TileBox => ({ x, y: 0, w: 4, h: 8 });
    const clusters = clusterGlyphBoxes([g(0), g(6), g(12), g(60), g(66)]);
    expect(clusters.length).toBe(2);
    expect(clusters[0].length).toBe(3);
  });
});

describe('normalizeGlyph quantization', () => {
  it('reports partial cell coverage as intermediate levels', () => {
    // 24x24 checkerboard onto a 16x16 grid (1.5px cells): every cell straddles
    // on/off pixels, so coverage lands between empty and full instead of 0/1.
    const rows = Array.from({ length: 24 }, (_, y) =>
      Array.from({ length: 24 }, (_, x) => ((x + y) % 2 ? '#' : '.')).join(''),
    );
    const mask = maskOf(rows);
    const levels = normalizeGlyph(mask, { x: 0, y: 0, w: 24, h: 24 });
    expect(Math.max(...levels)).toBeLessThanOrEqual(9);
    expect(levels.some((v) => v > 0 && v < 9)).toBe(true);
  });
});

describe('whiteMask threshold factor', () => {
  it('lower factor admits dimmer pixels', () => {
    const img: RgbaImage = { data: new Uint8ClampedArray(4 * 4 * 4), width: 4, height: 4 };
    const set = (i: number, v: number) => {
      img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    };
    set(0, 255); set(1, 190); // peak 255; 190 < 0.8*255 but > 0.72*255
    const strict = whiteMask(img, { x: 0, y: 0, w: 4, h: 4 }, 0.8);
    const loose = whiteMask(img, { x: 0, y: 0, w: 4, h: 4 }, 0.72);
    expect(strict.bits[1]).toBe(0);
    expect(loose.bits[1]).toBe(1);
  });
});

describe('measureHpBarFill', () => {
  it('uses the lower HP bar band instead of an upper nameplate-colored band', () => {
    const img = blankImage(130, 80);
    const panel: TileBox = { x: 10, y: 10, w: 100, h: 50 };
    fillRgb(img, 10, 36, 80, 3, 255, 0, 0);
    fillRgb(img, 10, 45, 100, 5, 20, 20, 20);
    fillRgb(img, 10, 45, 25, 5, 255, 220, 0);

    expect(measureHpBarFill(img, panel)).toBeCloseTo(0.25, 2);
  });
});

describe('readHpFromPanel', () => {
  it('returns null with empty templates', () => {
    const img: RgbaImage = { data: new Uint8ClampedArray(100 * 100 * 4), width: 100, height: 100 };
    expect(readHpFromPanel(img, { x: 10, y: 10, w: 60, h: 12 }, [])).toBeNull();
  });
});

describe('decodeWindow', () => {
  const glyph = (chars: Array<[string, number]>): import('./hpText').GlyphCosts => ({
    box: { x: 0, y: 0, w: 8, h: 16 },
    dists: new Map(chars),
  });

  it('resolves an ambiguous glyph by phrase validity', () => {
    // First glyph: '7' is marginally cheaper than '1', but "700%" is not a
    // valid HP phrase — the decode must settle on "100%".
    const window = [
      glyph([['7', 0.02], ['1', 0.025]]),
      glyph([['0', 0.01]]),
      glyph([['0', 0.01]]),
      glyph([['%', 0.01]]),
    ];
    const cands = decodeWindow(window);
    expect(cands.map((c) => c.value)).toContain('100%');
    expect(cands.map((c) => c.value)).not.toContain('700%');
  });

  it('returns nothing when a position has no plausible characters', () => {
    const window = [glyph([['1', 0.01]]), glyph([]), glyph([['%', 0.01]])];
    expect(decodeWindow(window)).toEqual([]);
  });

  it('rejects fraction phrases with implausible max HP', () => {
    const window = [
      glyph([['9', 0.01]]),
      glyph([['/', 0.01]]),
      glyph([['9', 0.01]]),
    ];
    // 9/9 parses, but max 9 is not a plausible Pokemon HP.
    expect(decodeWindow(window).map((c) => c.value)).not.toContain('9/9');
  });
});
