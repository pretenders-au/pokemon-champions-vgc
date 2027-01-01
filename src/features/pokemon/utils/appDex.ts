import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import { newConfig, type Dex } from '@/features/pokemon/utils/showdown-import';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';

/**
 * The dex set resolution reads from, backed by the repository.
 *
 * Kept out of `showdown-import.ts` so that module stays free of `@/db` and its tests need
 * no database — they pass their own `getAbilities`.
 */
export const appDex = (pokemonList: PokemonBaseStats[], moveList: MoveData[]): Dex => ({
  pokemonList,
  moveList,
  getAbilities: pokemonRepository.getPokemonAbilitiesBilingual,
});

/** `newConfig` with the Pokémon's abilities looked up. Without them it can still be added. */
export const addedPokemon = async (p: PokemonBaseStats) => {
  const abilities = await pokemonRepository.getPokemonAbilities(p.id).catch((e) => {
    console.error('Failed to fetch abilities:', e);
    return [];
  });
  return newConfig(p, abilities);
};
