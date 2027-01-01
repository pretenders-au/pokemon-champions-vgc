// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { ArenaCalculator } from './ArenaCalculator';
import { ArenaCalculatorLandscape } from './ArenaCalculatorLandscape';
import { initialState, type CalcState } from '@/features/damage-calculator/hooks/useCalculatorState';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';

vi.mock('@/components/organisms/ShowdownImportModal', () => ({
  default: ({ isOpen, onClose, onImport }: { isOpen: boolean; onClose: () => void; onImport: (set: unknown) => void }) => isOpen ? (
    <div>showdown<button onClick={() => onImport('the set')}>import it</button><button onClick={onClose}>never mind</button></div>
  ) : null,
}));

const mv = (nameEn: string, typeId: number, damageClassId: number) => ({ id: typeId, nameEn, nameZh: null, typeId, damageClassId, power: 80 }) as MoveData;
const pokemonList = [
  { id: 445, nameEn: 'Garchomp', nameZh: null, type1: 'dragon', type2: 'ground' },
  { id: 681, nameEn: 'Aegislash (Shield)', nameZh: null, type1: 'steel', type2: 'ghost' },
] as PokemonBaseStats[];
const state: CalcState = {
  ...initialState,
  p1: { ...initialState.p1, selectedId: 445, baseSpe: 102, abilities: ['Rough Skin', 'Sand Veil'], activeAbility: 'Rough Skin', moves: [mv('Earthquake', 5, 2), null, null, null] },
  p2: { ...initialState.p2, selectedId: 681, baseSpe: 60, abilities: ['Stance Change'], activeAbility: 'Stance Change', item: 'Leftovers', moves: [mv('Shadow Ball', 8, 3), null, null, null] },
};

const dispatch = vi.fn();
const actions = { handleSelectPokemon: vi.fn(), handleSwapForm: vi.fn(), handleSelectPreset: vi.fn(), handleImportShowdown: vi.fn(), handleLoadConfig: vi.fn() };
const onApplySpread = vi.fn();
const onResetBuild = vi.fn();

/** The sheet that is open: closed ones stay in the page, out of sight. */
const openSheets = () => [...document.querySelectorAll<HTMLElement>('[aria-hidden="false"]')];
const sheet = () => { expect(openSheets().length).toBe(1); return within(openSheets()[0]); };

beforeEach(() => vi.clearAllMocks());

