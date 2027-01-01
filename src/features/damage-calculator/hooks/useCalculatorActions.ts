import { pokemonRepository } from '@/db/repositories/pokemon.repo';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { PokemonPreset } from '@/features/pokemon/utils/pokemon-presets';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { MoveData } from '@/components/molecules/MoveSearchSelect';
import { CalcAction } from '@/features/damage-calculator/hooks/useCalculatorState';
import { buildMoves, importShowdown, type BuildData, type PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';

type Side = 'p1' | 'p2';

export function useCalculatorActions(
  dispatch: React.Dispatch<CalcAction>,
  pokemonList: PokemonBaseStats[],
  moveList: MoveData[]
) {
  const changeSpecies = (type: 'SELECT_POKEMON' | 'SWAP_FORM') => async (side: Side, pokemon: PokemonBaseStats) => {
    dispatch({ type, payload: { side, pokemon } });
    
    try {
      const abilities = await pokemonRepository.getPokemonAbilities(pokemon.id);
      dispatch({ type: 'SET_ABILITIES', payload: { side, abilities } });
    } catch (error) {
      console.error('Failed to fetch abilities:', error);
    }
  };

  /** What a stored build is loaded with. The abilities may be missing; the build still loads. */
  const buildData = async (pokemon: PokemonBaseStats, moveNames: (string | undefined)[]): Promise<BuildData> => {
    let abilities: string[] = [];
    try {
      abilities = await pokemonRepository.getPokemonAbilities(pokemon.id);
    } catch (e) {}
    return { pokemon, abilities, movesData: buildMoves(moveNames, moveList) };
  };

  const handleSelectPreset = async (side: Side, preset: PokemonPreset) => {
    const pokemon = pokemonList.find(p => p.nameEn === preset.pokemonName);
    if (!pokemon) return;
    const data = await buildData(pokemon, preset.moves);
    dispatch({ type: 'APPLY_PRESET', payload: { side, ...data, preset } });
  };

  const handleLoadConfig = async (side: Side, config: PokemonConfig) => {
    const pokemon = pokemonList.find(p => p.id === config.selectedId);
    if (!pokemon) return;
    const data = await buildData(pokemon, config.moves.map(m => m?.nameEn));
    dispatch({ type: 'LOAD_CONFIG', payload: { side, ...data, config } });
  };

  const handleImportShowdown = (side: Side, set: ParsedShowdownSet) =>
    importShowdown(set, pokemonList, moveList, side, (payload) => dispatch({ type: 'IMPORT_SHOWDOWN_SET', payload: { side, ...payload } }));

  return {
    handleSelectPokemon: changeSpecies('SELECT_POKEMON'),
    // Mega evolve / revert: swap species fields but keep the side's build
    // (moves, SP, nature, ranks, item, HP) — only the abilities refresh.
    handleSwapForm: changeSpecies('SWAP_FORM'),
    handleSelectPreset,
    handleImportShowdown,
    handleLoadConfig,
  };
}
