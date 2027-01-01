// src/features/scan/referenceData.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  parseReferenceMap,
  filterByFormatLegal,
  loadReferenceDescriptors,
  loadPlayerPanelDescriptors,
} from './referenceData';
import type { Descriptor } from './types';

const d: Descriptor = { dhash: '0000000000000000', rgb16: [], sil8: [], edge8: [] };

afterEach(() => vi.unstubAllGlobals());

describe('parseReferenceMap', () => {
  it('converts a string-keyed map to numeric-id entries', () => {
    const refs = parseReferenceMap({ '25': d, '10025': d });
    expect(refs.map((r) => r.id).sort((a, b) => a - b)).toEqual([25, 10025]);
  });

  it('expands an id mapped to an array of descriptors into one entry per descriptor', () => {
    const d2: Descriptor = { dhash: '1111111111111111', rgb16: [], sil8: [], edge8: [] };
    const refs = parseReferenceMap({ '6': [d, d2] });
    expect(refs.length).toBe(2);
    expect(refs.every((r) => r.id === 6)).toBe(true);
    expect(refs.map((r) => r.desc)).toEqual([d, d2]);
  });
});

describe('filterByFormatLegal', () => {
  it('keeps only ids in the legal set', () => {
    const refs = parseReferenceMap({ '25': d, '6': d, '9999': d });
    const out = filterByFormatLegal(refs, new Set([25, 6]));
    expect(out.map((r) => r.id).sort((a, b) => a - b)).toEqual([6, 25]);
  });
});

describe('descriptor loaders', () => {
  it('fetches the right file and reports HTTP or JSON errors with its filename', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('reference-descriptors.json')) return new Response(JSON.stringify({ '25': d }));
      if (url.endsWith('player-panel-descriptors.json')) return new Response(JSON.stringify({ '6': d }));
      return new Response('', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect((await loadReferenceDescriptors('/')).map((r) => r.id)).toEqual([25]);
    expect((await loadPlayerPanelDescriptors('/')).map((r) => r.id)).toEqual([6]);

    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }));
    await expect(loadReferenceDescriptors('/')).rejects.toThrow('reference-descriptors.json not found (HTTP 404)');

    fetchMock.mockResolvedValueOnce(new Response('<html>not json</html>', { status: 200 }));
    await expect(loadPlayerPanelDescriptors('/')).rejects.toThrow('player-panel-descriptors.json is missing or not valid JSON');
  });
});
