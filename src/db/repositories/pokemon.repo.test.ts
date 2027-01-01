// The repositories on the files the app ships, against the same questions asked of vgc_pokemon.db.
// Users see these orders in lists: a format's Pokémon come in the order they were added to it.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { Generations, toID } from '@smogon/calc';

const sqlite = new Database('vgc_pokemon.db', { readonly: true });
const column = (sql: string, ...args: unknown[]) => sqlite.prepare(sql).pluck().all(...args);

const fetchFile = vi.fn(async (url: string) => new Response(fs.readFileSync(`public${url}`)));
const load = async () => ({
  ...(await import('@/db')),
  ...(await import('./pokemon.repo')),
  ...(await import('./scan.repo')),
});

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal('fetch', fetchFile);
  fetchFile.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('the dex', () => {
  it('lists the Pokémon and speed tiers of every format in order', async () => {
    const { getDb, pokemonRepository } = await load();
    const names = (await getDb()).formats.map((f) => f.name);
    expect(names).toEqual(column('SELECT name FROM formats ORDER BY id'));
    for (const name of names) {
      const legal = `FROM pokemon p JOIN format_pokemon fp ON fp.pokemon_id = p.id JOIN formats f ON f.id = fp.format_id
                     WHERE f.name = ? ORDER BY`;
      expect((await pokemonRepository.getPokemonListByFormat(name)).map((p) => p.id)).toEqual(column(`SELECT p.id ${legal} fp.rowid`, name));
      const tiers = await pokemonRepository.getSpeedTiers(name);
      expect(tiers.map((p) => p.id)).toEqual(column(`SELECT p.id ${legal} p.base_speed DESC, fp.rowid`, name));
    }
    expect(await pokemonRepository.getPokemonListByFormat('No such format')).toEqual([]);
  });

  it('gives weights in kilograms', async () => {
    const { pokemonRepository } = await load();
    const weights = await Promise.all([6, 445, 987, 925].map(async (id) => (await pokemonRepository.getPokemonById(id))!.weightKg));
    expect(weights).toEqual([90.5, 95, 4, 2.8]); // 925 is Maushold's Family of Four, heavier than that of Three
  });

  it('offers every move a Pokémon learns, and none the damage engine does not know', async () => {
    const { getDb } = await load();
    const { moves } = await getDb();
    expect(moves.filter((m) => !Generations.get(9).moves.get(toID(m.nameEn)))).toEqual([]);
    const offered = new Set(moves.map((m) => m.id));
    expect(column('SELECT DISTINCT move_id FROM pokemon_moves').filter((id) => !offered.has(id as number))).toEqual([]);
  });

  it('gives abilities by slot, and nothing for an unknown Pokémon', async () => {
    const { pokemonRepository } = await load();
    expect(await pokemonRepository.getPokemonAbilities(445)).toEqual(['Sand Veil', 'Rough Skin']);
    expect((await pokemonRepository.getPokemonAbilitiesBilingual(445)).map((a) => a.nameEn)).toEqual(['Sand Veil', 'Rough Skin']);
    expect(await pokemonRepository.getPokemonAbilities(999999)).toEqual([]);
  });

  it('puts the base form before the variants', async () => {
    const { pokemonRepository } = await load();
    const forms = await pokemonRepository.getForms('charizard-mega-x');
    expect(forms.map((f) => f.id)).toEqual([6, 10034, 10035]);
  });

  it('loads the learnsets only for a player scan, in learnset order', async () => {
    const { getDb, loadPlayerScanVocab } = await load();
    await getDb();
    expect(fetchFile.mock.calls).toEqual([['/dex.json']]);
    const vocab = await loadPlayerScanVocab();
    expect(fetchFile.mock.calls).toEqual([['/dex.json'], ['/player-scan-vocab.json']]);
    expect(vocab.movesFor(445).map((m) => m.moveId)).toEqual(column('SELECT move_id FROM pokemon_moves WHERE pokemon_id = 445 ORDER BY rowid'));
  });
});

describe('a file that fails to load', () => {
  const missing = async () => new Response('', { status: 404, statusText: 'Not Found' });

  it('fails every read of the dex until the page is reloaded', async () => {
    const { getDb } = await load();
    fetchFile.mockImplementationOnce(missing);
    await expect(getDb()).rejects.toThrow('Failed to fetch database from /dex.json: Not Found');
    await expect(getDb()).rejects.toThrow('Not Found');
    expect(fetchFile).toHaveBeenCalledTimes(1);
  });

  it('lets the next player scan try the learnsets again', async () => {
    const { getDb, loadPlayerScanVocab } = await load();
    await getDb();
    fetchFile.mockImplementationOnce(missing);
    await expect(loadPlayerScanVocab()).rejects.toThrow('player-scan-vocab.json');
    expect((await loadPlayerScanVocab()).movesFor(445).length).toBeGreaterThan(0);
  });
});
