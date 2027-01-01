import React, { useState } from 'react';
import type { CalcState, CalcAction } from '@/features/damage-calculator/hooks/useCalculatorState';
import type { DamageResult } from '@/components/organisms/ResultsPanel';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import type { Spread } from '@/features/damage-calculator/utils/common-spreads';
import { useCalculatorActions } from '@/features/damage-calculator/hooks/useCalculatorActions';
import { buildSpeedCompare, speedFormula } from '@/features/damage-calculator/utils/speed';
import ShowdownImportModal from '@/components/organisms/ShowdownImportModal';
import { ArenaMovePickerSheet } from './ArenaMovePickerSheet';
import { ArenaAdvancedSheet } from './ArenaAdvancedSheet';
import { ArenaPickerSheet, CorePickerField } from './ArenaPickerSheet';
import { ArenaSpeedCompareView } from './ArenaSpeedCompareView';

type Side = 'p1' | 'p2';
export type CalculatorView = 'damage' | 'speed';

/** What the portrait and the landscape calculator are given. */
export interface ArenaCalculatorProps {
  state: CalcState;
  dispatch: React.Dispatch<CalcAction>;
  pokemonList: PokemonBaseStats[];
  moveList: MoveData[];
  p1Results: (DamageResult | null)[];
  p2Results: (DamageResult | null)[];
  actions: ReturnType<typeof useCalculatorActions>;
  onApplySpread: (side: Side, spread: Spread) => void;
  onResetBuild: (side: Side) => void;
  /** Omitted in the overlay, where the chrome bar's "Scan active + HP" covers it. */
  onOpenScan?: () => void;
  /** Optional slot rendered under the Defender card's header (battle-roster chips). */
  defenderExtra?: React.ReactNode;
  /** Optional slot rendered under the Attacker card's header (my-team chips). */
  attackerExtra?: React.ReactNode;
}

/** The sheets of both layouts, to render once, and what opens each. */
export function useCalculatorSheets(
  { state, dispatch, pokemonList, moveList, p1Results, p2Results, actions, onApplySpread, onResetBuild }: ArenaCalculatorProps,
  { autoFocus }: { autoFocus: boolean },
) {
  const [picker, setPicker] = useState<{ side: Side; field: CorePickerField } | null>(null);
  const [movePickerSide, setMovePickerSide] = useState<Side | null>(null);
  const [advancedSide, setAdvancedSide] = useState<Side | null>(null);
  const [showdownSide, setShowdownSide] = useState<Side | null>(null);

  const sheets = (
    <>
      <ArenaAdvancedSheet
        open={!!advancedSide}
        side={advancedSide ?? 'p1'}
        onClose={() => setAdvancedSide(null)}
        state={state}
        dispatch={dispatch}
        onApplySpread={onApplySpread}
        onResetBuild={onResetBuild}
        onImportShowdown={() => { setAdvancedSide(null); setShowdownSide(advancedSide); }}
      />
      <ArenaMovePickerSheet
        open={!!movePickerSide}
        side={movePickerSide ?? 'p1'}
        onClose={() => setMovePickerSide(null)}
        state={state}
        dispatch={dispatch}
        moveList={moveList}
        results={movePickerSide === 'p2' ? p2Results : p1Results}
      />
      <ArenaPickerSheet
        picker={picker}
        onClose={() => setPicker(null)}
        state={state}
        dispatch={dispatch}
        pokemonList={pokemonList}
        actions={actions}
        autoFocus={autoFocus}
      />
      <ShowdownImportModal
        isOpen={!!showdownSide}
        onClose={() => setShowdownSide(null)}
        onImport={(set) => { if (showdownSide) actions.handleImportShowdown(showdownSide, set); setShowdownSide(null); }}
      />
    </>
  );
  return {
    sheets,
    openPicker: (side: Side, field: CorePickerField) => setPicker({ side, field }),
    openMoves: setMovePickerSide,
    openAdvanced: setAdvancedSide,
  };
}

/** The Damage / Speed switch. */
export function ViewSwitch({ view, onChange, compact = false }: {
  view: CalculatorView; onChange: (view: CalculatorView) => void; compact?: boolean;
}) {
  const gap = compact ? 2 : 3;
  return (
    <div style={{ flex: 1, display: 'flex', gap, padding: gap, background: 'var(--surface-inset)', borderRadius: 'var(--r-pill)', border: '1px solid var(--line-1)' }}>
      {(['damage', 'speed'] as const).map((v) => {
        const on = view === v;
        return (
          <button key={v} onClick={() => onChange(v)} style={{
            flex: 1, padding: compact ? '4px 0' : '7px 0', borderRadius: 'var(--r-pill)', cursor: 'pointer',
            background: on ? 'var(--accent-soft)' : 'transparent',
            border: `1px solid ${on ? 'var(--accent-soft-line)' : 'transparent'}`,
            fontFamily: 'var(--font-ui)', fontSize: compact ? 11.5 : 13, fontWeight: 700, color: on ? 'var(--accent)' : 'var(--ink-3)',
          }}>{v === 'damage' ? 'Damage' : 'Speed'}</button>
        );
      })}
    </div>
  );
}

/** The speed of whoever attacks against the other side. */
export function CalculatorSpeedView({ state, dispatch, nameOf, layout }: {
  state: CalcState;
  dispatch: React.Dispatch<CalcAction>;
  nameOf: (id: number | null) => string;
  layout: 'columns' | 'stacked';
}) {
  const youSide = state.dir;
  const oppSide = youSide === 'p1' ? 'p2' : 'p1';
  const you = state[youSide];
  const opp = state[oppSide];
  const youStage = you.stages.spe || 0;
  const oppStage = opp.stages.spe || 0;
  return (
    <ArenaSpeedCompareView
      compare={buildSpeedCompare({ ...you, speStage: youStage }, { ...opp, speStage: oppStage })}
      layout={layout}
      youName={nameOf(you.selectedId)}
      oppName={nameOf(opp.selectedId)}
      oppBaseSpe={opp.baseSpe}
      youStage={youStage}
      oppStage={oppStage}
      onYouStage={(val) => dispatch({ type: 'SET_STAT_STAGE', payload: { side: youSide, stat: 'spe', val } })}
      onOppStage={(val) => dispatch({ type: 'SET_STAT_STAGE', payload: { side: oppSide, stat: 'spe', val } })}
      youSpeSp={you.spSpe}
      onYouSpeSp={(val) => dispatch({ type: 'SET_SP', payload: { side: youSide, key: 'spSpe', val } })}
      formula={speedFormula(you)}
      trickRoom={state.isTrickRoom}
      youTailwind={you.isTailwind}
      oppTailwind={opp.isTailwind}
    />
  );
}
