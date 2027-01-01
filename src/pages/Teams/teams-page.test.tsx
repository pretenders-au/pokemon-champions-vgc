// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ViewportMode } from '@/hooks/useViewportMode';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { parseShowdownTeam } from '@/features/pokemon/utils/showdown-parser';
import { teamRepository, TEAMS_KEY, type TeamWithMembers } from '@/db/repositories/team.repo';

// The real team store and hook run here; only the dex, the format and the viewport are stubbed.
const viewport = vi.hoisted(() => ({ mode: 'arena-landscape' as ViewportMode }));
vi.mock('@/db', () => ({ getDb: async () => ({}) }));
vi.mock('@/hooks/useViewportMode', () => ({ useViewportMode: () => viewport.mode }));
vi.mock('@/features/formats/FormatContext', () => ({ useFormat: () => ({ format: 'reg-h' }) }));
vi.mock('@/features/pokemon/hooks/useDex', () => {
  const list = [{ id: 445, identifier: 'garchomp', nameEn: 'Garchomp' }, { id: 6, identifier: 'charizard', nameEn: 'Charizard' }];
  return { usePokemonList: () => list, useMoveList: () => [] };
});
vi.mock('@/features/scan/ArenaPlayerScanReview', () => ({
  ArenaPlayerScanReview: ({ onSave }: { onSave: (m: PokemonConfig[]) => void }) => (
    <button onClick={() => onSave([{ selectedId: 6, nature: 'Hardy', moves: [] } as unknown as PokemonConfig])}>save scan</button>
  ),
}));
vi.mock('@/features/scan/ScanTeamModal', () => ({
  default: ({ isOpen, host }: { isOpen: boolean; host: { onImport: (sets: unknown[]) => void } }) =>
    isOpen ? <button onClick={() => host.onImport(parseShowdownTeam('Garchomp\n\nCharizrd\n\nMissingno'))}>import scan</button> : null,
}));

import TeamsPage from './index';

const mon = (selectedId: number, item: string | null = null) => ({
  selectedId, item, nature: 'Hardy', moves: [null, null, null, null], spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
} as unknown as PokemonConfig);
const app = () => <MemoryRouter initialEntries={['/teams']}><TeamsPage /></MemoryRouter>;
const saved = async () => (await teamRepository.getAllTeams()).map((t) => [t.name, t.members.map((m) => m.configuration.selectedId)]);

/** Runs `fn` and lets the page finish: every read of the team store takes a task of its own. */
const settled = async <T,>(fn: () => T | Promise<T>) => {
  const result = await act(async () => fn());
  for (let i = 0; i < 5; i++) await act(() => new Promise<void>((done) => setTimeout(done)));
  return result;
};

/** A team the floating window saves while this page is open. */
const saveInFloatingWindow = (name: string) => {
  const stored = JSON.parse(localStorage.getItem(TEAMS_KEY) ?? '[]') as TeamWithMembers[];
  localStorage.setItem(TEAMS_KEY, JSON.stringify([...stored, { id: name, name, createdAt: new Date(Date.now() + 1000), members: [] }]));
  window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY }));
};

