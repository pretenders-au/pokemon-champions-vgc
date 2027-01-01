// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTeamDetail } from './useTeamDetail';
import { teamRepository as repo, TEAMS_KEY } from '@/db/repositories/team.repo';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { parseShowdownSet, parseShowdownTeam } from '@/features/pokemon/utils/showdown-parser';

// The real team store: this is about the same team being open in two tabs.
const pokedex = vi.hoisted(() => ({ file: Promise.resolve() as Promise<unknown> }));
vi.mock('@/db', () => ({ getDb: () => pokedex.file }));
vi.mock('@/features/formats/FormatContext', () => ({ useFormat: () => ({ format: 'reg-h' }) }));
vi.mock('@/db/repositories/pokemon.repo', () => ({
  pokemonRepository: {
    getPokemonListByFormat: async () => [{ id: 445, nameEn: 'Garchomp' }, { id: 6, nameEn: 'Charizard' }],
    getAllMoves: async () => [], getPokemonAbilities: async () => [], getPokemonAbilitiesBilingual: async () => [],
  },
}));

const mon = (selectedId: number, item: string | null = null) => ({ selectedId, item, nature: 'Hardy', moves: [] } as unknown as PokemonConfig);
const members = async (id: string) => (await repo.getTeamById(id))!.members.map((m) => m.configuration.item ?? m.configuration.selectedId);

/** Runs `fn` and lets the page finish: every read of the team store takes a task of its own. */
const settled = async <T,>(fn: () => T | Promise<T>) => {
  const result = await act(async () => fn());
  for (let i = 0; i < 5; i++) await act(() => new Promise<void>((done) => setTimeout(done)));
  return result;
};

const open = async (...team: PokemonConfig[]) => {
  const id = await repo.createTeam('Rain', team);
  const { result } = renderHook(() => useTeamDetail(id));
  await settled(async () => {});
  const shown = () => result.current.team!.members.map((m) => m.configuration.item ?? m.configuration.selectedId);
  return { id, result, shown };
};
/** The event this page gets once another tab has written the teams. */
const hears = () => settled(async () => { window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });

