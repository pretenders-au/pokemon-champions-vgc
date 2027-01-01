// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { CalcAction, CalcState } from '@/features/damage-calculator/hooks/useCalculatorState';
import type { useCalculatorActions } from '@/features/damage-calculator/hooks/useCalculatorActions';
import type { ScanHost } from '@/features/scan/ScanTeamModal';
import { saveBattleRoster } from '@/features/scan/battleRoster';
import { loadSavedBuild, SAVED_BUILDS_KEY, type SavedBuild } from '@/features/damage-calculator/utils/build-store';

// The page's own state, roster and saved builds are real; the layout and the scan modal only hand
// the test what the page gave them.
const viewport = vi.hoisted(() => ({ mode: 'arena' as 'arena' | 'desktop' }));
const page = vi.hoisted(() => ({}) as {
  state: CalcState; dispatch: (a: CalcAction) => void; actions: ReturnType<typeof useCalculatorActions>;
  onResetBuild: (side: 'p1' | 'p2') => void; scan: Extract<ScanHost, { kind: 'calc' }>;
});
vi.mock('@/features/damage-calculator/components/mobile/ArenaCalculator', () => ({
  ArenaCalculator: ({ state, dispatch, actions, onResetBuild }: typeof page) => { Object.assign(page, { state, dispatch, actions, onResetBuild }); return null; },
}));
vi.mock('@/components/templates/DamageCalculatorTemplate', () => ({
  default: ({ defenderPanel }: { defenderPanel: React.ReactNode }) => <>{defenderPanel}</>,
}));
vi.mock('@/features/damage-calculator/components/SidePanel', () => ({ default: () => null }));
vi.mock('@/features/damage-calculator/components/ResultSummary', () => ({ ResultSummary: () => null }));
vi.mock('@/features/scan/ScanTeamModal', () => ({ default: ({ host }: { host: typeof page.scan }) => { page.scan = host; return null; } }));
vi.mock('@/db', () => ({ getDb: async () => ({}) }));
vi.mock('@/hooks/useViewportMode', () => ({ useViewportMode: () => viewport.mode }));
vi.mock('@/features/formats/FormatContext', () => ({ useFormat: () => ({ format: 'reg-h' }) }));
vi.mock('@/features/pokemon/hooks/useDex', () => {
  const list = [[445, 'Garchomp'], [279, 'Pelipper'], [10058, 'Mega Garchomp'], [448, 'Lucario'], [10059, 'Mega Lucario']].map(([id, nameEn]) => ({ id, nameEn, baseHp: 100, baseAttack: 100, baseDefense: 100, baseSpAtk: 100, baseSpDef: 100, baseSpeed: 100 }));
  return { usePokemonList: () => list, useMoveList: () => [] };
});
vi.mock('@/features/pokemon/utils/type-effectiveness', async (importOriginal) => ({ ...(await importOriginal<object>()), fetchTypeEfficacy: async () => ({}) }));
vi.mock('@/db/repositories/pokemon.repo', () => ({ pokemonRepository: { getPokemonAbilities: async () => ['Drizzle', 'Rain Dish'] } }));

import DamageCalculatorPage, { type OverlayDefender } from './index';

const open = async (overlayDefender?: OverlayDefender, onDefenderChange?: (id: number | null) => void) => {
  // ScanTeamModal mounts only once opened, so open it via the desktop button then switch to arena
  // to capture both the modal host callbacks and ArenaCalculator's props.
  viewport.mode = 'desktop';
  const ui = () => <MemoryRouter><DamageCalculatorPage overlayDefender={overlayDefender} onDefenderChange={onDefenderChange} /></MemoryRouter>;
  const view = render(ui());
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Scan opponent' })); });
  viewport.mode = 'arena';
  view.rerender(ui());
  await act(async () => {});
  return view;
};
const send = (...actions: CalcAction[]) => act(async () => { actions.forEach((a) => page.dispatch(a)); });
const midBattle: CalcAction[] = [
  { type: 'SET_WEATHER', payload: 'Rain' },
  { type: 'SET_HP_PERCENT', payload: { side: 'p1', val: 40 } },
  { type: 'SET_DIRECTION', payload: 'p2' },
];
const written = async (key: string) => act(async () => { window.dispatchEvent(new StorageEvent('storage', { key })); });

