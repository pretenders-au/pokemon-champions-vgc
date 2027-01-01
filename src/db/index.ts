import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';

/** What public/dex.json holds. scripts/build-app-data.ts writes it from vgc_pokemon.db. */
interface Dex {
  formats: { name: string; pokemonIds: number[] }[];
  pokemon: PokemonBaseStats[];
  calculatedSpeeds: { pokemonId: number; maxPlus: number; maxNeutral: number; uninvested: number; minMinus: number }[];
  moves: (MoveData & { nameZhHans: string | null })[];
  abilities: { id: number; nameEn: string; nameJa: string | null; nameZh: string | null; nameZhHans: string | null }[];
  pokemonAbilities: { pokemonId: number; abilityId: number; slot: number }[];
  typeEfficacy: { damageTypeId: number; targetTypeId: number; damageFactor: number }[];
}

export const fetchJson = async (file: string) => {
  const baseUrl = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;

  const response = await fetch(`${baseUrl}${file}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch database from ${baseUrl}${file}: ${response.statusText}`);
  }
  return response.json();
};

/** A table is stored as its column names followed by one array per row. */
export const toRows = ([columns, ...rows]: any[][]): any[] =>
  rows.map((row) => Object.fromEntries(columns.map((column, i) => [column, row[i]])));

// A promise, so the file is only loaded once
let dexPromise: Promise<Dex> | null = null;

export const getDb = (): Promise<Dex> => {
  dexPromise ??= (async () => {
    const { formats, ...tables } = await fetchJson('dex.json');
    return { formats, ...Object.fromEntries(Object.entries(tables).map(([name, table]) => [name, toRows(table as any[][])])) } as Dex;
  })();
  return dexPromise;
};