describe('useTeamDetail — the same team open in two tabs', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    pokedex.file = Promise.resolve();
    vi.stubGlobal('confirm', () => true);
    vi.stubGlobal('alert', vi.fn());
  });

  it('two Pokémon saved in two tabs at the same moment are both saved', async () => {
    const { id, result } = await open(mon(445), mon(6));
    const { result: other } = renderHook(() => useTeamDetail(id));
    await settled(async () => {});
    await settled(async () => { result.current.handleEditPokemonClick(0); other.current.handleEditPokemonClick(1); });
    await settled(async () => {
      void result.current.handleSaveMember(mon(445, 'Leftovers'));
      void other.current.handleSaveMember(mon(6, 'Charcoal'));
    });
    expect(await members(id)).toEqual(['Leftovers', 'Charcoal']);
  });

  it('shows what the other tab saved', async () => {
    const { id, shown } = await open(mon(445));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(445), mon(279)] }));
    await hears();
    expect(shown()).toEqual([445, 279]);
  });

  it('removing one or renaming keeps the one the other tab added', async () => {
    const { id, result } = await open(mon(445), mon(6));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(445), mon(6), mon(279)] })); // not heard of here yet
    await settled(async () => { await result.current.handleRemovePokemon(0); });
    expect(await members(id)).toEqual([6, 279]);

    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(6), mon(279), mon(983)] }));
    await settled(async () => { await result.current.handleRenameTeam('Sun'); });
    expect(await repo.getTeamById(id)).toMatchObject({ name: 'Sun' });
    expect(await members(id)).toEqual([6, 279, 983]);
  });

  it('"Import one" adds to what the other tab saved', async () => {
    const { id, result } = await open(mon(445));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(445), mon(279)] })); // not heard of here yet
    await settled(() => result.current.handleImportSingleShowdown(parseShowdownSet('Charizard')!));
    expect(await members(id)).toEqual([445, 279, 6]);
  });

  it('"Import team" keeps the name the other tab gave it, and says what it assumed', async () => {
    const corrections = vi.fn();
    const onImported = (e: Event) => corrections((e as CustomEvent).detail.corrections);
    window.addEventListener('showdown-imported', onImported);
    const { id, result } = await open(mon(279));
    await repo.updateTeam(id, () => ({ name: 'Sun', members: [mon(279)] }));
    const importing = () => settled(() => result.current.handleImportTeamShowdown(parseShowdownTeam('Charzard\n\nGarchomp')));
    await importing();
    expect(await repo.getTeamById(id)).toMatchObject({ name: 'Sun' });
    expect(await members(id)).toEqual([6, 445]);
    expect(corrections.mock.calls).toEqual([[['Pokémon: Charzard ➔ Charizard']]]);

    vi.stubGlobal('confirm', () => false);
    await importing();
    expect(corrections).toHaveBeenCalledOnce(); // nothing was imported
    window.removeEventListener('showdown-imported', onImported);
  });

  it('an import that cannot be stored says that, and not what it assumed', async () => {
    const onImported = vi.fn();
    window.addEventListener('showdown-imported', onImported);
    const { result, shown } = await open(mon(279));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    await settled(() => result.current.handleImportTeamShowdown(parseShowdownTeam('Charzard\n\nGarchomp')));
    expect(alert).toHaveBeenCalledTimes(1);
    await settled(() => result.current.handleImportSingleShowdown(parseShowdownSet('Charzard')!));
    expect(alert).toHaveBeenCalledTimes(2);
    expect(onImported).not.toHaveBeenCalled();
    expect(shown()).toEqual([279]);
    window.removeEventListener('showdown-imported', onImported);
  });

  it('an open editor saves to the Pokémon it was opened on, wherever that is by then', async () => {
    const { id, result, shown } = await open(mon(445), mon(6), mon(279));
    act(() => result.current.handleEditPokemonClick(2));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(6, 'Leftovers'), mon(279)] }));
    await hears();
    await settled(async () => { await result.current.handleSaveMember(mon(279, 'Damp Rock')); });
    expect(await members(id)).toEqual(['Leftovers', 'Damp Rock']);
    expect(shown()).toEqual(['Leftovers', 'Damp Rock']);
  });

  it('asks before replacing a Pokémon the other tab has changed since it was opened', async () => {
    const { id, result } = await open(mon(445));
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    vi.stubGlobal('confirm', confirm);
    act(() => result.current.handleEditPokemonClick(0));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(445, 'Leftovers')] }));
    const save = () => settled(() => result.current.handleSaveMember(mon(445, 'Life Orb')));
    expect(await save()).toBe(false); // no: the editor stays open
    expect(await members(id)).toEqual(['Leftovers']);
    expect(await save()).toBe(true);
    expect(await members(id)).toEqual(['Life Orb']);
    expect(confirm).toHaveBeenCalledWith('This Pokémon was changed in another window. Replace it with what is shown here?');
  });

  it('a yes replaces that Pokémon only, whatever else the other tab saved while it was asked', async () => {
    const { id, result } = await open(mon(6), mon(445));
    act(() => result.current.handleEditPokemonClick(1));
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(6), mon(445, 'Leftovers')] }));
    const team = (await repo.getTeamById(id))!;
    const further = JSON.stringify([{ ...team, name: 'Sun', members: [{ ...team.members[0], configuration: mon(6, 'Charcoal') }, team.members[1]] }]);
    // This tab stands still while it asks, and can read what was saved meanwhile only a task later.
    vi.stubGlobal('confirm', () => { setTimeout(() => localStorage.setItem(TEAMS_KEY, further)); return true; });
    await settled(async () => { await result.current.handleSaveMember(mon(445, 'Life Orb')); });
    expect(await repo.getTeamById(id)).toMatchObject({ name: 'Sun' });
    expect(await members(id)).toEqual(['Charcoal', 'Life Orb']);
  });

  it('knows a Pokémon again that went and came back, with its team or alone', async () => {
    const { id, result } = await open(mon(6), mon(445));
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    act(() => result.current.handleEditPokemonClick(1));
    await repo.deleteTeam(id);
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [mon(6), mon(445, 'Leftovers')] }));
    await settled(async () => { await result.current.handleSaveMember(mon(445, 'Life Orb')); });
    expect(confirm).toHaveBeenCalledOnce();
    expect(await members(id)).toEqual([6, 'Life Orb']);
  });

  it('refuses a seventh Pokémon', async () => {
    const { id, result } = await open(...[1, 2, 3, 4, 5].map((n) => mon(n)));
    await settled(async () => { await result.current.handleAddPokemonClick({ id: 7 } as never); });
    await repo.updateTeam(id, () => ({ name: 'Rain', members: [1, 2, 3, 4, 5, 6].map((n) => mon(n)) }));
    expect(await settled(() => result.current.handleSaveMember(mon(7)))).toBe(false);
    expect(await members(id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(alert).toHaveBeenCalledWith('This team already has six Pokémon.');
  });

  it('keeps showing a team the other tab deleted, and the next save brings it back', async () => {
    const { id, result, shown } = await open(mon(445), mon(6));
    await repo.deleteTeam(id);
    await hears();
    expect(shown()).toEqual([445, 6]);
    await settled(async () => { await result.current.handleRemovePokemon(0); });
    expect(await members(id)).toEqual([6]);
  });

  it('reports a Pokédex file that does not load, instead of a team of unknown Pokémon', async () => {
    pokedex.file = Promise.reject(new Error('Failed to fetch'));
    pokedex.file.catch(() => {}); // the page asks for it a moment later
    const { result } = await open(mon(445));
    expect(result.current).toMatchObject({ loading: false, error: 'Failed to fetch' });
  });
});
