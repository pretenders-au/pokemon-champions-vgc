// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useTeams } from './useTeams';
import { TEAMS_KEY } from '@/db/repositories/team.repo';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';

const pokedex = vi.hoisted(() => ({ file: Promise.resolve() as Promise<unknown> }));
vi.mock('@/db', () => ({ getDb: () => pokedex.file }));

const store = (...names: string[]) =>
  localStorage.setItem(TEAMS_KEY, JSON.stringify(names.map((name) => ({ id: name, name, createdAt: new Date(), members: [] }))));

/** Renders the hook and records every `loading` value it returns. */
const setup = async () => {
  const loading: boolean[] = [];
  const view = renderHook(() => {
    const teams = useTeams();
    loading.push(teams.loading);
    return teams;
  });
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return { ...view, loading, names: () => view.result.current.teams.map((t) => t.name).sort() };
};

describe('useTeams', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    pokedex.file = Promise.resolve();
  });

  it('shows the stored teams, and none when there are none', async () => {
    expect((await setup()).names()).toEqual([]);
    store('A');
    expect((await setup()).names()).toEqual(['A']);
  });

  it('is loading until the Pokédex file is in, as every screen with teams names its Pokémon from it', async () => {
    store('A');
    let arrives!: () => void;
    pokedex.file = new Promise<void>((resolve) => { arrives = resolve; });
    const { result } = renderHook(() => useTeams());
    await act(async () => {});
    expect(result.current.loading).toBe(true);
    arrives();
    await waitFor(() => expect(result.current).toMatchObject({ loading: false, error: null, teams: [{ name: 'A' }] }));
  });

  it('says so when that file does not load', async () => {
    pokedex.file = Promise.reject(new Error('Failed to fetch'));
    const { result } = renderHook(() => useTeams());
    await waitFor(() => expect(result.current).toMatchObject({ loading: false, error: 'Failed to fetch' }));
  });

  it('opening a page does not write to the store', async () => {
    store('A');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await setup();
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  it('picks up a team saved in another window, without going back to loading', async () => {
    store('A');
    const { names, loading } = await setup();
    const loaded = loading.length;
    store('A', 'B');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });
    await waitFor(() => expect(names()).toEqual(['A', 'B']));
    expect(loading.slice(loaded)).not.toContain(true);
  });

  it('a team created here joins the ones saved elsewhere since this page opened', async () => {
    const { result, names } = await setup();
    store('Scanned');
    await act(async () => { await result.current.createTeam('Mine'); });
    expect(names()).toEqual(['Mine', 'Scanned']);
  });

  it('says so when a team cannot be stored, and lets the screen know', async () => {
    store('A');
    const { result, names } = await setup();
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    const [team] = result.current.teams;
    for (const save of [
      () => result.current.createTeam('Mine'),
      () => result.current.updateTeam('A', () => ({ name: 'B', members: [] })),
      () => result.current.saveMember(team, null, { selectedId: 445 } as PokemonConfig),
      () => result.current.deleteTeam('A'),
    ]) {
      alert.mockClear();
      await act(async () => { await expect(save()).rejects.toThrow('full'); });
      expect(alert.mock.calls).toEqual([['Your change was not saved. Storage may be full or blocked. Free up some space and try again.']]);
    }
    expect(names()).toEqual(['A']);
  });
});
