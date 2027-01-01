// The dex tables every screen loads, read through the repository so the
// "legal in this format" join lives in exactly one place.
import { useEffect, useState } from 'react';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';

/**
 * What `load` gives for `format`, loaded again when that changes. `[]` until the first load lands,
 * and a fetch that resolves after the format changed is dropped. Failures log and keep the last
 * list — no caller renders a loading or error state for the dex.
 */
function useDexList<T>(what: string, load: (format: string) => Promise<T[]>, format: string): T[] {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => {
    let cancelled = false;
    load(format)
      .then((rows) => { if (!cancelled) setList(rows); })
      .catch((e) => console.error(`[dex] ${what} list load failed`, e));
    return () => { cancelled = true; };
  }, [format]);
  return list;
}

/** The Pokémon legal in `format`. */
export const usePokemonList = (format: string): PokemonBaseStats[] =>
  useDexList('pokemon', pokemonRepository.getPokemonListByFormat, format);

/** Every move. Not format-scoped — a move row is the same in any format. */
export const useMoveList = (): MoveData[] => useDexList('move', pokemonRepository.getAllMoves, '');