describe('Teams page on a phone', () => {
  beforeEach(() => {
    localStorage.clear();
    viewport.mode = 'arena-landscape';
  });

  it('keeps the edit, and the whole team, when the phone is turned half way through', async () => {
    await teamRepository.createTeam('Rain', [mon(445), mon(445), mon(6)]);
    const view = render(app());
    fireEvent.click(await screen.findByRole('button', { name: 'Edit team' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Charizard' }));
    fireEvent.change(screen.getByPlaceholderText('Team name'), { target: { value: 'Sun' } });

    viewport.mode = 'arena';
    view.rerender(app());
    expect(screen.getByText(/2 Pokémon ready/i)).toBeTruthy();
    await settled(async () => { fireEvent.click(screen.getByText('Save changes')); });
    expect(await saved()).toEqual([['Sun', [445, 445]]]);
  });

  it('a team saved in the floating window does not close the add screen', async () => {
    render(app());
    fireEvent.click((await screen.findAllByRole('button', { name: 'New team' }))[0]);
    fireEvent.change(screen.getByPlaceholderText('Team name'), { target: { value: 'Half typed' } });
    await settled(async () => { saveInFloatingWindow('Scanned'); });
    expect((screen.getByPlaceholderText('Team name') as HTMLInputElement).value).toBe('Half typed');
  });

  it('stores a pasted team once and closes the add screen', async () => {
    render(app());
    fireEvent.click((await screen.findAllByRole('button', { name: 'New team' }))[0]);
    fireEvent.change(screen.getByPlaceholderText(/paste a Pokémon Showdown team export/), { target: { value: 'Garchomp\nJolly Nature' } });
    await settled(async () => { fireEvent.click(screen.getByText('Create team')); });
    expect(screen.queryByPlaceholderText('Team name')).toBeNull();
    expect(await saved()).toEqual([["Garchomp's Team", [445]]]);
  });

  it('a scan made while editing a team replaces that team', async () => {
    await teamRepository.createTeam('Rain', [mon(445)]);
    render(app());
    fireEvent.click(await screen.findByRole('button', { name: 'Edit team' }));
    fireEvent.click(screen.getByText('Scan'));
    const saveScan = await screen.findByText('save scan');
    await settled(async () => { fireEvent.click(saveScan); });
    expect(screen.queryByPlaceholderText('Team name')).toBeNull();
    expect(await saved()).toEqual([['Rain', [6]]]);
  });

  it('keeps an open Pokémon open when another window saves the same team, and then keeps both changes', async () => {
    const id = await teamRepository.createTeam('Rain', [mon(6), mon(445)]);
    render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[1]);
    fireEvent.change(screen.getAllByRole('slider')[1], { target: { value: '32' } });
    await settled(async () => {
      await teamRepository.updateTeam(id, () => ({ name: 'Rain', members: [mon(6, 'Leftovers'), mon(445)] }));
      window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY }));
    });
    await settled(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save to team' })); });
    const team = (await teamRepository.getTeamById(id))!;
    expect(team.members.map((m) => [m.configuration.item, m.configuration.spAtk])).toEqual([['Leftovers', 0], [null, 32]]);
  });

  it.each([
    ['deleted the team', (id: string) => teamRepository.deleteTeam(id)],
    ['took it out', (id: string) => teamRepository.updateTeam(id, () => ({ name: 'Rain', members: [mon(6)] }))],
  ])('keeps an open Pokémon open when another tab %s, and saving brings it back', async (_what, other) => {
    const id = await teamRepository.createTeam('Rain', [mon(6), mon(445)]);
    render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[1]);
    fireEvent.change(screen.getAllByRole('slider')[1], { target: { value: '32' } });
    await settled(async () => { await other(id); window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });
    await settled(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save to team' })); });
    expect((await teamRepository.getTeamById(id))!.members.map((m) => [m.configuration.selectedId, m.configuration.spAtk])).toEqual([[6, 0], [445, 32]]);
  });

  it('a team deleted here stays deleted, also if the phone was turned away from one of its Pokémon', async () => {
    await teamRepository.createTeam('Rain', [mon(445)]);
    vi.stubGlobal('confirm', () => true);
    const view = render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[0]);
    const turn = (mode: ViewportMode) => { viewport.mode = mode; view.rerender(app()); };
    turn('arena');
    await settled(async () => { fireEvent.click(screen.getByText('Delete')); });
    turn('arena-landscape');
    expect(screen.queryByRole('button', { name: 'Save to team' })).toBeNull();
  });

  it('deleting one keeps the team that another window saved while this one was asking', async () => {
    await teamRepository.createTeam('Rain', [mon(445)]);
    const both = JSON.stringify([...await teamRepository.getAllTeams(), { id: 'sun', name: 'Sun', createdAt: new Date(), members: [] }]);
    // This page stands still while it asks, and can read what was saved meanwhile only a task later.
    vi.stubGlobal('confirm', () => { setTimeout(() => localStorage.setItem(TEAMS_KEY, both)); return true; });
    render(app());
    const button = await screen.findByRole('button', { name: 'Delete team' });
    await settled(() => { fireEvent.click(button); });
    expect(await saved()).toEqual([['Sun', []]]);
  });

  it('asks before replacing a Pokémon another tab has changed since it was opened', async () => {
    const id = await teamRepository.createTeam('Rain', [mon(445)]);
    const item = async () => (await teamRepository.getTeamById(id))!.members[0].configuration.item;
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    vi.stubGlobal('confirm', confirm);
    render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[0]);
    await settled(async () => { await teamRepository.updateTeam(id, () => ({ name: 'Rain', members: [mon(445, 'Leftovers')] })); window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });
    const save = () => settled(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save to team' })); });
    await save(); // no: nothing is saved, and the editor stays
    expect(await item()).toBe('Leftovers');
    await save();
    expect(await item()).toBeNull();
    expect(confirm.mock.calls).toEqual(Array(2).fill(['This Pokémon was changed in another window. Replace it with what is shown here?']));
  });

  it('saving a Pokémon goes by the stored team, also when this page has not heard of a change yet', async () => {
    const id = await teamRepository.createTeam('Rain', [mon(6), mon(445)]);
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[1]);
    await teamRepository.updateTeam(id, () => ({ name: 'Sun', members: [mon(6, 'Charcoal'), mon(445, 'Leftovers')] }));
    await settled(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save to team' })); });
    expect(confirm).toHaveBeenCalledOnce();
    expect(await teamRepository.getTeamById(id)).toMatchObject({ name: 'Sun', members: [{ configuration: { item: 'Charcoal' } }, { configuration: { item: null } }] });
  });

  it('does not put a Pokémon back into a team that another tab has filled', async () => {
    const id = await teamRepository.createTeam('Rain', [mon(6)]);
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    render(app());
    fireEvent.click((await screen.findAllByTitle('Review & edit'))[0]);
    await settled(async () => { await teamRepository.updateTeam(id, () => ({ name: 'Rain', members: Array(6).fill(mon(445)) })); window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });
    await settled(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save to team' })); });
    expect(await saved()).toEqual([['Rain', Array(6).fill(445)]]);
    expect(alert).toHaveBeenCalledWith('This team already has six Pokémon.');
    expect(screen.getByRole('button', { name: 'Save to team' })).toBeTruthy();
  });

  it('editing a team another tab deletes stays an edit, and saving brings it back', async () => {
    const id = await teamRepository.createTeam('Rain', [mon(6), mon(445)]);
    render(app());
    fireEvent.click(await screen.findByRole('button', { name: 'Edit team' }));
    await settled(async () => { await teamRepository.deleteTeam(id); window.dispatchEvent(new StorageEvent('storage', { key: TEAMS_KEY })); });
    await settled(async () => { fireEvent.click(screen.getByText('Save changes')); });
    expect(await saved()).toEqual([['Rain', [6, 445]]]);
  });

  it('after saving, closes the add screen and selects the saved team, not a newer one', async () => {
    render(app());
    fireEvent.click((await screen.findAllByRole('button', { name: 'New team' }))[0]);
    fireEvent.change(screen.getByPlaceholderText('Team name'), { target: { value: 'Sun' } });
    await settled(async () => { saveInFloatingWindow('Scanned'); });
    fireEvent.click(screen.getByText('Scan'));
    const saveScan = await screen.findByText('save scan');
    await settled(async () => { fireEvent.click(saveScan); });
    expect(screen.queryByPlaceholderText('Team name')).toBeNull();
    expect(screen.getAllByText('Sun')).toHaveLength(2); // in the list and as the open team
    expect((await saved()).map(([name]) => name).sort()).toEqual(['Scanned', 'Sun']);
  });
});

