import { describe, it, expect } from 'vitest';
import { Generations, Pokemon } from '@smogon/calc';
import { natureMultiplier, bareNature, NATURES, findNature, getFormattedNature, getNatureStats } from './pokemon-natures';

describe('natureMultiplier', () => {
  it('boosts and hinders the pair the nature names', () => {
    expect(natureMultiplier('Adamant (+ATK, -SPA)', 'atk')).toBe(1.1);
    expect(natureMultiplier('Adamant (+ATK, -SPA)', 'spa')).toBe(0.9);
    expect(natureMultiplier('Adamant (+ATK, -SPA)', 'def')).toBe(1.0);
  });

  it('accepts the bare name as well as the decorated one', () => {
    expect(natureMultiplier('Adamant', 'atk')).toBe(1.1);
    expect(natureMultiplier('Timid', 'spe')).toBe(1.1);
  });

  it('never touches HP', () => {
    for (const n of NATURES) expect(natureMultiplier(n, 'hp')).toBe(1.0);
  });

  it('is neutral for all five neutral natures', () => {
    for (const n of ['Hardy', 'Docile', 'Bashful', 'Quirky', 'Serious']) {
      for (const s of ['atk', 'def', 'spa', 'spd', 'spe']) {
        expect(natureMultiplier(n, s)).toBe(1.0);
      }
    }
  });

  it('is neutral for an unknown or empty nature rather than throwing', () => {
    expect(natureMultiplier('', 'atk')).toBe(1.0);
    expect(natureMultiplier('Nonsense', 'atk')).toBe(1.0);
  });

  it('gives exactly one boosted and one hindered stat for every non-neutral nature', () => {
    const NEUTRAL = ['Hardy', 'Docile', 'Bashful', 'Quirky', 'Serious'];
    const stats = ['atk', 'def', 'spa', 'spd', 'spe'];
    for (const n of NATURES) {
      const mults = stats.map((s) => natureMultiplier(n, s));
      const boosted = mults.filter((m) => m > 1).length;
      const hindered = mults.filter((m) => m < 1).length;
      const expected = NEUTRAL.includes(bareNature(n)) ? 0 : 1;
      expect({ nature: n, boosted, hindered }).toEqual({ nature: n, boosted: expected, hindered: expected });
    }
  });

  it('agrees with getNatureStats for every nature', () => {
    for (const n of NATURES) {
      const { boostedStat, hinderedStat } = getNatureStats(n);
      for (const s of ['atk', 'def', 'spa', 'spd', 'spe']) {
        const expected = s === boostedStat ? 1.1 : s === hinderedStat ? 0.9 : 1.0;
        expect(natureMultiplier(n, s)).toBe(expected);
      }
    }
  });
});

describe('bareNature', () => {
  it('strips the decoration @smogon/calc does not understand', () => {
    expect(bareNature('Adamant (+ATK, -SPA)')).toBe('Adamant');
    expect(bareNature('Hardy')).toBe('Hardy');
  });

  it('yields a name @smogon/calc accepts for every nature we offer', () => {
    // The engine's own table is bare-named; a decorated string reaches it as an unknown
    // nature and is silently treated as neutral.
    for (const n of NATURES) expect(bareNature(n)).not.toContain('(');
  });
});

describe('getFormattedNature', () => {
  it('reads the Chinese names, Traditional and Simplified', () => {
    expect(getFormattedNature('固執')).toBe('Adamant (+ATK, -SPA)');
    expect(natureMultiplier('固執', 'atk')).toBe(1.1);

    const names = '勤奮 怕寂寞 固執 頑皮 勇敢 大膽 坦率 淘氣 樂天 悠閒 內斂 慢吞吞 害羞 馬虎 冷靜 溫和 溫順 慎重 浮躁 自大 膽小 急躁 爽朗 天真 認真'.split(' ');
    const simplified = '勤奋 怕寂寞 固执 顽皮 勇敢 大胆 坦率 淘气 乐天 悠闲 内敛 慢吞吞 害羞 马虎 冷静 温和 温顺 慎重 浮躁 自大 胆小 急躁 爽朗 天真 认真'.split(' ');
    expect(names.map(findNature)).toEqual(simplified.map(findNature));
    expect(names.map((name) => bareNature(getFormattedNature(name)))).toEqual(
      'Hardy Lonely Adamant Naughty Brave Bold Docile Impish Lax Relaxed Modest Mild Bashful Rash Quiet Calm Gentle Careful Quirky Sassy Timid Hasty Jolly Naive Serious'.split(' '));
  });

  it('only ever gives the damage engine a nature it knows', () => {
    // The engine throws on any other name, which used to blank the whole app.
    for (const pasted of ['固執', 'Adament', 'Nonsense', 'constructor', '', undefined as unknown as string]) {
      const nature = bareNature(getFormattedNature(pasted)) as never;
      expect(() => new Pokemon(Generations.get(9), 'Garchomp', { nature })).not.toThrow();
    }
    expect(getFormattedNature('Nonsense')).toBe('Hardy');
  });
});
