export interface SavedBuild {
  nature: string;
  ability: string | null;
  item: string | null;
  sp: { hp: number; atk: number; def: number; spa: number; spd: number; spe: number };
}

export const SAVED_BUILDS_KEY = 'champvgc.savedBuilds';

function readAll(): Record<string, SavedBuild> {
  try {
    const raw = localStorage.getItem(SAVED_BUILDS_KEY);
    return (raw ? (JSON.parse(raw) as Record<string, SavedBuild> | null) : null) ?? {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, SavedBuild>): void {
  try {
    localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify(map));
  } catch {
    /* storage unavailable (private mode / SSR) — silently skip */
  }
}

/** Each build as this window last knew it, to tell what another window has changed since. */
const known = new Map(Object.entries(readAll()).map(([species, build]) => [species, JSON.stringify(build)]));

export function loadSavedBuild(species: string): SavedBuild | null {
  const build = readAll()[species] ?? null;
  known.set(species, JSON.stringify(build));
  return build;
}

/** Whether another window — the floating one, another tab — has saved or reset the build since. */
export function changedElsewhere(species: string): boolean {
  return (known.get(species) ?? 'null') !== JSON.stringify(readAll()[species] ?? null);
}

/** `null` is the default build, which is not kept. */
export function saveBuild(species: string, build: SavedBuild | null): void {
  if (known.get(species) === JSON.stringify(build)) return; // not edited here since
  const all = readAll();
  if (build) all[species] = build;
  else delete all[species];
  writeAll(all);
  loadSavedBuild(species);
}

export function clearBuild(species: string): void {
  const all = readAll();
  delete all[species];
  writeAll(all);
  loadSavedBuild(species);
}