describe('the calculator page', () => {
  beforeEach(() => { localStorage.clear(); page.scan = undefined as never; });

  it('does not mount the scan modal until Scan opponent is clicked', async () => {
    viewport.mode = 'desktop';
    render(<MemoryRouter><DamageCalculatorPage /></MemoryRouter>);
    await act(async () => {});
    expect(page.scan).toBeUndefined();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Scan opponent' })); });
    await waitFor(() => expect(page.scan).toBeDefined());
  });

  it('has the same matchup after the user leaves it and comes back', async () => {
    const { unmount } = await open();
    await act(async () => { page.scan.onLoadAttacker(445); });
    await send(...midBattle);
    const before = page.state;
    unmount();
    await open();
    expect(page.state).toEqual(before);
    expect(page.state).toMatchObject({ weather: 'Rain', dir: 'p2', p1: { selectedId: 445, hpPercent: 40 } });
  });

  it('starts over when a roster was confirmed on another page, even the same one', async () => {
    for (const _game of [1, 2]) {
      const { unmount } = await open();
      await act(async () => { page.scan.onLoadAttacker(445); });
      await send(...midBattle);
      unmount();
      saveBattleRoster([279]);
      const back = await open();
      expect(page.state).toMatchObject({ weather: 'None', p1: { selectedId: 445, hpPercent: 100 } });
      back.unmount();
    }
  });

  it('starts over when one is confirmed while it is open, here or in the floating window', async () => {
    await open();
    await send(...midBattle);
    await act(async () => { page.scan.onConfirmRoster([279]); });
    expect(page.state.weather).toBe('None');

    await send(...midBattle);
    saveBattleRoster([279, 445]);
    await written('scan.battleId');
    expect(page.state.weather).toBe('None');
    expect(page.scan.battleRoster).toEqual([279, 445]);
  });

  it('a strip pick made right after confirming is loaded into the new battle', async () => {
    const { unmount } = await open();
    await send(...midBattle);
    unmount();
    saveBattleRoster([279]);
    await open({ id: 279, hpPercent: null, seq: 1 });
    await waitFor(() => expect(page.state).toMatchObject({ weather: 'None', p2: { selectedId: 279, activeAbility: 'Drizzle' } }));
  });

  it('a strip pick shows my damage to it, whichever way round the calculator was left', async () => {
    const { unmount } = await open();
    await send({ type: 'SET_DIRECTION', payload: 'p2' });
    unmount();
    await open({ id: 279, hpPercent: null, seq: 1 });
    expect(page.state).toMatchObject({ dir: 'p1', p2: { selectedId: 279 } });
  });
});

describe('the floating window', () => {
  it('hears which opponent is loaded, for its strip', async () => {
    const onDefenderChange = vi.fn();
    await open({ id: 279, hpPercent: null, seq: 1 }, onDefenderChange);
    await waitFor(() => expect(onDefenderChange).toHaveBeenLastCalledWith(279));
    await act(async () => { page.scan.onLoadDefender(445); });
    expect(onDefenderChange).toHaveBeenLastCalledWith(445);
  });
});

