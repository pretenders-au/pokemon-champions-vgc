import { getDb } from '@/db';
import { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { MoveData } from '@/components/molecules/MoveSearchSelect';
import { DEFAULT_FORMAT } from '@/features/formats/format-utils';

/** The abilities of a Pokémon by slot. */
const abilitiesOf = async (pokemonId: number) => {
  const db = await getDb();
  return db.pokemonAbilities
    .filter((pa) => pa.pokemonId === pokemonId)
    .sort((a, b) => a.slot - b.slot)
    .map((pa) => db.abilities.find((a) => a.id === pa.abilityId)!);
};

export const pokemonRepository = {
  async getPokemonListByFormat(formatName: string = DEFAULT_FORMAT): Promise<PokemonBaseStats[]> {
    const db = await getDb();
    const byId = new Map(db.pokemon.map((p) => [p.id, p]));
    return (db.formats.find((f) => f.name === formatName)?.pokemonIds ?? []).map((id) => byId.get(id)!);
  },

  /** The Pokémon legal in the format with their speed benchmarks, fastest first. */
  async getSpeedTiers(formatName: string) {
    const list = await this.getPokemonListByFormat(formatName);
    const speedsById = new Map((await getDb()).calculatedSpeeds.map(({ pokemonId, ...speeds }) => [pokemonId, speeds]));
    return list
      .flatMap((p) => {
        const speeds = speedsById.get(p.id);
        return speeds ? [{ id: p.id, name: p.nameEn || 'Unknown', nameZh: p.nameZh, baseSpeed: p.baseSpeed, ...speeds }] : [];
      })
      .sort((a, b) => b.baseSpeed - a.baseSpeed);
  },

  async getPokemonById(id: number): Promise<PokemonBaseStats | undefined> {
    return (await getDb()).pokemon.find((p) => p.id === id);
  },

  /** Every Pokémon sharing the first word of the identifier (e.g., 'charizard' in 'charizard-mega-x'), itself included. */
  async getForms(identifier: string): Promise<{ id: number; name: string }[]> {
    const { pokemon } = await getDb();
    const baseId = identifier.split('-')[0];
    return [
      ...pokemon.filter((p) => p.identifier === baseId), // Base form
      ...pokemon.filter((p) => p.identifier.startsWith(`${baseId}-`)).slice(0, 20),
    ].map((p) => ({ id: p.id, name: p.nameEn || 'Unknown' }));
  },

  async getAllMoves(): Promise<MoveData[]> {
    return [...(await getDb()).moves];
  },

  async getPokemonAbilities(pokemonId: number): Promise<string[]> {
    return (await abilitiesOf(pokemonId)).map((a) => a.nameEn).filter((name) => !!name);
  },

  async getPokemonAbilitiesBilingual(pokemonId: number): Promise<{ nameEn: string; nameZh: string | null }[]> {
    return (await abilitiesOf(pokemonId)).map(({ nameEn, nameZh }) => ({ nameEn, nameZh })).filter((a) => !!a.nameEn);
  }
};
