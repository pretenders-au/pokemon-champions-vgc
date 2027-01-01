import { useReducer, useCallback, useMemo } from 'react';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { MoveData } from '@/components/molecules/MoveSearchSelect';
import { PokemonPreset } from '@/features/pokemon/utils/pokemon-presets';
import { getFormattedNature, toggleNature } from '@/features/pokemon/utils/pokemon-natures';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { resolveSet, KIND_LABEL } from '@/features/pokemon/utils/showdown-import';
import { appDex } from '@/features/pokemon/utils/appDex';

/**
 * How a Pokémon build is edited, independent of who owns the state.
 *
 * PokemonConfigForm is driven by two different reducers — the team editor's
 * (`usePokemonEditor`) and the calculator's (`useSideEditor` over `sideReducer`) — so the
 * form takes this bag rather than either reducer's dispatch. Optional members are the edits
 * a given host doesn't offer; the form hides the control when one is absent.
 */
export interface BuildEditor {
  selectPokemon: (p: PokemonBaseStats) => void;
  selectPreset?: (preset: PokemonPreset) => void;
  importShowdown?: (set: ParsedShowdownSet) => void;
  loadConfig?: (config: PokemonConfig) => void;
  setSp: (key: string, val: number) => void;
  setNature: (nature: string) => void;
  toggleNature: (stat: string, mod: '+' | '-') => void;
  setStage?: (stat: string, val: number) => void;
  setMove: (index: number, m: MoveData) => void;
  clearMove: (index: number) => void;
  setAbility: (ability: string) => void;
  setItem: (item: string | null) => void;
  setType: (slot: 1 | 2, type: string | null) => void;
  toggleTypeOverride: () => void;
  toggleAegislashForm?: () => void;
  resetStats?: () => void;
}

export interface PokemonConfig {
  selectedId: number | null;
  type1: string | null;
  type2: string | null;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  baseSpa: number;
  baseSpd: number;
  baseSpe: number;
  spHp: number;
  spAtk: number;
  spDef: number;
  spSpa: number;
  spSpd: number;
  spSpe: number;
  nature: string;
  moves: (MoveData | null)[];
  activeMoveIndex: number;
  abilities: string[];
  activeAbility: string | null;
  item: string | null;
  hpPercent: number;
  isTypeOverridden: boolean;
  form?: 'Shield' | 'Blade';
}

/**
 * Every field a build consists of — the half of the calculator's `SideState` that is not the
 * battle instance. Written as a map rather than an array because `Record<keyof PokemonConfig,
 * true>` fails to compile when a field is missing, *including an optional one*. A runtime
 * object like `initialPokemonState` cannot show optional fields at all, and test files are
 * excluded from tsc, so this is the only place the list can be held honest.
 *
 * `reducer-agreement.test.ts` compares the two build reducers over exactly these.
 */
const BUILD_FIELD_MAP: Record<keyof PokemonConfig, true> = {
  selectedId: true, type1: true, type2: true,
  baseHp: true, baseAtk: true, baseDef: true, baseSpa: true, baseSpd: true, baseSpe: true,
  spHp: true, spAtk: true, spDef: true, spSpa: true, spSpd: true, spSpe: true,
  nature: true, moves: true, activeMoveIndex: true, abilities: true, activeAbility: true,
  item: true, hpPercent: true, isTypeOverridden: true, form: true,
};

export const BUILD_FIELDS = Object.keys(BUILD_FIELD_MAP) as (keyof PokemonConfig)[];

export interface BuildData {
  pokemon: PokemonBaseStats;
  abilities: string[];
  movesData: (MoveData | null)[];
}

