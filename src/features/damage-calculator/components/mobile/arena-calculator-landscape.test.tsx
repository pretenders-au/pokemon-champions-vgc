// @vitest-environment jsdom
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ArenaCalculatorLandscape } from './ArenaCalculatorLandscape';
import type { CalcState, SideState } from '@/features/damage-calculator/hooks/useCalculatorState';
import type { DamageResult } from '@/components/organisms/ResultsPanel';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import { koVerdictFromText } from '@/design-system/arena';

vi.mock('@/components/organisms/ShowdownImportModal', () => ({ default: () => null }));

// Same fixture pattern as useDamageScenarios.test.ts — if SideState has extra
// fields, copy defaults from useCalculatorState.ts's initial side object.
const side = (over: Partial<SideState>): SideState => ({
  selectedId: null, type1: null, type2: null, isTypeOverridden: false,
  baseHp: 0, baseAtk: 0, baseDef: 0, baseSpa: 0, baseSpd: 0, baseSpe: 0,
  spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
  nature: 'Serious', boostedStat: null, hinderedStat: null,
  stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  moves: [null, null, null, null], activeMoveIndex: 0,
  movesForceCrit: [false, false, false, false], movesHits: [1, 1, 1, 1],
  abilities: [], activeAbility: null, item: null, hpPercent: 100,
  isReflect: false, isLightScreen: false, isAuroraVeil: false,
  isHelpingHand: false, isFriendGuard: false, isTailwind: false,
  faintedCount: 0, loadedFromScan: false,
  ...over,
} as SideState);

const mv = (nameEn: string, typeId = 18) => ({ nameEn, nameZh: null, typeId } as unknown as MoveData);

const state: CalcState = {
  dir: 'p1', weather: 'None', terrain: 'None', isSpreadTarget: false,
  isFairyAura: false, isDarkAura: false, isAuraBreak: false, isGravity: false,
  p1: side({
    selectedId: 987, type1: 'ghost', type2: 'fairy',
    baseHp: 55, baseAtk: 55, baseDef: 55, baseSpa: 135, baseSpd: 135, baseSpe: 135,
    spSpa: 32, spSpe: 32, boostedStat: 'spe', hinderedStat: 'atk', nature: 'Timid',
    moves: [mv('Moonblast'), mv('Shadow Ball', 8), null, null],
    abilities: ['Protosynthesis'], activeAbility: 'Protosynthesis',
  }),
  p2: side({
    selectedId: 887, type1: 'dragon', type2: 'ghost',
    baseHp: 88, baseAtk: 120, baseDef: 75, baseSpa: 100, baseSpd: 75, baseSpe: 142,
    abilities: ['Infiltrator'], activeAbility: 'Infiltrator',
  }),
} as CalcState;

const pokemonList = [
  { id: 987, nameEn: 'Flutter Mane', nameZh: null, type1: 'ghost', type2: 'fairy' },
  { id: 887, nameEn: 'Dragapult', nameZh: null, type1: 'dragon', type2: 'ghost' },
] as unknown as PokemonBaseStats[];

const res = (moveName: string, minPercent: number, maxPercent: number): DamageResult => ({
  minDamage: 100, maxDamage: 120, minPercent, maxPercent, moveName, moveNameZh: null,
  moveType: 18, originalType: 18, isStab: false, koChanceText: 'guaranteed 2HKO',
} as DamageResult);

const p1Results = [res('Moonblast', 78, 92.1), res('Shadow Ball', 64.2, 75.6), null, null];

// Same fixture as useDamageScenarios.test.ts's baseState — its crit scenario
// deterministically produces a 'guaranteed OHKO' koChanceText (see that file's
// 'surfaces a koChanceText string on the crit scenario...' test).
const koState: CalcState = {
  dir: 'p1', weather: 'None', terrain: 'None', isSpreadTarget: false,
  isFairyAura: false, isDarkAura: false, isAuraBreak: false, isGravity: false,
  p1: side({
    selectedId: 987, type1: 'ghost', type2: 'fairy',
    baseHp: 55, baseAtk: 55, baseDef: 55, baseSpa: 135, baseSpd: 135, baseSpe: 135,
    spSpa: 32, boostedStat: 'spa', hinderedStat: 'atk', nature: 'Modest',
    moves: [mv('Moonblast'), null, null, null],
    abilities: ['Protosynthesis'], activeAbility: 'Protosynthesis',
  }),
  p2: side({
    selectedId: 887, type1: 'dragon', type2: 'ghost',
    baseHp: 88, baseAtk: 120, baseDef: 75, baseSpa: 100, baseSpd: 75, baseSpe: 142,
  }),
} as CalcState;

