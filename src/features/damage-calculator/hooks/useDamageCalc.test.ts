// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { calcReducer, initialState, type CalcAction } from './useCalculatorState';
import { useDamageCalc } from './useDamageCalc';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';

const mon = (id: number, nameEn: string, type1: string, type2: string | null, [hp, atk, def, spa, spd, spe]: number[]) =>
  ({ id, identifier: nameEn.toLowerCase(), nameEn, nameZh: null, type1, type2, baseHp: hp, baseAttack: atk, baseDefense: def, baseSpAtk: spa, baseSpDef: spd, baseSpeed: spe }) as PokemonBaseStats;
const garchomp = mon(445, 'Garchomp', 'dragon', 'ground', [108, 130, 95, 80, 85, 102]);
const kingambit = mon(983, 'Kingambit', 'dark', 'steel', [100, 135, 120, 60, 85, 50]);
const dragonite = mon(149, 'Dragonite', 'dragon', 'flying', [91, 134, 95, 100, 100, 80]);
const hatterene = mon(858, 'Hatterene', 'psychic', 'fairy', [57, 90, 95, 136, 103, 29]);
const dragapult = mon(887, 'Dragapult', 'dragon', 'ghost', [88, 120, 75, 100, 75, 142]);
const pokemonList = [garchomp, kingambit, dragonite, hatterene, dragapult];

const move = (nameEn: string) => ({ nameEn, nameZh: null, typeId: 1 }) as unknown as MoveData;

/** A Jolly, 32 Atk, Life Orb attacker with its move picked, after any further `actions`. */
const matchup = (attacker: PokemonBaseStats, moveName: string, defender: PokemonBaseStats, ...actions: CalcAction[]) => ([
  { type: 'SELECT_POKEMON', payload: { side: 'p1', pokemon: attacker } },
  { type: 'SET_SP', payload: { side: 'p1', key: 'spAtk', val: 32 } },
  { type: 'SET_NATURE', payload: { side: 'p1', nature: 'Jolly' } },
  { type: 'SET_ITEM', payload: { side: 'p1', item: 'Life Orb' } },
  { type: 'SELECT_POKEMON', payload: { side: 'p2', pokemon: defender } },
  { type: 'SELECT_MOVE_FOR_SLOT', payload: { side: 'p1', index: 0, move: move(moveName) } },
  ...actions,
] as CalcAction[]).reduce(calcReducer, initialState);

/** What the calculator shows for that matchup. */
const damage = (...args: Parameters<typeof matchup>) => {
  const { result } = renderHook(() => useDamageCalc(matchup(...args), pokemonList));
  const { minPercent, maxPercent } = result.current.p1Results[0]!;
  return [minPercent, maxPercent];
};

const oneTarget: CalcAction = { type: 'SET_SPREAD_TARGET', payload: false };
const behind = (effect: 'isReflect' | 'isLightScreen' | 'isAuroraVeil'): CalcAction => ({ type: 'TOGGLE_SIDE_EFFECT', payload: { side: 'p2', effect } });
const psychicTerrain: CalcAction = { type: 'SET_TERRAIN', payload: 'Psychic' };