export type PokemonAction<T extends PokemonConfig = PokemonConfig> =
  | { type: 'SET_SP', payload: { key: string, val: number } }
  | { type: 'SET_NATURE', payload: string }
  | { type: 'TOGGLE_NATURE', payload: { stat: string, mod: '+' | '-' } }
  | { type: 'SELECT_POKEMON', payload: { pokemon: PokemonBaseStats } }
  | { type: 'SELECT_MOVE_FOR_SLOT', payload: { index: number, move: MoveData } }
  | { type: 'CLEAR_MOVE_SLOT', payload: { index: number } }
  | { type: 'SET_ACTIVE_MOVE_SLOT', payload: { index: number } }
  | { type: 'SET_ABILITIES', payload: { abilities: string[] } }
  | { type: 'SET_ACTIVE_ABILITY', payload: { ability: string } }
  | { type: 'SET_ITEM', payload: { item: string | null } }
  | { type: 'SET_HP_PERCENT', payload: { val: number } }
  | { type: 'SET_TYPE', payload: { slot: 1 | 2, type: string | null } }
  | { type: 'TOGGLE_TYPE_OVERRIDE' }
  | { type: 'TOGGLE_AEGISLASH_FORM' }
  | { type: 'APPLY_PRESET', payload: BuildData & { preset: PokemonPreset } }
  | { type: 'IMPORT_SHOWDOWN_SET', payload: BuildData & { set: ParsedShowdownSet } }
  | { type: 'LOAD_CONFIG', payload: T }
  | { type: 'RESET_STATS' };

export const initialPokemonState: PokemonConfig = {
  selectedId: null,
  type1: null,
  type2: null,
  baseHp: 100, baseAtk: 100, baseDef: 100, baseSpa: 100, baseSpd: 100, baseSpe: 100,
  spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
  nature: 'Hardy',
  moves: [null, null, null, null],
  activeMoveIndex: 0,
  abilities: [],
  activeAbility: null,
  item: null,
  hpPercent: 100,
  isTypeOverridden: false,
};

export const AEGISLASH_ID = 681;

export const speciesStats = (pokemon: PokemonBaseStats) => ({
  selectedId: pokemon.id,
  type1: pokemon.type1,
  type2: pokemon.type2,
  baseHp: pokemon.baseHp,
  baseAtk: pokemon.baseAttack,
  baseDef: pokemon.baseDefense,
  baseSpa: pokemon.baseSpAtk,
  baseSpd: pokemon.baseSpDef,
  baseSpe: pokemon.baseSpeed,
});

export const spreadStats = (sp: PokemonPreset['sp']) => ({
  spHp: sp.hp,
  spAtk: sp.atk,
  spDef: sp.def,
  spSpa: sp.spa,
  spSpd: sp.spd,
  spSpe: sp.spe,
});