function setup(over: Partial<CalcState> = {}) {
  const dispatch = vi.fn();
  render(
    <ArenaCalculatorLandscape
      state={{ ...state, ...over }}
      dispatch={dispatch}
      pokemonList={pokemonList}
      moveList={[]}
      p1Results={p1Results}
      p2Results={[null, null, null, null]}
      actions={{ handleSelectPokemon: vi.fn(), handleSelectPreset: vi.fn(), handleImportShowdown: vi.fn(), handleLoadConfig: vi.fn() } as any}
      onApplySpread={vi.fn()}
      onResetBuild={vi.fn()}
      onOpenScan={vi.fn()}
    />,
  );
  return dispatch;
}

describe('ArenaCalculatorLandscape', () => {
  it('renders both side panels and per-move damage ranges', () => {
    setup();
    expect(screen.getByText('You')).toBeTruthy();
    expect(screen.getByText('Opp')).toBeTruthy();
    // name also appears in the center readout's "X vs Y" line, so allow multiple
    expect(screen.getAllByText('Flutter Mane').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Dragapult').length).toBeGreaterThanOrEqual(1);
    // move rows carry their own % ranges; the active move's range also shows in the readout
    expect(screen.getAllByText('78–92.1%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('64.2–75.6%').length).toBeGreaterThanOrEqual(1);
  });

  it('tapping a move row activates that slot', () => {
    const dispatch = setup();
    // the always-mounted (but closed) move-picker sheet also renders the move name;
    // the attacker panel's move row is first in DOM order
    fireEvent.click(screen.getAllByText('Shadow Ball')[0]);
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_ACTIVE_MOVE_SLOT', payload: { side: 'p1', index: 1 } });
  });

  it('asks how many targets are left while any move shown is a spread move, active or not', () => {
    setup(); // Moonblast and Shadow Ball never hit both
    expect(screen.queryByText('2 targets')).toBeNull();
    cleanup();

    const dispatch = setup({ p1: { ...state.p1, moves: [mv('Moonblast'), mv('Dazzling Gleam'), null, null] } });
    fireEvent.click(screen.getByText('2 targets'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SPREAD_TARGET', payload: true });
    cleanup();

    setup({ p2: { ...state.p2, moves: [mv('Earthquake', 5), null, null, null] } });
    expect(screen.getByText('2 targets')).toBeTruthy();
    cleanup();

    setup({ p1: { ...state.p1, moves: [mv('Dragon Darts', 16), null, null, null] } }); // a dart for each opponent
    expect(screen.getByText('2 targets')).toBeTruthy();
  });

  it('asks it for Expanding Force once Psychic Terrain is up', () => {
    const p1 = { ...state.p1, moves: [mv('Expanding Force', 14), null, null, null] };
    setup({ p1 });
    expect(screen.queryByText('2 targets')).toBeNull();
    cleanup();

    setup({ p1, terrain: 'Psychic' });
    expect(screen.getByText('2 targets')).toBeTruthy();
  });

  it('the line under the number names what is up on each side, as it stays up when the user leaves and comes back', () => {
    const forced = [true, false, false, false];
    setup({
      p1: { ...state.p1, hpPercent: 40, stages: { ...state.p1.stages, spa: 2, spe: -1 }, isTailwind: true, movesForceCrit: forced },
      p2: { ...state.p2, form: 'Blade', isReflect: true, faintedCount: 1, movesForceCrit: forced },
    });
    expect(screen.getByText(/vs/).textContent).toBe(
      '100–120 dmg · Flutter Mane · HP 40% · SpA +2 · Spe -1 · Tailwind · Always crit vs Dragapult · Reflect · 1 fainted · Blade',
    );
    fireEvent.click(screen.getByText('Speed'));
    expect(screen.getByText('You — Flutter Mane').parentElement!.textContent).toMatch(/Tailwind$/);
    expect(screen.getByText(/^Opp — Dragapult/).parentElement!.textContent).not.toMatch(/Tailwind/);
  });

  it('shows an HP typed in points in whole percent', () => {
    setup({ p2: { ...state.p2, hpPercent: (88 / 175) * 100 } });
    expect((screen.getByLabelText('Defender HP percent') as HTMLInputElement).value).toBe('50');
    expect(screen.getByText('50%')).toBeTruthy();
  });

  it('renders scenario rows in damage mode', () => {
    setup();
    expect(screen.getByText('Crit')).toBeTruthy();
    expect(screen.getByText('Opp. max bulk')).toBeTruthy();
    expect(screen.getByText('Opp. no SP')).toBeTruthy();
  });

  it('speed mode shows the comparison with outcomes', () => {
    setup();
    fireEvent.click(screen.getByText('Speed'));
    // Flutter Mane 205 vs Dragapult tiers: Max+ 213 outsped, Max 194 faster.
    // 205 shows in both the attacker stat card and the speed view's Actual button.
    expect(screen.getAllByText('205').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Outsped').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Faster').length).toBeGreaterThanOrEqual(1);
  });

  it('speed rank wheel dispatches SET_STAT_STAGE', () => {
    const dispatch = setup();
    fireEvent.click(screen.getByText('Speed'));
    // ArenaSpeedCompareView renders a "Spe rank" wheel per side; the "you" (attacker) column is first.
    const wheel = screen.getAllByLabelText('Spe rank')[0];
    vi.useFakeTimers();
    wheel.scrollTop = 7 * 28; // RANK_OPTIONS index 7 = stage +1
    fireEvent.scroll(wheel);
    act(() => { vi.advanceTimersByTime(150); });
    vi.useRealTimers();
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_STAT_STAGE', payload: { side: 'p1', stat: 'spe', val: 1 } });
  });

  it('swap direction reverses the matchup line and speed-view labels', () => {
    const dispatch = setup();
    // before swap: attacker Flutter Mane vs defender Dragapult
    const matchupBefore = screen.getByText(/vs/).textContent ?? '';
    expect(matchupBefore.indexOf('Flutter Mane')).toBeLessThan(matchupBefore.indexOf('Dragapult'));

    fireEvent.click(screen.getByLabelText('Swap direction'));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_DIRECTION', payload: 'p2' });
    cleanup();
    setup({ dir: 'p2' });

    const matchupAfter = screen.getByText(/vs/).textContent ?? '';
    expect(matchupAfter.indexOf('Dragapult')).toBeLessThan(matchupAfter.indexOf('Flutter Mane'));

    fireEvent.click(screen.getByText('Speed'));
    // after swap the attacker ("You") column of the speed view is now Dragapult
    expect(screen.getByText('You — Dragapult')).toBeTruthy();
  });

  it('renders an empty state without crashing when nothing is selected', () => {
    const emptySide = side({});
    const emptyState: CalcState = {
      dir: 'p1', weather: 'None', terrain: 'None', isSpreadTarget: false,
      isFairyAura: false, isDarkAura: false, isAuraBreak: false, isGravity: false,
      p1: emptySide, p2: emptySide,
    } as CalcState;
    const dispatch = vi.fn();
    render(
      <ArenaCalculatorLandscape
        state={emptyState}
        dispatch={dispatch}
        pokemonList={[]}
        moveList={[]}
        p1Results={[null, null, null, null]}
        p2Results={[null, null, null, null]}
        actions={{ handleSelectPokemon: vi.fn(), handleSelectPreset: vi.fn(), handleImportShowdown: vi.fn(), handleLoadConfig: vi.fn() } as any}
        onApplySpread={vi.fn()}
        onResetBuild={vi.fn()}
        onOpenScan={vi.fn()}
      />,
    );
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Pick a move')).toBeTruthy();
  });

  it('each side panel surfaces its ability as a tappable pill', () => {
    // 7a dense-sheet layout has no collapse rails; ability shows as a pill per side.
    setup();
    expect(screen.getAllByText('Protosynthesis').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Infiltrator').length).toBeGreaterThanOrEqual(1);
  });

  it('a scenario with a real KO chance shows a matching verdict badge', () => {
    render(
      <ArenaCalculatorLandscape
        state={koState}
        dispatch={vi.fn()}
        pokemonList={pokemonList}
        moveList={[]}
        p1Results={[null, null, null, null]}
        p2Results={[null, null, null, null]}
        actions={{ handleSelectPokemon: vi.fn(), handleSelectPreset: vi.fn(), handleImportShowdown: vi.fn(), handleLoadConfig: vi.fn() } as any}
        onApplySpread={vi.fn()}
        onResetBuild={vi.fn()}
        onOpenScan={vi.fn()}
      />,
    );
    // koState's crit scenario deterministically yields 'guaranteed OHKO' (see fixture comment above).
    // The uninvested/no-SP scenarios also OHKO this frail defender, so the badge text can appear more than once.
    expect(screen.getAllByText(koVerdictFromText('guaranteed OHKO').verdict).length).toBeGreaterThanOrEqual(1);
  });

  it('shows the six stats of each side, with its SP, nature and ranks', () => {
    setup({ p2: { ...state.p2, spHp: 32, nature: 'Bold', stages: { ...state.p2.stages, def: 1 } } });
    const stats = screen.getAllByText('H').map((h) => h.parentElement!.parentElement!.textContent);
    expect(stats).toEqual(['H130C187A67D155B75S205', 'H195C120A126D95B156S162']);
    cleanup();
    setup({ p1: side({}) });
    expect(screen.getAllByText('H').length).toBe(1); // nothing picked: no stats
  });

  it.each([
    { damageClassId: 2, off: 'atk', offSp: 'spAtk', def: 'def', defSp: 'spDef' },
    { damageClassId: 3, off: 'spa', offSp: 'spSpa', def: 'spd', defSp: 'spSpd' },
  ])('the wheels turn the stats the move of Pokémon 1 uses ($off against $def)', ({ damageClassId, off, offSp, def, defSp }) => {
    const ranks = { atk: 1, def: 2, spa: 3, spd: 4, spe: 5 };
    const dispatch = setup({
      p1: side({ moves: [{ ...mv('Moonblast'), damageClassId }, null, null, null], spAtk: 11, spSpa: 12, stages: ranks, nature: 'Lonely (+ATK, -DEF)' }),
      p2: side({ spHp: 13, spDef: 14, spSpd: 15, stages: ranks, nature: 'Calm (+SPD, -ATK)' }),
    });
    const wheels = screen.getAllByRole('slider').filter((w) => w.className === 'arena-wheel-scroll');
    const physical = off === 'atk';
    expect(wheels.map((w) => `${w.getAttribute('aria-label')} ${w.getAttribute('aria-valuetext')}`)).toEqual([
      physical ? 'Nature 1.1×' : 'Nature 1.0×', physical ? 'Atk SP 11' : 'SpA SP 12', physical ? 'Rank +1' : 'Rank +3',
      physical ? 'Nature 1.0×' : 'Nature 1.1×', 'HP SP 13', physical ? 'Def SP 14' : 'SpD SP 15', physical ? 'Rank +2' : 'Rank +4',
    ]);

    vi.useFakeTimers();
    const turned = wheels.map((wheel) => {
      dispatch.mockClear();
      wheel.scrollTop = 0;
      fireEvent.scroll(wheel);
      act(() => { vi.advanceTimersByTime(150); });
      return dispatch.mock.calls;
    });
    vi.useRealTimers();
    expect(turned).toEqual([
      [[{ type: 'SET_NATURE', payload: { side: 'p1', nature: physical ? 'Modest (+SPA, -ATK)' : 'Adamant (+ATK, -SPA)' } }]],
      [[{ type: 'SET_SP', payload: { side: 'p1', key: offSp, val: 0 } }]],
      [[{ type: 'SET_STAT_STAGE', payload: { side: 'p1', stat: off, val: -6 } }]],
      [[{ type: 'SET_NATURE', payload: { side: 'p2', nature: physical ? 'Gentle (+SPD, -DEF)' : 'Naughty (+ATK, -SPD)' } }]],
      [[{ type: 'SET_SP', payload: { side: 'p2', key: 'spHp', val: 0 } }]],
      [[{ type: 'SET_SP', payload: { side: 'p2', key: defSp, val: 0 } }]],
      [[{ type: 'SET_STAT_STAGE', payload: { side: 'p2', stat: def, val: -6 } }]],
    ]);
  });

  it('typing a defender HP percent dispatches SET_HP_PERCENT', () => {
    const dispatch = setup();
    fireEvent.change(screen.getByLabelText('Defender HP percent'), { target: { value: '40' } });
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: 40 } });
  });

  it('panels show computed stats; side effects live in Advanced; speed view has mode buttons', () => {
    setup();
    // stat block: the 'S' (Spe) label appears in the mono stat blocks
    expect(screen.getAllByText('S').length).toBeGreaterThanOrEqual(1);
    // side-effect toggles relocated to the (always-mounted) Advanced sheet — label "Helping hand"
    expect(screen.getAllByText('Helping hand').length).toBeGreaterThanOrEqual(1);
    // switching to speed exposes ArenaSpeedCompareView's mode buttons
    fireEvent.click(screen.getByText('Speed'));
    expect(screen.getByText('Scarf')).toBeTruthy();
  });
});