describe('useDamageCalc — doubles rules', () => {
  it('a spread move hits both opponents unless told there is one left', () => {
    expect(damage(garchomp, 'Earthquake', kingambit)).toEqual([81.7, 98.2]);
    expect(damage(garchomp, 'Earthquake', kingambit, oneTarget)).toEqual([111.4, 130.8]);
  });

  it('a single-target move is the same either way', () => {
    expect(damage(garchomp, 'Dragon Claw', dragonite)).toEqual(damage(garchomp, 'Dragon Claw', dragonite, oneTarget));
  });

  it('screens take off a third, as they do in doubles, however many targets are left', () => {
    expect(damage(garchomp, 'Dragon Claw', dragonite, behind('isReflect'))).toEqual([75.3, 88.5]);
    expect(damage(garchomp, 'Dragon Claw', dragonite, behind('isAuroraVeil'), oneTarget)).toEqual([75.3, 88.5]);
    expect(damage(garchomp, 'Earthquake', kingambit, oneTarget, behind('isReflect'))).toEqual([74.2, 87.4]);
  });

  it('Expanding Force is a spread move in Psychic Terrain only', () => {
    const [min, max] = damage(hatterene, 'Expanding Force', garchomp, psychicTerrain, oneTarget);
    const both = damage(hatterene, 'Expanding Force', garchomp, psychicTerrain);
    expect(both[0] / min).toBeCloseTo(0.75, 1);
    expect(both[1] / max).toBeCloseTo(0.75, 1);
    expect(damage(hatterene, 'Expanding Force', garchomp)).toEqual(damage(hatterene, 'Expanding Force', garchomp, oneTarget));
  });

  it('Expanding Force at the last opponent loses a third to the screens that stop it, and nothing to Reflect', () => {
    const at = (...actions: CalcAction[]) => damage(hatterene, 'Expanding Force', garchomp, psychicTerrain, oneTarget, ...actions);
    const [min, max] = at();
    expect(at(behind('isReflect'))).toEqual([min, max]);
    for (const screen of ['isLightScreen', 'isAuroraVeil'] as const) {
      const [screenMin, screenMax] = at(behind(screen));
      expect(screenMin / min).toBeCloseTo(2 / 3, 1);
      expect(screenMax / max).toBeCloseTo(2 / 3, 1);
    }
  });

  it('Dragon Darts hits each of two opponents once, and the last one twice', () => {
    const [min, max] = damage(dragapult, 'Dragon Darts', kingambit);
    const last = damage(dragapult, 'Dragon Darts', kingambit, oneTarget);
    expect(last[0] / min).toBeCloseTo(2, 1);
    expect(last[1] / max).toBeCloseTo(2, 1);
  });
});

describe('useDamageCalc', () => {
  it('a matchup that was there before the Pokédex gets its numbers once that is in', () => {
    const state = matchup(garchomp, 'Earthquake', kingambit);
    const { result, rerender } = renderHook(({ list }) => useDamageCalc(state, list), { initialProps: { list: [] as PokemonBaseStats[] } });
    expect(result.current.p1Results[0]).toBeNull();
    rerender({ list: pokemonList });
    expect(result.current.p1Results[0]?.moveName).toBe('Earthquake');
  });

  it('Grass Knot goes by what the defender weighs, also with its types changed or under a name the engine lacks', () => {
    const at = (weightKg: number, nameEn: string, ...actions: CalcAction[]) => {
      const defender = { ...garchomp, id: 9000, nameEn, weightKg };
      const { result } = renderHook(() => useDamageCalc(matchup(hatterene, 'Grass Knot', defender, ...actions), [...pokemonList, defender]));
      return result.current.p1Results[0]!.maxDamage;
    };
    const retyped: CalcAction = { type: 'TOGGLE_TYPE_OVERRIDE', payload: { side: 'p2' } };
    for (const [name, ...actions] of [['Garchomp'], ['Garchomp', retyped], ['Mega Garchomp Z']] as [string, ...CalcAction[]][]) {
      expect(at(200, name, ...actions) / at(9.9, name, ...actions)).toBeCloseTo(6, 0); // 120 BP against 20 BP
    }
  });

  it('a move the engine does not know gets no numbers, and the other moves keep theirs', () => {
    const shadowRush: CalcAction = { type: 'SELECT_MOVE_FOR_SLOT', payload: { side: 'p1', index: 1, move: move('Shadow Rush') } };
    const { result } = renderHook(() => useDamageCalc(matchup(garchomp, 'Earthquake', kingambit, shadowRush), pokemonList));
    expect(result.current.p1Results.map((r) => r?.moveName ?? null)).toEqual(['Earthquake', null, null, null]);
  });

  it('Supreme Overlord counts the fainted', () => {
    const overlord: CalcAction = { type: 'SET_ACTIVE_ABILITY', payload: { side: 'p1', ability: 'Supreme Overlord' } };
    const [min, max] = damage(kingambit, 'Kowtow Cleave', garchomp, overlord);
    const three = damage(kingambit, 'Kowtow Cleave', garchomp, overlord, { type: 'SET_FAINTED_COUNT', payload: { side: 'p1', val: 3 } });
    expect(three[0] / min).toBeCloseTo(1.3, 1);
    expect(three[1] / max).toBeCloseTo(1.3, 1);
  });
});
