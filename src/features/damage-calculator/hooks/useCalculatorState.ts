import { useEffect, useReducer } from 'react';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { getFormattedNature } from '@/features/pokemon/utils/pokemon-natures';
import {
  AEGISLASH_ID, initialPokemonState, pokemonReducer, speciesStats, spreadStats,
  type BuildData, type PokemonAction, type PokemonConfig,
} from '@/features/pokemon/hooks/usePokemonEditor';
import type { SavedBuild } from '../utils/build-store';

type Side = 'p1' | 'p2';

export interface SideState extends PokemonConfig {
  stages: Record<string, number>;
  isReflect: boolean;
  isLightScreen: boolean;
  isAuroraVeil: boolean;
  isHelpingHand: boolean;
  isFriendGuard: boolean;
  isTailwind: boolean;
  movesForceCrit: boolean[];
  movesHits: number[];
  faintedCount: number;
  loadedFromScan: boolean;
  /** By id, the ability of each form this one was swapped from: a Mega that goes back has it again. */
  formAbility?: Record<number, string | null>;
}

/** In the order every layout lists them. */
export const WEATHERS = ['None', 'Sun', 'Rain', 'Sandstorm', 'Snow'] as const;
export const TERRAINS = ['None', 'Electric', 'Grassy', 'Misty', 'Psychic'] as const;

export interface FieldState {
  weather: (typeof WEATHERS)[number];
  terrain: (typeof TERRAINS)[number];
  isSpreadTarget: boolean;
  isFairyAura: boolean;
  isDarkAura: boolean;
  isAuraBreak: boolean;
  isGravity: boolean;
  isTrickRoom: boolean;
}

export interface CalcState extends FieldState {
  p1: SideState;
  p2: SideState;
  /** The battle the conditions belong to, from `readBattleId`. */
  battleId: string | null;
  /** Whose damage the phone layouts show. */
  dir: 'p1' | 'p2';
}

// Build edits carry the target side. Nature and saved configs have different payloads here.
type SideBuildAction = Exclude<PokemonAction, { type: 'LOAD_CONFIG' | 'SET_NATURE' }>;

export type SideAction =
  | (SideBuildAction & { payload: { side: Side } })
  | { type: 'SET_NATURE', payload: { side: Side, nature: string } }
  | { type: 'LOAD_CONFIG', payload: BuildData & { side: Side, config: PokemonConfig } }
  | { type: 'SET_STAT_STAGE', payload: { side: Side, stat: string, val: number } }
  | { type: 'SWAP_FORM', payload: { side: Side, pokemon: PokemonBaseStats } }
  | { type: 'TOGGLE_SIDE_EFFECT', payload: { side: Side, effect: 'isReflect' | 'isLightScreen' | 'isAuroraVeil' | 'isHelpingHand' | 'isFriendGuard' | 'isTailwind' } }
  | { type: 'TOGGLE_MOVE_CRIT', payload: { side: Side, index: number } }
  | { type: 'SET_MOVE_HITS', payload: { side: Side, index: number, val: number } }
  | { type: 'APPLY_SPREAD', payload: { side: Side, sp: SavedBuild['sp'], nature: string } }
  | { type: 'APPLY_SAVED_BUILD', payload: { side: Side, build: SavedBuild } }
  | { type: 'SET_SCAN_LOADED', payload: { side: Side, val: boolean } }
  | { type: 'RESET_BUILD', payload: { side: Side } }
  | { type: 'SET_FAINTED_COUNT', payload: { side: Side, val: number } };

export type FieldAction = 
  | { type: 'SET_WEATHER', payload: FieldState['weather'] }
  | { type: 'SET_TERRAIN', payload: FieldState['terrain'] }
  | { type: 'SET_SPREAD_TARGET', payload: boolean }
  | { type: 'TOGGLE_FIELD_AURA', payload: 'isFairyAura' | 'isDarkAura' | 'isAuraBreak' }
  | { type: 'TOGGLE_GRAVITY' }
  | { type: 'TOGGLE_TRICK_ROOM' };

export type CalcAction = SideAction | FieldAction
  | { type: 'START_BATTLE', payload: string | null }
  | { type: 'SET_DIRECTION', payload: 'p1' | 'p2' };

export const initialSide: SideState = {
  ...initialPokemonState,
  stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  isReflect: false,
  isLightScreen: false,
  isAuroraVeil: false,
  isHelpingHand: false,
  isFriendGuard: false,
  isTailwind: false,
  movesForceCrit: [false, false, false, false],
  movesHits: [3, 3, 3, 3],
  faintedCount: 0,
  loadedFromScan: false,
};

export const initialState: CalcState = {
  p1: { ...initialSide, spAtk: 32, spSpa: 32 },
  p2: initialSide,
  weather: 'None',
  terrain: 'None',
  isSpreadTarget: true,
  isFairyAura: false,
  isDarkAura: false,
  isAuraBreak: false,
  isGravity: false,
  isTrickRoom: false,
  battleId: null,
  dir: 'p1',
};

/** What stays up on a side when another Pokémon takes its place. */
const sideConditions = ({ isReflect, isLightScreen, isAuroraVeil, isTailwind, faintedCount }: SideState) =>
  ({ isReflect, isLightScreen, isAuroraVeil, isTailwind, faintedCount });

/** The same build, as it enters a battle. */
const freshSide = (side: SideState): SideState => ({
  ...(side.form === 'Blade' ? sideReducer(side, { type: 'TOGGLE_AEGISLASH_FORM', payload: { side: 'p1' } }) : side),
  ...sideConditions(initialSide),
  isHelpingHand: false,
  isFriendGuard: false,
  stages: initialSide.stages,
  hpPercent: initialSide.hpPercent,
  movesForceCrit: initialSide.movesForceCrit,
});

