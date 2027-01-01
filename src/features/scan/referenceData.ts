// src/features/scan/referenceData.ts
import type { Descriptor, ReferenceEntry } from './types';

export function parseReferenceMap(map: Record<string, Descriptor | Descriptor[]>): ReferenceEntry[] {
  return Object.entries(map).flatMap(([id, descOrList]) => {
    const list = Array.isArray(descOrList) ? descOrList : [descOrList];
    return list.map((desc) => ({ id: Number(id), desc }));
  });
}

async function loadDescriptors(filename: string, baseUrl: string): Promise<ReferenceEntry[]> {
  const res = await fetch(`${baseUrl}images/pokemon/${filename}`);
  if (!res.ok) {
    throw new Error(`${filename} not found (HTTP ${res.status}). Generate it: npx tsx scripts/generate-sprite-descriptors.ts`);
  }
  // In dev, a missing file is served as index.html (HTTP 200), so guard the parse
  // and give an actionable message instead of a cryptic JSON syntax error.
  const text = await res.text();
  try {
    return parseReferenceMap(JSON.parse(text));
  } catch {
    throw new Error(`${filename} is missing or not valid JSON. Generate it: npx tsx scripts/generate-sprite-descriptors.ts`);
  }
}

export function loadReferenceDescriptors(baseUrl: string = import.meta.env.BASE_URL): Promise<ReferenceEntry[]> {
  return loadDescriptors('reference-descriptors.json', baseUrl);
}

export function filterByFormatLegal(refs: ReferenceEntry[], legalIds: Set<number>): ReferenceEntry[] {
  return refs.filter((r) => legalIds.has(r.id));
}

// Player team-detail panel sprite crops sit on the purple panel background,
// tightly framed — a different backdrop/framing than reference-descriptors.json.
export function loadPlayerPanelDescriptors(baseUrl: string = import.meta.env.BASE_URL): Promise<ReferenceEntry[]> {
  return loadDescriptors('player-panel-descriptors.json', baseUrl);
}
