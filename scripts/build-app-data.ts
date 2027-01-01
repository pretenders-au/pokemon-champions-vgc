/**
 * Write the two JSON files the app reads, from vgc_pokemon.db:
 *
 *   public/dex.json                loaded on every start (src/db/index.ts)
 *   public/player-scan-vocab.json  learnsets and items, loaded by the first player-team scan
 *                                  (src/db/repositories/scan.repo.ts)
 *
 * Run it after every change to vgc_pokemon.db and commit both files:
 *   npx tsx scripts/build-app-data.ts
 *
 * build-app-data.test.ts fails while they don't match the database. A table is its column names
 * followed by one array per row, which is a third of the size of an array of objects. Users see
 * the row order in lists, so every query that could come out in another order says which one.
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { Generations, toID } from '@smogon/calc';

export function buildAppData(): Record<string, string> {
  const db = new Database('vgc_pokemon.db', { readonly: true });
  const table = (sql: string) => {
    const query = db.prepare(sql).raw();
    return [query.columns().map((c) => c.name), ...query.all()];
  };
  const ids = (sql: string, id: unknown) => db.prepare(sql).pluck().all(id);

  // No Pokémon learns the moves the damage engine lacks: those of Let's Go and the Shadow moves.
  const calculable = (move: string) => !!Generations.get(9).moves.get(toID(move));

  const formats = db.prepare('SELECT id, name FROM formats ORDER BY id').all() as { id: number; name: string }[];
  const dex = {
    formats: formats.map(({ id, name }) => ({
      name,
      pokemonIds: ids('SELECT p.id FROM format_pokemon fp JOIN pokemon p ON p.id = fp.pokemon_id WHERE fp.format_id = ? ORDER BY fp.rowid', id),
    })),
    pokemon: table(`SELECT id, identifier, name_en AS nameEn, name_zh AS nameZh, type1, type2,
      base_hp AS baseHp, base_attack AS baseAttack, base_defense AS baseDefense,
      base_sp_atk AS baseSpAtk, base_sp_def AS baseSpDef, base_speed AS baseSpeed, weight / 10.0 AS weightKg
      FROM pokemon ORDER BY id`),
    calculatedSpeeds: table(`SELECT pokemon_id AS pokemonId, max_plus AS maxPlus, max_neutral AS maxNeutral,
      uninvested, min_minus AS minMinus FROM calculated_speeds ORDER BY pokemon_id`),
    moves: table(`SELECT id, identifier, name_en AS nameEn, name_ja AS nameJa, name_zh AS nameZh,
      name_zh_hans AS nameZhHans, type_id AS typeId, damage_class_id AS damageClassId,
      power, accuracy, pp, priority FROM moves ORDER BY id`).filter(([, , nameEn], i) => i === 0 || calculable(nameEn)),
    abilities: table(`SELECT id, name_en AS nameEn, name_ja AS nameJa, name_zh AS nameZh,
      name_zh_hans AS nameZhHans FROM abilities ORDER BY id`),
    pokemonAbilities: table(`SELECT pokemon_id AS pokemonId, ability_id AS abilityId, slot
      FROM pokemon_abilities ORDER BY pokemon_id, ability_id`),
  };

  const learners = db.prepare('SELECT DISTINCT pokemon_id FROM pokemon_moves ORDER BY pokemon_id').pluck().all() as number[];
  const vocab = {
    learnsets: Object.fromEntries(learners.map((id) =>
      [id, ids('SELECT move_id FROM pokemon_moves WHERE pokemon_id = ? ORDER BY rowid', id)])),
    items: table(`SELECT name_en AS nameEn, name_ja AS nameJa, name_zh AS nameZh,
      name_zh_hans AS nameZhHans FROM items ORDER BY id`),
  };
  db.close();

  // One row per line, so a change to the database is readable in a diff.
  const text = (data: object) => `${JSON.stringify(data).replaceAll('],', '],\n')}\n`;
  return { 'dex.json': text(dex), 'player-scan-vocab.json': text(vocab) };
}

if (process.argv[1] && path.basename(process.argv[1]) === 'build-app-data.ts') {
  for (const [file, text] of Object.entries(buildAppData())) {
    fs.writeFileSync(path.join('public', file), text);
    console.log(`public/${file}: ${(text.length / 1000).toFixed(0)} kB`);
  }
}
