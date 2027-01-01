// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useTeamDetail } from './useTeamDetail';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { renderHook, act } from '@testing-library/react';
import { pokemonRepository } from '@/db/repositories/pokemon.repo';

// Mock react router params
vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: '123' }),
  Link: () => null
}));

// Mock useTeams hook
const mockUpdateTeam = vi.fn();
const mockGetTeam = vi.fn(() => Promise.resolve({
  id: '123',
  name: 'My Team',
  members: []
}));
vi.mock('@/features/teams/hooks/useTeams', () => ({
  useTeams: () => ({
    getTeam: mockGetTeam,
    updateTeam: async (id: string, edit: (stored: unknown) => { name: string; members: unknown[] }) => {
      const { name, members } = edit(await mockGetTeam());
      mockUpdateTeam(id, name, members);
    },
    loading: false
  })
}));

// Mock pokemonRepository
vi.mock('@/db/repositories/pokemon.repo', () => ({
  pokemonRepository: {
    getPokemonListByFormat: vi.fn(() => Promise.resolve([
      { id: 591, nameEn: 'Amoonguss', nameZh: '敗露球菇', baseHp: 114, type1: 'Grass', type2: 'Poison', baseAttack: 85, baseDefense: 70, baseSpAtk: 85, baseSpDef: 80, baseSpeed: 30 }
    ])),
    getAllMoves: vi.fn(() => Promise.resolve([
      { id: 1, nameEn: 'Spore', nameZh: '蘑菇孢子' },
      { id: 2, nameEn: 'Rage Powder', nameZh: '愤怒粉' }
    ])),
    getPokemonAbilities: vi.fn(() => Promise.resolve([
      'Regenerator',
      'Chlorophyll'
    ])),
    getPokemonAbilitiesBilingual: vi.fn(() => Promise.resolve([
      { nameEn: 'Regenerator', nameZh: '再生力' },
      { nameEn: 'Chlorophyll', nameZh: '葉綠素' }
    ]))
  }
}));

// Mock format context
vi.mock('@/features/formats/FormatContext', () => ({
  useFormat: () => ({ format: 'vgc' })
}));

// Mock Modal registry
vi.mock('@/hooks/useModalRegistry', () => ({
  useModalRegistry: () => ({
    openModal: vi.fn(),
    closeModal: vi.fn(),
    isModalOpen: vi.fn()
  })
}));