describe('the saved build of an opponent, edited here and in the floating window', () => {
  const stored = (species = 'Pelipper'): SavedBuild | undefined => JSON.parse(localStorage.getItem(SAVED_BUILDS_KEY) ?? '{}')[species];
  /** What the floating window does: it has its own copy of the store module, so this writes the storage itself. */
  const elsewhere = (build: Partial<SavedBuild> | null, species = 'Pelipper') =>
    localStorage.setItem(SAVED_BUILDS_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(SAVED_BUILDS_KEY) ?? '{}'), [species]: build && { ...stored(species), ...build } }));
  const setItem = (item: string | null): CalcAction => ({ type: 'SET_ITEM', payload: { side: 'p2', item } });
  const setHpSp = (val: number): CalcAction => ({ type: 'SET_SP', payload: { side: 'p2', key: 'spHp', val } });

  beforeEach(() => localStorage.clear());
  const openWithPelipper = async () => {
    const view = await open();
    await act(async () => { page.scan.onLoadDefender(279); });
    await send(setItem('Damp Rock'), setHpSp(32));
    expect(stored()).toMatchObject({ item: 'Damp Rock', sp: { hp: 32 } });
    return view;
  };

  it('coming back takes over what the floating window saved, and the next edit adds to that', async () => {
    const { unmount } = await openWithPelipper();
    await send({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: 55 } });
    unmount();
    elsewhere({ item: 'Focus Sash' });
    await open();
    expect(page.state.p2).toMatchObject({ selectedId: 279, item: 'Focus Sash', spHp: 32, hpPercent: 55 });
    await send(setHpSp(4));
    expect(stored()).toMatchObject({ item: 'Focus Sash', sp: { hp: 4 } });
  });

  it('a page that stays open follows it too, without writing it back', async () => {
    await openWithPelipper();
    elsewhere({ item: 'Focus Sash' });
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await written(SAVED_BUILDS_KEY);
    expect(page.state.p2).toMatchObject({ item: 'Focus Sash', spHp: 32 });
    expect(write).not.toHaveBeenCalled(); // the other window may be further on by then
    write.mockRestore();
  });

  it('nor does it write one from just before over it', async () => {
    await openWithPelipper();
    elsewhere({ item: 'Focus Sash' });
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await act(async () => {
      page.dispatch(setItem('Leftovers'));
      window.dispatchEvent(new StorageEvent('storage', { key: SAVED_BUILDS_KEY }));
    });
    expect(page.state.p2.item).toBe('Focus Sash');
    expect(write).not.toHaveBeenCalled(); // it would jump back in the other window
    write.mockRestore();
  });

  it('so does my own side, when it was picked from a scanned roster', async () => {
    await open();
    await act(async () => { page.scan.onLoadAttacker(445); });
    elsewhere({ nature: 'Hardy', item: 'Focus Sash', sp: { hp: 32, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, 'Garchomp');
    await written(SAVED_BUILDS_KEY);
    expect(page.state.p1).toMatchObject({ selectedId: 445, item: 'Focus Sash', spHp: 32 });
  });

  it('a Pokémon picked by hand is left as it is', async () => {
    await open();
    await act(async () => { await page.actions.handleSelectPokemon('p2', { id: 279, nameEn: 'Pelipper' } as never); });
    await send(setItem('Damp Rock'));
    elsewhere({ nature: 'Hardy', item: 'Focus Sash', sp: { hp: 32, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } });
    await written(SAVED_BUILDS_KEY);
    expect(page.state.p2).toMatchObject({ selectedId: 279, item: 'Damp Rock', spHp: 0 });
  });

  it('a build reset there is reset here', async () => {
    const { unmount } = await openWithPelipper();
    unmount();
    elsewhere(null);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await open();
    expect(page.state.p2).toMatchObject({ selectedId: 279, item: null, spHp: 0 });
    expect(write).not.toHaveBeenCalledWith(SAVED_BUILDS_KEY, expect.anything()); // the other window may be further on by then
    write.mockRestore();
  });

  it('after that, edits here and builds saved there still count: nobody pressed Reset here', async () => {
    await openWithPelipper();
    elsewhere(null);
    await written(SAVED_BUILDS_KEY);
    await send(setHpSp(4));
    expect(stored()).toMatchObject({ item: null, sp: { hp: 4 } });
    elsewhere({ item: 'Focus Sash' });
    await written(SAVED_BUILDS_KEY);
    expect(page.state.p2).toMatchObject({ item: 'Focus Sash', spHp: 4 });
  });

  it('a reset here forgets it, and what is set after that is saved again', async () => {
    await openWithPelipper();
    await act(async () => { page.onResetBuild('p2'); });
    expect(page.state.p2).toMatchObject({ selectedId: 279, item: null, spHp: 0 });
    expect(stored()).toBeUndefined();
    await send(setHpSp(4));
    expect(stored()).toMatchObject({ item: null, sp: { hp: 4 } });
  });

  it('resetting mine leaves it alone when the opponent has the same Pokémon', async () => {
    await openWithPelipper();
    await act(async () => { await page.actions.handleSelectPokemon('p1', { id: 279, nameEn: 'Pelipper' } as never); });
    await act(async () => { page.onResetBuild('p1'); });
    expect(stored()).toMatchObject({ item: 'Damp Rock' });
  });

  it('an ability alone is saved too, so that what the other window saves next keeps it', async () => {
    await open();
    await act(async () => { page.scan.onLoadDefender(279); });
    expect(stored()).toBeUndefined();
    await send({ type: 'SET_ACTIVE_ABILITY', payload: { side: 'p2', ability: 'Rain Dish' } });
    expect(stored()).toMatchObject({ ability: 'Rain Dish', item: null });
  });

  it('setting everything back by hand forgets the saved build', async () => {
    await openWithPelipper();
    await send(setHpSp(0), setItem(null));
    expect(stored()).toBeUndefined();
  });

  it('Mega Evolving one nothing was set on leaves the saved build of its Mega alone', async () => {
    localStorage.setItem(SAVED_BUILDS_KEY, '{"Mega Garchomp":{"item":"Garchompite"}}');
    loadSavedBuild('Mega Garchomp'); // this window knows it
    await open();
    await act(async () => { page.scan.onLoadDefender(445); });
    await send({ type: 'SWAP_FORM', payload: { side: 'p2', pokemon: { id: 10058 } as never } });
    await send({ type: 'SET_ABILITIES', payload: { side: 'p2', abilities: ['Sand Force'] } });
    expect(page.state.p2).toMatchObject({ selectedId: 10058, activeAbility: 'Sand Force', loadedFromScan: true });
    expect(localStorage.getItem(SAVED_BUILDS_KEY)).toContain('Garchompite');
  });

  it('nor does Mega Evolving one with a build write over what the floating window saved for the Mega since', async () => {
    await open();
    await act(async () => { page.scan.onLoadDefender(445); });
    await send(setItem('Leftovers'));
    const theirs = { nature: 'Hardy', ability: 'Sand Force', item: 'Garchompite', sp: { hp: 32, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } };
    elsewhere(theirs, 'Mega Garchomp');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    await send({ type: 'SWAP_FORM', payload: { side: 'p2', pokemon: { id: 10058 } as never } });
    await send({ type: 'SET_ABILITIES', payload: { side: 'p2', abilities: ['Sand Force'] } });
    expect(page.state.p2).toMatchObject({ item: 'Garchompite', spHp: 32 });
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  const swapForm = (id: number, nameEn: string) => act(async () => { await page.actions.handleSwapForm('p2', { id, nameEn } as never); });

  it('follows the floating window on a Mega nothing was set on here', async () => {
    await open();
    await act(async () => { page.scan.onLoadDefender(448); });
    await swapForm(10059, 'Mega Lucario');
    elsewhere({ nature: 'Hardy', item: 'Lucarionite', sp: { hp: 32, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } }, 'Mega Lucario');
    await written(SAVED_BUILDS_KEY);
    expect(page.state.p2).toMatchObject({ selectedId: 10059, item: 'Lucarionite', spHp: 32 });
  });

  it('Mega Evolving, or going back, keeps the build, but not over what the floating window saved for that form since', async () => {
    await open();
    await act(async () => { page.scan.onLoadDefender(445); });
    await send(setItem('Leftovers'), setHpSp(4));
    await swapForm(10058, 'Mega Garchomp');
    expect(page.state.p2).toMatchObject({ selectedId: 10058, item: 'Leftovers', spHp: 4 });

    elsewhere({ item: 'Focus Sash' }, 'Garchomp');
    await swapForm(445, 'Garchomp');
    expect(page.state.p2).toMatchObject({ selectedId: 445, item: 'Focus Sash', spHp: 4, loadedFromScan: true });
    expect(stored('Garchomp')).toMatchObject({ item: 'Focus Sash' });
  });

  it('Mega Evolving keeps what is set here when the floating window has reset the build of that Mega', async () => {
    elsewhere({ item: 'Garchompite' }, 'Mega Garchomp');
    loadSavedBuild('Mega Garchomp'); // this window knows it
    elsewhere(null, 'Mega Garchomp');
    await open();
    await act(async () => { page.scan.onLoadDefender(445); });
    await send(setItem('Leftovers'), setHpSp(4));
    await swapForm(10058, 'Mega Garchomp');
    expect(page.state.p2).toMatchObject({ selectedId: 10058, item: 'Leftovers', spHp: 4 });
    expect(stored('Mega Garchomp')).toMatchObject({ item: 'Leftovers', sp: { hp: 4 } });
  });

  it.each(['p1', 'p2'] as const)('a Mega on %s has its own saved build at once, also when its ability is the one from before', async (side) => {
    loadSavedBuild('Mega Garchomp'); // none yet, and this window knows it
    await open();
    await act(async () => { (side === 'p1' ? page.scan.onLoadAttacker : page.scan.onLoadDefender)(445); });
    await send({ type: 'SET_ITEM', payload: { side, item: 'Leftovers' } });
    await act(async () => { await page.actions.handleSwapForm(side, { id: 10058, nameEn: 'Mega Garchomp' } as never); });
    expect(stored('Mega Garchomp')).toMatchObject({ item: 'Leftovers' });
    await send({ type: 'SET_ITEM', payload: { side, item: null } });
    expect(stored('Mega Garchomp')).toBeUndefined();
    expect(stored('Garchomp')).toMatchObject({ item: 'Leftovers' });
  });

  it('a strip pick made while the last opponent changed elsewhere gets its own build', async () => {
    const { unmount } = await openWithPelipper();
    unmount();
    elsewhere({ item: 'Focus Sash' });
    await open({ id: 445, hpPercent: null, seq: 1 });
    await waitFor(() => expect(page.state.p2).toMatchObject({ selectedId: 445, item: null, spHp: 0, loadedFromScan: true }));
  });
});
