import { describe, it, expect } from 'vitest';
import { getMultiHitLimits, isMultiHitMove } from './damage-calc';

describe('multi-hit moves', () => {
  it.each([
    ['Double Hit', 2, 2], ['Dragon Darts', 2, 2], ['Surging Strikes', 3, 3], ['Bullet Seed', 2, 5], ['Water Shuriken', 2, 5],
    // each hit of these can miss, so they may stop after one
    ['Triple Kick', 1, 3], ['Triple Axel', 1, 3], ['Population Bomb', 1, 10],
  ])('%s hits %i to %i times', (name, min, max) => {
    expect(isMultiHitMove(name)).toBe(true);
    expect(getMultiHitLimits(name)).toEqual({ min, max });
  });

  it('others do not', () => {
    for (const name of ['Earthquake', 'Not a move', '']) expect(isMultiHitMove(name)).toBe(false);
  });
});