describe('useTeamDetail - handleImportSingleShowdown with fuzzy matches', () => {
  let alertSpy: any;

  beforeEach(() => {
    alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    mockUpdateTeam.mockClear();
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('correctly imports fuzzy matched set, logs corrections and triggers event', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));

    // Wait for initial useEffect fetches to resolve
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: 'Amoongus', // fuzzy typo
      ability: 'Regeneratr', // fuzzy typo
      item: 'Rocky Helmt', // fuzzy typo
      nature: 'Bold',
      evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spor', 'Rage Powdr'] // fuzzy typos
    };

    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent');

    let corrections: string[] | undefined;
    await act(async () => {
      corrections = await result.current.handleImportSingleShowdown(set);
    });

    expect(corrections).toContain('Pokémon: Amoongus ➔ Amoonguss');
    expect(corrections).toContain('Ability: Regeneratr ➔ Regenerator');
    expect(corrections).toContain('Item: Rocky Helmt ➔ Rocky Helmet');
    expect(corrections).toContain('Move: Spor ➔ Spore');
    expect(corrections).toContain('Move: Rage Powdr ➔ Rage Powder');

    expect(mockUpdateTeam).toHaveBeenCalledWith(
      '123',
      'My Team',
      expect.arrayContaining([
        expect.objectContaining({
          selectedId: 591,
          activeAbility: 'Regenerator',
          item: 'Rocky Helmet',
          moves: [
            expect.objectContaining({ nameEn: 'Spore' }),
            expect.objectContaining({ nameEn: 'Rage Powder' }),
            null,
            null
          ]
        })
      ])
    );

    expect(dispatchEventSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    dispatchEventSpy.mockRestore();
  });

  it('alerts and returns early if species match fails', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: 'UnknownPoke',
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await act(async () => {
      await result.current.handleImportSingleShowdown(set);
    });

    expect(alertSpy).toHaveBeenCalledWith('Could not find Pokémon matching "UnknownPoke"');
    expect(mockUpdateTeam).not.toHaveBeenCalled();
  });

  it('alerts and returns early if ability match fails', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Huge Power', // not in Amoonguss's ability list
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await act(async () => {
      await result.current.handleImportSingleShowdown(set);
    });

    expect(alertSpy).toHaveBeenCalledWith('Could not find Ability matching "Huge Power"');
    expect(mockUpdateTeam).not.toHaveBeenCalled();
  });

  it('alerts and returns early if item match fails', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Regenerator',
      item: 'Fake Item Name Here',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await act(async () => {
      await result.current.handleImportSingleShowdown(set);
    });

    expect(alertSpy).toHaveBeenCalledWith('Could not find Item matching "Fake Item Name Here"');
    expect(mockUpdateTeam).not.toHaveBeenCalled();
  });

  it('alerts and returns early if move match fails', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Fake Move Name']
    };

    await act(async () => {
      await result.current.handleImportSingleShowdown(set);
    });

    expect(alertSpy).toHaveBeenCalledWith('Could not find Move matching "Fake Move Name"');
    expect(mockUpdateTeam).not.toHaveBeenCalled();
  });

  it('correctly imports Chinese/bilingual set, resolves Chinese terms, logs corrections, and updates state', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const set: ParsedShowdownSet = {
      species: '敗露球菇',
      ability: '再生力',
      item: '凹凸頭盔',
      nature: 'Bold',
      evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['蘑菇孢子', '愤怒粉']
    };

    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent');

    let corrections: string[] | undefined;
    await act(async () => {
      corrections = await result.current.handleImportSingleShowdown(set);
    });

    expect(corrections).toContain('Ability: 再生力 ➔ Regenerator');
    expect(corrections).toContain('Item: 凹凸頭盔 ➔ Rocky Helmet');

    expect(mockUpdateTeam).toHaveBeenCalledWith(
      '123',
      'My Team',
      expect.arrayContaining([
        expect.objectContaining({
          selectedId: 591,
          activeAbility: 'Regenerator',
          item: 'Rocky Helmet',
          moves: [
            expect.objectContaining({ nameEn: 'Spore' }),
            expect.objectContaining({ nameEn: 'Rage Powder' }),
            null,
            null
          ]
        })
      ])
    );

    expect(dispatchEventSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    dispatchEventSpy.mockRestore();
  });
});

describe('useTeamDetail - handleAddPokemonClick', () => {
  const amoonguss = { id: 591, nameEn: 'Amoonguss', identifier: 'amoonguss', nameZh: null, type1: 'Grass', type2: 'Poison', baseHp: 114, baseAttack: 85, baseDefense: 70, baseSpAtk: 85, baseSpDef: 80, baseSpeed: 30 };

  it('opens the editor on the Pokémon with nothing chosen yet, in the form teams are stored in', async () => {
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => { await result.current.handleAddPokemonClick(amoonguss); });
    expect(JSON.stringify(result.current.currentConfig)).toBe(JSON.stringify({
      selectedId: 591, type1: 'Grass', type2: 'Poison',
      baseHp: 114, baseAtk: 85, baseDef: 70, baseSpa: 85, baseSpd: 80, baseSpe: 30,
      spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
      nature: 'Hardy', moves: [null, null, null, null], activeMoveIndex: 0, abilities: ['Regenerator', 'Chlorophyll'], activeAbility: 'Regenerator', item: null, hpPercent: 100, isTypeOverridden: false,
    }));
  });

  it('adds it without abilities when those do not load', async () => {
    vi.mocked(pokemonRepository.getPokemonAbilities).mockRejectedValueOnce(new Error('offline'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useTeamDetail('123'));
    await act(async () => { await result.current.handleAddPokemonClick(amoonguss); });
    expect(result.current.currentConfig).toMatchObject({ selectedId: 591, abilities: [], activeAbility: null });
    log.mockRestore();
  });
});
