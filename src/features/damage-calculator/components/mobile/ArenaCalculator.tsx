import React, { useState } from 'react';
import { ArenaHud } from './ArenaHud';
import { ArenaMonCard } from './ArenaMonCard';
import { ArenaFieldConditions } from './ArenaFieldConditions';
import { CorePickerField } from './ArenaPickerSheet';
import { CalculatorSpeedView, CalculatorView, useCalculatorSheets, ViewSwitch, type ArenaCalculatorProps } from './calculatorParts';

export function ArenaCalculator(props: ArenaCalculatorProps) {
  const { state, dispatch, pokemonList, p1Results, p2Results, onOpenScan, defenderExtra, attackerExtra } = props;
  const { dir } = state;
  const [view, setView] = useState<CalculatorView>('damage');
  const { sheets, openPicker, openMoves, openAdvanced } = useCalculatorSheets(props, { autoFocus: true });

  const nameOf = (id: number | null) => pokemonList.find((p) => p.id === id)?.nameEn ?? '—';

  const open = (side: 'p1' | 'p2') => (field: CorePickerField | 'move') => (field === 'move' ? openMoves(side) : openPicker(side, field));

  return (
    <>
      <ArenaHud
        state={state}
        dir={dir}
        onSwap={() => dispatch({ type: 'SET_DIRECTION', payload: dir === 'p1' ? 'p2' : 'p1' })}
        p1Results={p1Results}
        p2Results={p2Results}
        nameOf={nameOf}
      />

      <div style={{ padding: '11px var(--gutter) 0' }}>
        <ViewSwitch view={view} onChange={setView} />
      </div>

      {view === 'damage' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 'var(--sp-4) var(--gutter) var(--sp-7)' }}>
          <ArenaMonCard side="p1" role="Attacker" state={state} dispatch={dispatch} nameOf={nameOf} onOpenPicker={open('p1')} onOpenAdvanced={() => openAdvanced('p1')} extra={attackerExtra} results={p1Results} />
          <ArenaMonCard side="p2" role="Defender" state={state} dispatch={dispatch} nameOf={nameOf} onOpenPicker={open('p2')} onOpenAdvanced={() => openAdvanced('p2')} extra={defenderExtra} results={p2Results} />

          {onOpenScan && (
            <button
              onClick={onOpenScan}
              style={{ minHeight: 44, borderRadius: 'var(--r-sm)', background: 'var(--accent-soft)', border: '1px solid var(--accent-soft-line)', color: 'var(--accent-hover)', fontFamily: 'var(--font-ui)', fontSize: 'var(--fs-sm)', fontWeight: 700, cursor: 'pointer' }}
            >
              Scan opponent
            </button>
          )}

          <ArenaFieldConditions state={state} dispatch={dispatch} />

          <div style={{ border: '1px dashed var(--line-2)', borderRadius: 'var(--r-md)', padding: '12px var(--sp-4)', display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', color: 'var(--ink-4)', marginBottom: 2, textTransform: 'uppercase' }}>SP stat system</div>
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>HP = Base + 75 + SP</code>
            <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)' }}>Stat = floor((Base + 20 + SP) × Nature)</code>
          </div>
        </div>
      )}

      {view === 'speed' && (
        <div style={{ padding: 'var(--sp-4) var(--gutter) var(--sp-7)' }}>
          <CalculatorSpeedView state={state} dispatch={dispatch} nameOf={nameOf} layout="stacked" />
        </div>
      )}

      {sheets}
    </>
  );
}