export function sideReducer(state: SideState, action: SideAction): SideState {
  switch (action.type) {
    case 'SET_NATURE':
      return pokemonReducer(state, { type: 'SET_NATURE', payload: action.payload.nature });
    case 'SELECT_POKEMON':
    case 'APPLY_PRESET':
    case 'IMPORT_SHOWDOWN_SET':
      return pokemonReducer<SideState>({ ...initialSide, ...sideConditions(state) }, action);
    case 'TOGGLE_SIDE_EFFECT': {
      const { effect } = action.payload;
      return { ...state, [effect]: !state[effect] };
    }
    case 'TOGGLE_MOVE_CRIT': {
      const { index } = action.payload;
      const newMovesForceCrit = [...state.movesForceCrit];
      newMovesForceCrit[index] = !newMovesForceCrit[index];
      return { ...state, movesForceCrit: newMovesForceCrit };
    }
    case 'SET_MOVE_HITS': {
      const { index, val } = action.payload;
      const newMovesHits = [...state.movesHits];
      newMovesHits[index] = val;
      return { ...state, movesHits: newMovesHits };
    }
    case 'SET_STAT_STAGE': {
      const { stat, val } = action.payload;
      const newStages = { ...state.stages, [stat]: Math.min(6, Math.max(-6, val)) };
      return { ...state, stages: newStages };
    }
    case 'APPLY_SPREAD': {
      const { sp, nature } = action.payload;
      return { ...state, ...spreadStats(sp), nature };
    }
    case 'APPLY_SAVED_BUILD': {
      const { build } = action.payload;
      return {
        ...state,
        ...spreadStats(build.sp),
        nature: build.nature,
        activeAbility: build.ability,
        item: build.item,
      };
    }
    case 'SET_SCAN_LOADED': {
      return { ...state, loadedFromScan: action.payload.val };
    }
    case 'RESET_BUILD': {
      return {
        ...state,
        spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
        nature: 'Hardy',
        activeAbility: state.abilities[0] ?? null, formAbility: undefined,
        item: null,
      };
    }
    case 'SWAP_FORM': {
      // Mega evolve / revert: species fields change, the build (moves, SP,
      // nature, ranks, item, HP) is the same mon and stays put. Abilities
      // are refetched by the caller via SET_ABILITIES.
      const { pokemon: p } = action.payload;
      return {
        ...state,
        ...speciesStats(p),
        formAbility: { ...state.formAbility, [state.selectedId!]: state.activeAbility },
        isTypeOverridden: false,
      };
    }
    case 'SET_ABILITIES': {
      const { abilities } = action.payload;
      const before = state.formAbility?.[state.selectedId!];
      return {
        ...state,
        abilities,
        activeAbility: before && abilities.includes(before) ? before : abilities[0] || null
      };
    }
    case 'LOAD_CONFIG': {
      const { config, pokemon: p, abilities, movesData } = action.payload;
      return {
        ...initialSide,
        ...sideConditions(state),
        selectedId: p.id,
        type1: config.type1 ?? p.type1,
        type2: config.type2 ?? p.type2,
        baseHp: config.baseHp ?? p.baseHp,
        baseAtk: config.baseAtk ?? p.baseAttack,
        baseDef: config.baseDef ?? p.baseDefense,
        baseSpa: config.baseSpa ?? p.baseSpAtk,
        baseSpd: config.baseSpd ?? p.baseSpDef,
        baseSpe: config.baseSpe ?? p.baseSpeed,
        moves: movesData,
        abilities,
        activeAbility: config.activeAbility,
        item: config.item,
        spHp: config.spHp,
        spAtk: config.spAtk,
        spDef: config.spDef,
        spSpa: config.spSpa,
        spSpd: config.spSpd,
        spSpe: config.spSpe,
        nature: getFormattedNature(config.nature),
        isTypeOverridden: config.isTypeOverridden || false,
        form: config.form || (p.id === AEGISLASH_ID ? 'Shield' : undefined),
      };
    }
    case 'SET_FAINTED_COUNT': {
      const { val } = action.payload;
      return { ...state, faintedCount: val };
    }
    default:
      return pokemonReducer(state, action);
  }
}

export function calcReducer(state: CalcState, action: CalcAction): CalcState {
  switch (action.type) {
    case 'SET_DIRECTION': return { ...state, dir: action.payload };
    case 'START_BATTLE':
      if (action.payload === state.battleId) return state;
      return { ...initialState, battleId: action.payload, p1: freshSide(state.p1), p2: freshSide(state.p2) };
    case 'SET_WEATHER': return { ...state, weather: action.payload };
    case 'SET_TERRAIN': return { ...state, terrain: action.payload };
    case 'SET_SPREAD_TARGET': return { ...state, isSpreadTarget: action.payload };
    case 'TOGGLE_FIELD_AURA': return { ...state, [action.payload]: !state[action.payload] };
    case 'TOGGLE_GRAVITY': return { ...state, isGravity: !state.isGravity };
    case 'TOGGLE_TRICK_ROOM': return { ...state, isTrickRoom: !state.isTrickRoom };
    default: {
      const { side } = action.payload;
      return { ...state, [side]: sideReducer(state[side], action) };
    }
  }
}

// The page unmounts when the user changes page, turns a tablet or closes the floating window. The
// matchup outlives it, until the app is reloaded.
let lastState = initialState;

export function useCalculatorState() {
  const [state, dispatch] = useReducer(calcReducer, lastState);
  useEffect(() => { lastState = state; }, [state]);
  return { state, dispatch };
}