// A side carries its battle conditions alongside the build. Only LOAD_CONFIG replaces
// the whole state, so its payload must include everything the caller wants to keep.
export function pokemonReducer<T extends PokemonConfig>(state: T, action: PokemonAction<T>): T {
  switch (action.type) {
    case 'SET_SP': {
      const { key, val } = action.payload;
      return { ...state, [key]: Math.max(0, Math.min(32, val)) };
    }
    case 'SET_NATURE': {
      return { ...state, nature: action.payload };
    }
    case 'TOGGLE_NATURE': {
      const { stat, mod } = action.payload;
      return { ...state, nature: toggleNature(state.nature, stat, mod) };
    }
    case 'SELECT_POKEMON': {
      const { pokemon } = action.payload;
      // A different species is a different build: the spread does not carry over.
      return {
        ...state,
        ...initialPokemonState,
        moves: [null, null, null, null],
        abilities: [],
        ...speciesStats(pokemon),
        form: pokemon.id === AEGISLASH_ID ? 'Shield' : undefined,
      };
    }
    case 'SELECT_MOVE_FOR_SLOT': {
      const { index, move } = action.payload;
      const newMoves = [...state.moves];
      newMoves[index] = move;
      return { ...state, moves: newMoves, activeMoveIndex: index };
    }
    case 'CLEAR_MOVE_SLOT': {
      const { index } = action.payload;
      const newMoves = [...state.moves];
      newMoves[index] = null;
      return { ...state, moves: newMoves };
    }
    case 'SET_ACTIVE_MOVE_SLOT': {
      const { index } = action.payload;
      return { ...state, activeMoveIndex: index };
    }
    case 'SET_ABILITIES': {
      const { abilities } = action.payload;
      return {
        ...state,
        abilities,
        activeAbility: abilities[0] || null
      };
    }
    case 'SET_ACTIVE_ABILITY': {
      const { ability } = action.payload;
      return { ...state, activeAbility: ability };
    }
    case 'SET_ITEM': {
      const { item } = action.payload;
      return { ...state, item };
    }
    case 'SET_HP_PERCENT': {
      const { val } = action.payload;
      return { ...state, hpPercent: val };
    }
    case 'SET_TYPE': {
      const { slot, type } = action.payload;
      const typeKey = slot === 1 ? 'type1' : 'type2';
      return { ...state, [typeKey]: type };
    }
    case 'TOGGLE_TYPE_OVERRIDE': {
      return { ...state, isTypeOverridden: !state.isTypeOverridden };
    }
    case 'TOGGLE_AEGISLASH_FORM': {
      if (state.selectedId !== AEGISLASH_ID) return state;
      const newForm = state.form === 'Shield' ? 'Blade' : 'Shield';
      return {
        ...state,
        form: newForm,
        baseAtk: state.baseDef,
        baseDef: state.baseAtk,
        baseSpa: state.baseSpd,
        baseSpd: state.baseSpa,
      };
    }
    case 'APPLY_PRESET':
    case 'IMPORT_SHOWDOWN_SET': {
      const { pokemon, abilities, movesData } = action.payload;
      const { ability, item, nature } = action.type === 'APPLY_PRESET' ? action.payload.preset : action.payload.set;
      const sp = action.type === 'APPLY_PRESET' ? action.payload.preset.sp : action.payload.set.evs;
      return {
        ...state,
        ...speciesStats(pokemon),
        ...spreadStats(sp),
        nature: getFormattedNature(nature),
        moves: movesData,
        // Replacing all four slots leaves the old cursor pointing at a move the user never chose.
        activeMoveIndex: 0,
        abilities,
        activeAbility: ability && abilities.includes(ability) ? ability : (abilities[0] || null),
        item,
        hpPercent: 100,
        isTypeOverridden: false,
        form: pokemon.id === AEGISLASH_ID ? 'Shield' : undefined,
      };
    }
    case 'LOAD_CONFIG': {
      const config = action.payload;
      return {
        ...config,
        nature: getFormattedNature(config.nature),
        // Builds saved before `form` existed carry none. Without this the first
        // TOGGLE_AEGISLASH_FORM swaps the base stats and calls the result 'Shield'.
        form: config.form || (config.selectedId === AEGISLASH_ID ? 'Shield' : undefined),
      };
    }
    case 'RESET_STATS': {
      return {
        ...state,
        spHp: 0,
        spAtk: 0,
        spDef: 0,
        spSpa: 0,
        spSpd: 0,
        spSpe: 0,
      };
    }
    default: return state;
  }
}

/** A build's moves as they are in the dex now: always four slots, empty where a move is missing or unknown. */
export function buildMoves(names: (string | undefined)[], moveList: MoveData[]): (MoveData | null)[] {
  return [0, 1, 2, 3].map((i) => moveList.find((m) => m.nameEn === names[i]) ?? null);
}

