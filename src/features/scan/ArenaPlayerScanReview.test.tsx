// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import { ArenaPlayerScanReview } from './ArenaPlayerScanReview';
import { buildPlayerScanVocab } from '@/db/repositories/scan.repo';

const pokemonList = [
  { id: 7, nameEn: 'Squirtle', baseHp: 44, baseAttack: 48, baseDefense: 65,
    baseSpAtk: 50, baseSpDef: 64, baseSpeed: 43, type1: 'Water', type2: null, identifier: 'squirtle', nameZh: null },
] as any;

const movesFrame = {
  kind: 'moves',
  panels: Array.from({ length: 6 }, (_, slot) => ({
    slot, species: [{ id: 7, score: 0.9 }], ability: null, item: null, moves: [null, null, null, null],
  })),
} as any;

// Fake usePlayerTeamScan deps (same pattern as PlayerScanPanel.test.tsx).
const mkDeps = () => {
  const scanCalls: unknown[] = [];
  const deps = {
    blobToRgbaImage: async () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    loadVocab: async () => buildPlayerScanVocab({ moves: [], learnset: [], abilities: [], items: [] }),
    scanDeps: {} as any,
    detect: () => null as any,
    scan: async () => { scanCalls.push(1); return movesFrame; },
  } as any;
  return { deps, scanCalls };
};

afterEach(cleanup);

describe('ArenaPlayerScanReview hosting seams', () => {
  it('renders the default file + camera capture buttons when sources is omitted', () => {
    const { deps } = mkDeps();
    render(<ArenaPlayerScanReview portrait={false} pokemonList={pokemonList} moveList={[]} onSave={() => {}} deps={deps} />);
    expect(screen.getByRole('button', { name: 'Add screenshot' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeTruthy();
  });

  it('sources=[] hides the capture buttons (overlay hosting)', () => {
    const { deps } = mkDeps();
    render(<ArenaPlayerScanReview portrait={false} pokemonList={pokemonList} moveList={[]} onSave={() => {}} deps={deps} sources={[]} />);
    expect(screen.queryByRole('button', { name: 'Add screenshot' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Take photo' })).toBeNull();
  });

  it('hint replaces the default intro copy', () => {
    const { deps } = mkDeps();
    render(<ArenaPlayerScanReview portrait={false} pokemonList={pokemonList} moveList={[]} onSave={() => {}} deps={deps} hint={<p>bubble-hint</p>} />);
    expect(screen.getByText('bubble-hint')).toBeTruthy();
    expect(screen.queryByText(/Add the two in-game screens/)).toBeNull();
  });

  it('scans an externally captured frame whenever seq advances, never twice per seq', async () => {
    const { deps, scanCalls } = mkDeps();
    const blob = new Blob(['x']);
    const props = { portrait: false, pokemonList, moveList: [], onSave: () => {}, deps, sources: [] as any[] };
    const view = render(<ArenaPlayerScanReview {...(props as any)} frame={{ blob, seq: 1 }} />);
    await act(async () => {});
    expect(scanCalls).toHaveLength(1);

    view.rerender(<ArenaPlayerScanReview {...(props as any)} frame={{ blob, seq: 1 }} />);
    await act(async () => {});
    expect(scanCalls).toHaveLength(1); // same seq -> no rescan

    view.rerender(<ArenaPlayerScanReview {...(props as any)} frame={{ blob, seq: 2 }} />);
    await act(async () => {});
    expect(scanCalls).toHaveLength(2);
  });
});

describe('ArenaPlayerScanReview layout', () => {
  // The glance grid is one card per row in portrait, three across otherwise. Before
  // `portrait` became a prop this came from a global that jsdom always resolved to
  // 'desktop', so the portrait branch had never executed.
  const renderAt = async (portrait: boolean) => {
    const { deps } = mkDeps();
    render(
      <ArenaPlayerScanReview
        portrait={portrait}
        pokemonList={pokemonList}
        moveList={[]}
        onSave={() => {}}
        deps={deps}
        frame={{ blob: new Blob(['x']), seq: 1 }}
      />
    );
    await act(async () => {});
    return screen.getByTestId('scan-glance-grid');
  };

  it('stacks the glance cards in portrait', async () => {
    expect((await renderAt(true)).style.gridTemplateColumns).toBe('1fr');
  });

  it('lays them out three across otherwise', async () => {
    expect((await renderAt(false)).style.gridTemplateColumns).toContain('repeat(3');
  });
});

describe('ArenaPlayerScanReview species banner transitions', () => {
  it('opens, dismisses, picks a candidate into resolved banner, and reopens via Change', async () => {
    const { deps } = mkDeps();
    const list = [
      ...pokemonList,
      { ...pokemonList[0], id: 4, nameEn: 'Charmander', identifier: 'charmander' },
    ];
    render(
      <ArenaPlayerScanReview
        portrait={false}
        pokemonList={list}
        moveList={[]}
        onSave={() => {}}
        deps={deps}
        frame={{ blob: new Blob(['x']), seq: 1 }}
      />,
    );
    await act(async () => {});

    // Open slot 0 (confident detection -> "Change Pokémon" bar)
    fireEvent.click(screen.getAllByRole('button', { name: /Squirtle/ })[0]);
    expect(screen.getByRole('button', { name: /Change Pokémon/ })).toBeTruthy();

    // Open species band, then close it
    fireEvent.click(screen.getByRole('button', { name: /Change Pokémon/ }));
    expect(screen.getByText('Is this right?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Is this right?')).toBeNull();

    // Reopen and pick candidate -> green "re-derived" banner + "Change" button
    fireEvent.click(screen.getByRole('button', { name: /Change Pokémon/ }));
    fireEvent.click(screen.getByRole('button', { name: /Squirtle.*90%/ }));
    expect(screen.getByText(/Squirtle · re-derived/)).toBeTruthy();

    // Clicking Change reopens the band with resolved prompt
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(screen.getByText('Pick a different Pokémon.')).toBeTruthy();
  });
});