describe('Teams page on a computer', () => {
  beforeEach(() => {
    localStorage.clear();
    viewport.mode = 'desktop';
  });
  const Where = () => <output>{useLocation().pathname}</output>;
  const open = async (path: string) => {
    render(<MemoryRouter initialEntries={[path]}><TeamsPage /><Where /></MemoryRouter>);
    await settled(() => {});
  };
  const where = () => screen.getByRole('status').textContent;
  const onlyId = async () => (await teamRepository.getAllTeams())[0].id;

  it.each([['', "Garchomp's Team"], [' Sun ', 'Sun']])('creates a pasted team named %j and opens it', async (typed, name) => {
    await open('/teams/new');
    fireEvent.change(screen.getByPlaceholderText('Team name'), { target: { value: typed } });
    fireEvent.change(screen.getByPlaceholderText(/paste a Pokémon Showdown team export/), { target: { value: 'Garchomp\nJolly Nature' } });
    await settled(() => { fireEvent.click(screen.getByText('Create team')); });
    expect(await saved()).toEqual([[name, [445]]]);
    expect(where()).toBe(`/teams/${await onlyId()}`);
  });

  it('creates a scanned team and opens it', async () => {
    await open('/teams/new');
    fireEvent.click(screen.getByText('Scan'));
    const saveScan = await screen.findByText('save scan');
    await settled(() => { fireEvent.click(saveScan); });
    expect(await saved()).toEqual([["Charizard's Team", [6]]]);
    expect(where()).toBe(`/teams/${await onlyId()}`);
  });

  it('makes a team of what the scan window read, says what it did not read and what it corrected', async () => {
    const alert = vi.fn();
    vi.stubGlobal('alert', alert);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await open('/teams');
    fireEvent.click(screen.getByText('Scan team'));
    const importScan = await screen.findByText('import scan');
    await settled(() => { fireEvent.click(importScan); });
    expect(alert.mock.calls).toEqual([['The following terms could not be recognized:\nPokémon: Missingno']]);
    expect(await saved()).toEqual([["Garchomp's Team", [445, 6]]]);
    expect(where()).toBe(`/teams/${await onlyId()}`);
    expect(screen.getByText(/Auto-corrected:/).textContent).toContain('Pokémon: Charizrd ➔ Charizard');
  });
});

it.each(['desktop', 'arena', 'arena-landscape'] as const)('exports a team as text and closes again (%s)', async (mode) => {
  localStorage.clear();
  viewport.mode = mode;
  const writeText = vi.fn(async () => {});
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
  await teamRepository.createTeam('Rain', [mon(445, 'Life Orb'), mon(6)]);
  render(app());
  fireEvent.click(await screen.findByRole('button', { name: /^Export/ }));
  expect(screen.getByText('Export Rain')).toBeTruthy();
  const text = 'Garchomp @ Life Orb\nHardy Nature\n\nCharizard\nHardy Nature';
  expect(document.querySelector('textarea')!.value).toBe(text);
  await settled(() => { fireEvent.click(screen.getByText('Copy to Clipboard')); });
  expect(writeText).toHaveBeenCalledWith(text);
  expect(screen.getByText('Copied!')).toBeTruthy();
  fireEvent.click(screen.getByText('Close'));
  expect(screen.queryByText('Export Rain')).toBeNull();
  vi.unstubAllGlobals();
});