/** Loads one pasted set through `apply`, and says what had to be corrected. */
export async function importShowdown(
  set: ParsedShowdownSet,
  pokemonList: PokemonBaseStats[],
  moveList: MoveData[],
  side: 'single' | 'p1' | 'p2',
  apply: (payload: BuildData & { set: ParsedShowdownSet }) => void,
) {
  const result = await resolveSet(set, appDex(pokemonList, moveList));

  // Loading one set aborts on the first failure, in the order set resolution
  // reports them: species, ability, item, nature, then moves.
  if (!result.ok || result.errors.length > 0) {
    const { kind, value } = result.errors[0];
    alert(`Could not find ${KIND_LABEL[kind]} matching "${value}"`);
    return;
  }
  const { corrections } = result;
  const { pokemon, abilityNames, activeAbility, item, movesData } = result.resolved;
  apply({ pokemon, abilities: abilityNames, movesData, set: { ...set, species: pokemon.nameEn, ability: activeAbility, item } });

  if (corrections.length > 0) {
    window.dispatchEvent(new CustomEvent('showdown-imported', { detail: { side, corrections } }));
  }
  return corrections;
}

export const usePokemonEditor = (initialConfig?: PokemonConfig) => {
  const [state, dispatch] = useReducer(pokemonReducer, initialConfig || initialPokemonState);

  const handleSelectPokemon = useCallback(async (p: PokemonBaseStats) => {
    dispatch({ type: 'SELECT_POKEMON', payload: { pokemon: p } });
    
    try {
      const abilityNames = await pokemonRepository.getPokemonAbilities(p.id);
      dispatch({ type: 'SET_ABILITIES', payload: { abilities: abilityNames } });
      return abilityNames;
    } catch (error) {
      console.error('Failed to fetch abilities:', error);
      return [];
    }
  }, []);

  const handleSelectPreset = useCallback(async (preset: PokemonPreset, pokemonList: PokemonBaseStats[], moveList: MoveData[]) => {
    const p = pokemonList.find(p => p.nameEn === preset.pokemonName);
    if (!p) return;
    
    let abilityNames: string[] = [];
    try {
      abilityNames = await pokemonRepository.getPokemonAbilities(p.id);
    } catch (e) {
      console.error('Failed to fetch abilities for preset:', e);
    }

    dispatch({
      type: 'APPLY_PRESET',
      payload: { pokemon: p, abilities: abilityNames, movesData: buildMoves(preset.moves, moveList), preset },
    });
  }, []);

  const handleImportShowdown = useCallback(async (set: ParsedShowdownSet, pokemonList: PokemonBaseStats[], moveList: MoveData[]) => {
    await importShowdown(set, pokemonList, moveList, 'single', (payload) => dispatch({ type: 'IMPORT_SHOWDOWN_SET', payload }));
  }, []);

  const loadConfig = useCallback((config: PokemonConfig) => {
    dispatch({ type: 'LOAD_CONFIG', payload: config });
  }, []);

  // Everything that needs no dex. The host adds selectPreset/importShowdown, which do.
  const editor = useMemo<BuildEditor>(() => ({
    selectPokemon: handleSelectPokemon,
    setSp: (key, val) => dispatch({ type: 'SET_SP', payload: { key, val } }),
    setNature: (nature) => dispatch({ type: 'SET_NATURE', payload: nature }),
    toggleNature: (stat, mod) => dispatch({ type: 'TOGGLE_NATURE', payload: { stat, mod } }),
    setMove: (index, move) => dispatch({ type: 'SELECT_MOVE_FOR_SLOT', payload: { index, move } }),
    clearMove: (index) => dispatch({ type: 'CLEAR_MOVE_SLOT', payload: { index } }),
    setAbility: (ability) => dispatch({ type: 'SET_ACTIVE_ABILITY', payload: { ability } }),
    setItem: (item) => dispatch({ type: 'SET_ITEM', payload: { item } }),
    setType: (slot, type) => dispatch({ type: 'SET_TYPE', payload: { slot, type } }),
    toggleTypeOverride: () => dispatch({ type: 'TOGGLE_TYPE_OVERRIDE' }),
    toggleAegislashForm: () => dispatch({ type: 'TOGGLE_AEGISLASH_FORM' }),
    resetStats: () => dispatch({ type: 'RESET_STATS' }),
  }), [handleSelectPokemon]);

  return { state, editor, handleSelectPreset, handleImportShowdown, loadConfig };
};