describe.each([
  {
    layout: 'portrait', Calculator: ArenaCalculator, autoFocus: true, speedColumns: false,
    advanced: (i: number) => screen.getAllByRole('button', { name: 'Advanced' })[i],
    moves: (i: number) => (i === 0 ? screen.getByLabelText('Edit moves') : screen.getAllByText('Shadow Ball')[0]),
  },
  {
    layout: 'landscape', Calculator: ArenaCalculatorLandscape, autoFocus: false, speedColumns: true,
    advanced: (i: number) => screen.getAllByRole('button', { name: /^Add item ·/ })[i],
    moves: (i: number) => (i === 0 ? screen.getByLabelText('Edit attacker moves') : screen.getAllByText('Shadow Ball')[0]),
  },
])('the sheets of the $layout calculator', ({ Calculator, autoFocus, speedColumns, advanced, moves }) => {
  const show = (over: Partial<CalcState> = {}) => render(
    <Calculator
      {...({ p1MaxHp: 1, p2MaxHp: 1 } as object)}
      state={{ ...state, ...over }} dispatch={dispatch} pokemonList={pokemonList} moveList={[]}
      p1Results={[null, null, null, null]} p2Results={[null, null, null, null]}
      actions={actions} onApplySpread={onApplySpread} onResetBuild={onResetBuild}
    />,
  );

  it.each(['p1', 'p2'] as const)('Advanced edits %s, and passes its Showdown import on to the same side', (side) => {
    show();
    expect(openSheets().length).toBe(0);
    fireEvent.click(advanced(side === 'p1' ? 0 : 1));
    fireEvent.click(sheet().getByText('Reset build'));
    expect(onResetBuild).toHaveBeenCalledWith(side);
    fireEvent.click(sheet().getByText('Max HB'));
    expect(onApplySpread).toHaveBeenCalledWith(side, expect.objectContaining({ label: 'Max HB' }));

    fireEvent.click(sheet().getByText('Import from Showdown'));
    expect(openSheets().length).toBe(0);
    fireEvent.click(screen.getByText('import it'));
    expect(actions.handleImportShowdown).toHaveBeenCalledWith(side, 'the set');
    expect(screen.queryByText('showdown')).toBeNull();
  });

  it('a Showdown import that is closed changes nothing', () => {
    show();
    fireEvent.click(advanced(0));
    fireEvent.click(sheet().getByText('Import from Showdown'));
    fireEvent.click(screen.getByText('never mind'));
    expect(screen.queryByText('showdown')).toBeNull();
    expect(actions.handleImportShowdown).not.toHaveBeenCalled();
  });

  it.each([['p1', 'Earthquake'], ['p2', 'Shadow Ball']] as const)('the move sheet of %s lists its own moves and stays open', (side, name) => {
    show();
    fireEvent.click(moves(side === 'p1' ? 0 : 1));
    expect(sheet().getByText('Moves')).toBeTruthy();
    expect(sheet().getByText(name)).toBeTruthy();
    fireEvent.click(sheet().getByText('Empty slot 3'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_ACTIVE_MOVE_SLOT', payload: { side, index: 2 } });
    expect(sheet().getByText(name)).toBeTruthy();
  });

  it('the species sheet picks for the side it was opened from, and closes', () => {
    show();
    fireEvent.click(screen.getByText('Aegislash (Shield)', { selector: 'button, [role=button] *' }));
    expect(document.activeElement === sheet().getByPlaceholderText('Search Pokémon')).toBe(autoFocus);
    fireEvent.click(sheet().getByText('Garchomp'));
    expect(actions.handleSelectPokemon).toHaveBeenCalledWith('p2', pokemonList[0]);
    expect(openSheets().length).toBe(0);
  });

  it('the item and ability sheets pick for the side they were opened from, and close', () => {
    show();
    fireEvent.click(screen.getAllByText('Leftovers')[0]);
    expect(document.activeElement === sheet().getByPlaceholderText('Search item')).toBe(autoFocus);
    fireEvent.click(sheet().getByText('Life Orb'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_ITEM', payload: { side: 'p2', item: 'Life Orb' } });
    expect(openSheets().length).toBe(0);

    fireEvent.click(screen.getByText('Rough Skin'));
    fireEvent.click(sheet().getByText('Sand Veil'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_ACTIVE_ABILITY', payload: { side: 'p1', ability: 'Sand Veil' } });
    expect(openSheets().length).toBe(0);
  });

  it('the Speed view compares whoever attacks with the other side, and edits each', () => {
    show({ dir: 'p2', isTrickRoom: true });
    fireEvent.click(screen.getByRole('button', { name: 'Speed' }));
    const you = screen.getByText('You — Aegislash (Shield)');
    expect(screen.getByText('Opp — Garchomp · Base Spe 102').parentElement!.textContent).toMatch(/Trick Room$/);
    expect(screen.getByText('80 = floor((60 + 20 + 0) × 1.0)')).toBeTruthy();
    expect(you.parentElement!.parentElement!.parentElement!.style.display).toBe(speedColumns ? 'grid' : 'flex');

    const turn = (wheel: HTMLElement, index: number) => {
      vi.useFakeTimers();
      wheel.scrollTop = index * 28;
      fireEvent.scroll(wheel);
      act(() => { vi.advanceTimersByTime(150); });
      vi.useRealTimers();
    };
    turn(screen.getByLabelText('Spe SP'), 4);
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_SP', payload: { side: 'p2', key: 'spSpe', val: 4 } });
    turn(screen.getAllByLabelText('Spe rank')[0], 7);
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_STAT_STAGE', payload: { side: 'p2', stat: 'spe', val: 1 } });
    turn(screen.getAllByLabelText('Spe rank')[1], 4);
    expect(dispatch).toHaveBeenLastCalledWith({ type: 'SET_STAT_STAGE', payload: { side: 'p1', stat: 'spe', val: -2 } });
  });
});
