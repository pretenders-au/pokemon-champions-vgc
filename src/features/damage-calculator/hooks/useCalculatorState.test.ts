import { describe, it, expect } from 'vitest';
import { calcReducer, initialSide, initialState, sideReducer, type CalcState, type SideAction, type SideState } from './useCalculatorState';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { AEGISLASH_ID } from '@/features/pokemon/hooks/usePokemonEditor';

describe('trick room', () => {
  it('defaults off and toggles', () => {
    expect(initialState.isTrickRoom).toBe(false);
    const next = calcReducer(initialState, { type: 'TOGGLE_TRICK_ROOM' } as any);
    expect(next.isTrickRoom).toBe(true);
  });
});

const rillaboom = { id: 812, nameEn: 'Rillaboom', type1: 'grass', type2: null } as PokemonBaseStats;
const sp = { hp: 0, atk: 32, def: 0, spa: 0, spd: 0, spe: 0 };
const onTheField = { isReflect: true, isLightScreen: true, isAuroraVeil: true, isTailwind: true, faintedCount: 2 };
const onThePokemon = { isHelpingHand: true, isFriendGuard: true, hpPercent: 40, stages: { ...initialSide.stages, atk: 2 }, movesForceCrit: [true, false, false, false] };
const midBattle: SideState = { ...initialSide, selectedId: 445, spAtk: 32, nature: 'Jolly (+SPE, -SPA)', item: 'Life Orb', ...onTheField, ...onThePokemon };

describe('switching Pokémon', () => {
  const switches: SideAction[] = [
    { type: 'SELECT_POKEMON', payload: { side: 'p1', pokemon: rillaboom } },
    { type: 'APPLY_PRESET', payload: { side: 'p1', pokemon: rillaboom, abilities: [], movesData: [], preset: { nature: 'Adamant', sp } } },
    { type: 'IMPORT_SHOWDOWN_SET', payload: { side: 'p1', pokemon: rillaboom, abilities: [], movesData: [], set: { nature: 'Adamant', evs: sp } } },
    { type: 'LOAD_CONFIG', payload: { side: 'p1', pokemon: rillaboom, abilities: [], movesData: [], config: { nature: 'Adamant' } } },
  ];

  it.each(switches.map((action) => [action.type, action] as const))('%s keeps what its side has up, and drops what was on the last one', (_type, action) => {
    const next = sideReducer(midBattle, action);
    expect(next.selectedId).toBe(812);
    expect(next).toMatchObject(onTheField);
    expect(next).toMatchObject({ isHelpingHand: false, isFriendGuard: false, hpPercent: 100, stages: initialSide.stages, movesForceCrit: initialSide.movesForceCrit });
  });
});

describe('a new battle', () => {
  const lastBattle: CalcState = {
    p1: midBattle, p2: { ...midBattle, selectedId: 812 }, battleId: 'game 1', dir: 'p2',
    weather: 'Rain', terrain: 'Psychic', isSpreadTarget: false,
    isFairyAura: true, isDarkAura: true, isAuraBreak: true, isGravity: true, isTrickRoom: true,
  };

  it('clears the last one and keeps both builds', () => {
    const next = calcReducer(lastBattle, { type: 'START_BATTLE', payload: 'game 2' });
    expect(next).toEqual({
      ...initialState, battleId: 'game 2',
      p1: { ...initialSide, selectedId: 445, spAtk: 32, nature: 'Jolly (+SPE, -SPA)', item: 'Life Orb' },
      p2: { ...initialSide, selectedId: 812, spAtk: 32, nature: 'Jolly (+SPE, -SPA)', item: 'Life Orb' },
    });
  });

  it('has Aegislash enter in its Shield Forme', () => {
    const shield: SideState = { ...initialSide, selectedId: AEGISLASH_ID, form: 'Shield', baseAtk: 50, baseDef: 140, baseSpa: 50, baseSpd: 140 };
    const blade = sideReducer(shield, { type: 'TOGGLE_AEGISLASH_FORM', payload: { side: 'p1' } });
    const next = calcReducer({ ...lastBattle, p1: blade, p2: shield }, { type: 'START_BATTLE', payload: 'game 2' });
    expect([next.p1, next.p2]).toEqual([shield, shield]);
  });

  it('starts once', () => {
    expect(calcReducer(lastBattle, { type: 'START_BATTLE', payload: 'game 1' })).toBe(lastBattle);
  });
});

it('loads a team build with fresh HP and cursor and replaces the last form and hit counts', () => {
  const config = { ...midBattle, hpPercent: 55, activeMoveIndex: 3, baseAtk: 85, type1: 'ice', type2: null };
  const side = sideReducer({ ...midBattle, formAbility: { 445: 'Rough Skin' }, movesHits: [2, 4, 5, 1] }, {
    type: 'LOAD_CONFIG',
    payload: { side: 'p1', pokemon: { ...rillaboom, type2: 'dark' }, config, abilities: ['Overgrow'], movesData: [] },
  });
  expect(side).toMatchObject({
    selectedId: 812, hpPercent: 100, activeMoveIndex: 0, baseAtk: 85, type1: 'ice', type2: 'dark',
    movesHits: [3, 3, 3, 3], abilities: ['Overgrow'], ...onTheField,
  });
  expect(side.formAbility).toBeUndefined();
});

it('limits stages and edits crit and hit counts on only the requested side and slot', () => {
  const state = calcReducer(initialState, { type: 'SET_STAT_STAGE', payload: { side: 'p2', stat: 'atk', val: -8 } });
  const hits = calcReducer(state, { type: 'SET_MOVE_HITS', payload: { side: 'p2', index: 1, val: 5 } });
  const crit = calcReducer(hits, { type: 'TOGGLE_MOVE_CRIT', payload: { side: 'p2', index: 3 } });
  expect(crit.p1).toBe(initialState.p1);
  expect(crit.p2).toMatchObject({
    stages: { atk: -6 }, movesHits: [3, 5, 3, 3], movesForceCrit: [false, false, false, true],
  });
});
