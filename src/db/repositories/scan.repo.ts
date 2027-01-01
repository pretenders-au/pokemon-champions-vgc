import { Generations } from '@smogon/calc';
import { getDb, fetchJson, toRows } from '../index';
import { MEGA_STONES } from '@/features/pokemon/utils/items';

import type { ScanLang } from '@/features/scan/playerTypes';
export type { ScanLang } from '@/features/scan/playerTypes';
import type { TextCandidate } from '@/features/scan/textMatch';
export type { TextCandidate } from '@/features/scan/textMatch';

export interface LocalizedNames { en: string; ja: string | null; zhHant: string | null; zhHans: string | null }
export interface MoveVocabEntry { moveId: number; names: LocalizedNames }
export interface NameVocabEntry { key: string; names: LocalizedNames }

export interface PlayerScanVocab {
  movesFor(pokemonId: number): MoveVocabEntry[];
  abilitiesFor(pokemonId: number): NameVocabEntry[];
  items: NameVocabEntry[];
}

interface VocabRows {
  moves: Array<{ id: number; nameEn: string; nameJa: string | null; nameZh: string | null; nameZhHans: string | null }>;
  learnset: Array<{ pokemonId: number; moveId: number }>;
  abilities: Array<{ pokemonId: number; nameEn: string; nameJa: string | null; nameZh: string | null; nameZhHans: string | null }>;
  items: Array<{ nameEn: string; nameJa: string | null; nameZh: string | null; nameZhHans: string | null }>;
}

const legalItemNames = (): Set<string> => {
  const s = new Set<string>(MEGA_STONES);
  for (const item of Generations.get(9).items) s.add(item.name);
  return s;
};

const names = (r: { nameEn: string; nameJa: string | null; nameZh: string | null; nameZhHans: string | null }): LocalizedNames =>
  ({ en: r.nameEn, ja: r.nameJa, zhHant: r.nameZh, zhHans: r.nameZhHans });

export function buildPlayerScanVocab(rows: VocabRows): PlayerScanVocab {
  const movesById = new Map(rows.moves.map(m => [m.id, m]));
  const learnsetByPokemon = new Map<number, number[]>();
  for (const { pokemonId, moveId } of rows.learnset) {
    if (!learnsetByPokemon.has(pokemonId)) learnsetByPokemon.set(pokemonId, []);
    learnsetByPokemon.get(pokemonId)!.push(moveId);
  }
  const abilitiesByPokemon = new Map<number, NameVocabEntry[]>();
  for (const a of rows.abilities) {
    if (!abilitiesByPokemon.has(a.pokemonId)) abilitiesByPokemon.set(a.pokemonId, []);
    abilitiesByPokemon.get(a.pokemonId)!.push({ key: a.nameEn, names: names(a) });
  }
  const legal = legalItemNames();
  return {
    movesFor: (id) => (learnsetByPokemon.get(id) ?? [])
      .map(mid => movesById.get(mid))
      .filter((m): m is NonNullable<typeof m> => !!m)
      .map(m => ({ moveId: m.id, names: names(m) })),
    abilitiesFor: (id) => abilitiesByPokemon.get(id) ?? [],
    items: rows.items.filter(i => legal.has(i.nameEn)).map(i => ({ key: i.nameEn, names: names(i) })),
  };
}

let cached: Promise<PlayerScanVocab> | null = null;
export async function loadPlayerScanVocab(): Promise<PlayerScanVocab> {
  if (cached) return cached;
  cached = (async () => {
    const [db, scanOnly] = await Promise.all([getDb(), fetchJson('player-scan-vocab.json')]);
    const abilitiesById = new Map(db.abilities.map(a => [a.id, a]));
    return buildPlayerScanVocab({
      moves: db.moves,
      learnset: Object.entries<number[]>(scanOnly.learnsets)
        .flatMap(([id, moveIds]) => moveIds.map(moveId => ({ pokemonId: Number(id), moveId }))),
      abilities: db.pokemonAbilities.map(({ pokemonId, abilityId }) => ({ ...abilitiesById.get(abilityId)!, pokemonId })),
      items: toRows(scanOnly.items),
    });
  })();
  cached.catch(() => { cached = null; });
  return cached;
}

export function candidatesForLang(
  entries: Array<{ key?: string; moveId?: number; names: LocalizedNames }>, lang: ScanLang,
): TextCandidate[] {
  const pick = (n: LocalizedNames) =>
    lang === 'en' ? n.en : lang === 'ja' ? n.ja : lang === 'zh-Hant' ? n.zhHant : n.zhHans;
  return entries.map(e => ({
    key: e.moveId != null ? String(e.moveId) : e.key!,
    label: pick(e.names) ?? e.names.en,
  }));
}
