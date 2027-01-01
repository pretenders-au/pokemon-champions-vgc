import React, { useState } from 'react';
import type { SideState } from '@/features/damage-calculator/hooks/useCalculatorState';
import type { DamageResult } from '@/components/organisms/ResultsPanel';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import { useDamageScenarios, ScenarioRange } from '@/features/damage-calculator/hooks/useDamageScenarios';
import { calculateHP, calculateStat, isSpreadMove } from '@/features/damage-calculator/utils/damage-calc';
import { megaCycleTarget } from '@/features/damage-calculator/utils/mega';
import { REVERSE_TYPE_IDS } from '@/features/pokemon/utils/pokemon-types';
import { natureForStatWheel, natureMultiplier, natureWheelIndex } from '@/features/pokemon/utils/pokemon-natures';
import { Sprite, KOVerdict, koVerdictFromText, Icon, TypeBadge, WheelPicker, SP_OPTIONS, RANK_OPTIONS, NATURE_OPTIONS } from '@/design-system/arena';
import type { KoTone } from '@/design-system/arena';
import { sideEffectsOn } from './ArenaAdvancedSheet';
import { ArenaBattlefieldRow } from './ArenaBattlefieldRow';
import { CalculatorSpeedView, CalculatorView, useCalculatorSheets, ViewSwitch, type ArenaCalculatorProps } from './calculatorParts';

type Side = 'p1' | 'p2';

const KO_COLOR: Record<KoTone, string> = { safe: 'var(--safe)', danger: 'var(--danger)', field: 'var(--field)' };

/* ---------- shared inline styles (from the 7a design tokens) ---------- */

const microBtn: React.CSSProperties = { width: 18, height: 18, flex: 'none', borderRadius: 5, background: 'var(--surface-inset)', border: '1px solid var(--line-2)', color: 'var(--ink-2)', fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700, cursor: 'pointer', lineHeight: 1, display: 'grid', placeItems: 'center', padding: 0 };
const metaPill: React.CSSProperties = { flex: '1 1 0', minWidth: 0, display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 8px', borderRadius: 999, background: 'var(--surface-inset)', border: '1px solid var(--line-1)', color: 'var(--ink-2)', fontSize: 9.5, fontWeight: 600, cursor: 'pointer' };
const addBtn: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, width: '100%', minHeight: 24, borderRadius: 8, background: 'transparent', border: '1px dashed var(--line-2)', color: 'var(--ink-3)', fontFamily: 'var(--font-ui)', fontSize: 10, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden' };
const microHdr: React.CSSProperties = { fontSize: 9, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

const moveRowStyle = (active: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 6, width: '100%', minHeight: 28, textAlign: 'left', padding: '2px 7px',
  borderRadius: 8, cursor: 'pointer',
  background: active ? 'var(--accent-soft)' : 'var(--surface-inset)',
  border: `1px solid ${active ? 'var(--accent-soft-line)' : 'var(--line-1)'}`,
});

/* ---------- small presentational helpers ---------- */

function SmallBadge({ tone, children }: { tone: 'accent' | 'danger'; children: React.ReactNode }) {
  const c = tone === 'accent' ? 'var(--accent)' : 'var(--danger)';
  const soft = tone === 'accent' ? 'var(--accent-soft)' : 'var(--danger-soft)';
  const line = tone === 'accent' ? 'var(--accent-soft-line)' : 'var(--danger-line)';
  return (
    <span style={{ flex: 'none', fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: c, background: soft, border: `1px solid ${line}`, borderRadius: 999, padding: '1px 6px' }}>
      {children}
    </span>
  );
}

function StatBlock({ side }: { side: SideState }) {
  if (!side.selectedId) return null;
  const stat = (base: number, sp: number, key: string) => calculateStat(base, sp, natureMultiplier(side.nature, key), side.stages[key] || 0);
  const rows = [
    { l1: 'H', v1: calculateHP(side.baseHp, side.spHp), l2: 'C', v2: stat(side.baseSpa, side.spSpa, 'spa') },
    { l1: 'A', v1: stat(side.baseAtk, side.spAtk, 'atk'), l2: 'D', v2: stat(side.baseSpd, side.spSpd, 'spd') },
    { l1: 'B', v1: stat(side.baseDef, side.spDef, 'def'), l2: 'S', v2: stat(side.baseSpe, side.spSpe, 'spe') },
  ];
  return (
    <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 1 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', gap: 5, fontFamily: 'var(--font-mono)', fontSize: 9.5, lineHeight: 1.3 }}>
          <span style={{ color: 'var(--ink-4)', width: 8 }}>{r.l1}</span>
          <span style={{ color: 'var(--ink-1)', fontWeight: 700, width: 24, textAlign: 'right' }}>{r.v1}</span>
          <span style={{ color: 'var(--ink-4)', width: 8 }}>{r.l2}</span>
          <span style={{ color: 'var(--ink-1)', fontWeight: 700, width: 24, textAlign: 'right' }}>{r.v2}</span>
        </div>
      ))}
    </div>
  );
}

function SideHeader({ side, name, tone, badge, onOpenSpecies, mega }: {
  side: SideState; name: string; tone: 'accent' | 'danger'; badge: string; onOpenSpecies: () => void;
  mega?: { label: string; onClick: () => void } | null;
}) {
  const ring = tone === 'accent' ? 'var(--accent)' : 'var(--danger)';
  const glow = tone === 'accent' ? 'var(--accent-soft)' : 'var(--danger-soft)';
  const types = [side.type1, side.type2].filter(Boolean) as string[];
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <Sprite dex={side.selectedId} name={name} size={46} style={{ border: `2px solid ${ring}`, boxShadow: `0 0 0 2px ${glow}` }} />
      <div role="button" tabIndex={0} onClick={onOpenSpecies} onKeyDown={(e) => { if (e.key === 'Enter') onOpenSpecies(); }} style={{ flex: 1, minWidth: 0, textAlign: 'left', cursor: 'pointer' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name || 'Select'}</span>
          <SmallBadge tone={tone}>{badge}</SmallBadge>
        </div>
        <div style={{ display: 'flex', gap: 3, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
          {types.map((t) => <TypeBadge key={t} type={t} size="sm" />)}
          {mega && (
            <button
              onClick={(e) => { e.stopPropagation(); mega.onClick(); }}
              style={{ flex: 'none', fontFamily: 'var(--font-mono)', fontSize: 8, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--field)', background: 'var(--field-soft)', border: '1px solid var(--field-line)', borderRadius: 999, padding: '1px 6px', cursor: 'pointer' }}
            >
              {mega.label}
            </button>
          )}
        </div>
      </div>
      <StatBlock side={side} />
    </div>
  );
}

function MetaPill({ icon, label, onClick }: { icon: 'sparkles' | 'shield'; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={metaPill}>
      <Icon name={icon} size={10} color="var(--ink-3)" />
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}

function MoveRow({ move, result, active, showBp, onClick }: {
  move: MoveData | null; result: DamageResult | null; active: boolean; showBp?: boolean; onClick: () => void;
}) {
  if (!move) {
    return (
      <button onClick={onClick} style={{ ...moveRowStyle(false), border: '1px dashed var(--line-2)', color: 'var(--ink-4)', justifyContent: 'center', fontFamily: 'var(--font-ui)', fontSize: 10, fontWeight: 600 }}>
        Add move
      </button>
    );
  }
  const typeName = REVERSE_TYPE_IDS[result?.moveType ?? move.typeId];
  return (
    <button onClick={onClick} style={moveRowStyle(active)}>
      {typeName && <TypeBadge type={typeName} size="sm" />}
      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-ui)', fontSize: 11, fontWeight: 700, color: active ? 'var(--ink-1)' : 'var(--ink-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{move.nameEn}</span>
      {showBp && move.power != null && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--ink-4)', flex: 'none' }}>{move.power}</span>}
      <span style={{ flex: 'none', fontFamily: 'var(--font-display)', fontSize: 11.5, fontWeight: 700, color: active ? 'var(--accent)' : 'var(--ink-1)', whiteSpace: 'nowrap' }}>
        {result ? `${result.minPercent}–${result.maxPercent}%` : '—'}
      </span>
    </button>
  );
}

function ScenarioRow({ label, range }: { label: string; range: ScenarioRange | null }) {
  if (!range) return null;
  const danger = range.maxPercent >= 100;
  const ko = koVerdictFromText(range.koChanceText);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ flex: 1, fontSize: 10.5, fontWeight: 700, color: 'var(--ink-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 11, fontWeight: 700, color: 'var(--ink-1)', whiteSpace: 'nowrap' }}>{range.minPercent}–{range.maxPercent}%</span>
        {range.koChanceText && <span style={{ fontSize: 9.5, fontWeight: 700, color: KO_COLOR[ko.tone], whiteSpace: 'nowrap' }}>{ko.verdict}</span>}
      </div>
      <div style={{ marginTop: 2, height: 4, background: 'var(--surface-inset)', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(100, range.maxPercent)}%`, height: '100%', background: danger ? 'var(--danger)' : 'var(--safe)', opacity: 0.85 }} />
      </div>
    </div>
  );
}

/* ---------- the screen ---------- */

export function ArenaCalculatorLandscape(props: ArenaCalculatorProps) {
  const { state, dispatch, pokemonList, p1Results, p2Results, actions, onOpenScan, defenderExtra, attackerExtra } = props;
  const { dir } = state;
  const [view, setView] = useState<CalculatorView>('damage');
  const { sheets, openPicker, openMoves, openAdvanced } = useCalculatorSheets(props, { autoFocus: false });

  const defDir: Side = dir === 'p1' ? 'p2' : 'p1';
  const nameOf = (id: number | null) => pokemonList.find((p) => p.id === id)?.nameEn ?? '—';
  const megaFor = (sideKey: Side) => {
    const target = megaCycleTarget(state[sideKey].selectedId, pokemonList);
    if (!target) return null;
    const isMega = /-mega(-[a-z]+)?$/.test(pokemonList.find((p) => p.id === state[sideKey].selectedId)?.identifier ?? '');
    return { label: isMega ? 'Unmega' : 'Mega', onClick: () => void actions.handleSwapForm(sideKey, target) };
  };
  const scenarios = useDamageScenarios(state, pokemonList, dir);
  const results = dir === 'p1' ? p1Results : p2Results;
  const atk = state[dir];
  const r = results[atk.activeMoveIndex] ?? null;
  const ko = koVerdictFromText(r?.koChanceText);
  const pct = r ? `${r.minPercent}–${r.maxPercent}%` : '—';
  const dmg = r ? `${r.minDamage}–${r.maxDamage} dmg` : 'Pick a move';
  const activeMove = atk.moves[atk.activeMoveIndex] as MoveData | null;
  const activeMoveType = activeMove ? REVERSE_TYPE_IDS[r?.moveType ?? activeMove.typeId] : null;
  // The move list shows every move's damage, so the target switch has to stay while any of them depends on it.
  const hasSpreadMove = [...state.p1.moves, ...state.p2.moves].some((m) => m && isSpreadMove(m.nameEn, state.terrain));

  // Offensive/defensive stat that matters for the attacker's active move category:
  // physical → atk/def, special (or no move) → spa/spd. Mirrors the portrait build.
  const p1ActiveMove = state.p1.moves[state.p1.activeMoveIndex] as MoveData | null;
  const p1MoveIsPhysical = p1ActiveMove?.damageClassId === 2;
  const p1OffKey: keyof SideState = p1MoveIsPhysical ? 'spAtk' : 'spSpa';
  const p1OffLabel = p1MoveIsPhysical ? 'Atk SP' : 'SpA SP';
  const p1RankStat = p1MoveIsPhysical ? 'atk' : 'spa';
  const p2DefKey: keyof SideState = p1MoveIsPhysical ? 'spDef' : 'spSpd';
  const p2DefLabel = p1MoveIsPhysical ? 'Def SP' : 'SpD SP';
  const p2RankStat = p1MoveIsPhysical ? 'def' : 'spd';

  // Nature wheel: index 0 = hinder, 1 = neutral, 2 = boost, for one stat.
  const natIdx = (s: SideState, stat: string) => natureWheelIndex(s.nature, stat);
  const setNatureWheel = (side: Side, stat: string, target: number) => {
    if (target === natIdx(state[side], stat)) return;
    dispatch({ type: 'SET_NATURE', payload: { side, nature: natureForStatWheel(state[side].nature, stat, target) } });
  };
  const stepHp = (delta: number) =>
    dispatch({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: Math.max(0, Math.min(100, state.p2.hpPercent + delta)) } });

  // Drag/scrub the defender HP bar → set HP% from pointer x within the bar.
  const hpBarDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const bar = e.currentTarget;
    const set = (clientX: number) => {
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      dispatch({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: Math.round(ratio * 100) } });
    };
    set(e.clientX);
    const move = (ev: PointerEvent) => set(ev.clientX);
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  };

  const panelBase: React.CSSProperties = {
    width: 'clamp(224px, 30%, 280px)', flex: '0 0 auto',
    overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none',
    background: 'var(--surface-sticky)', padding: '8px 10px',
    display: 'flex', flexDirection: 'column', gap: 6,
  };
  const hpP = Math.round(state.p2.hpPercent);

  return (
    <div style={{ display: 'flex', height: '100%', minWidth: 0, fontFamily: 'var(--font-ui)', color: 'var(--text-body)' }}>

      {/* -------- attacker (p1, left) -------- */}
      <div style={{ ...panelBase, borderRight: '1px solid var(--line-1)' }}>
        <SideHeader side={state.p1} name={nameOf(state.p1.selectedId)} tone="accent" badge="You" onOpenSpecies={() => openPicker('p1', 'species')} mega={megaFor('p1')} />

        {attackerExtra}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={microHdr}>Moves</span>
            <span style={{ flex: 1 }} />
            <button onClick={() => openMoves('p1')} aria-label="Edit attacker moves" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex', color: 'var(--ink-3)' }}>
              <Icon name="pencil" size={12} color="var(--ink-3)" />
            </button>
          </div>
          {state.p1.moves.map((m, i) => (
            <MoveRow
              key={i}
              move={m as MoveData | null}
              result={p1Results[i] ?? null}
              active={i === state.p1.activeMoveIndex}
              showBp
              onClick={() => (m ? dispatch({ type: 'SET_ACTIVE_MOVE_SLOT', payload: { side: 'p1', index: i } }) : openMoves('p1'))}
            />
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr', gap: 5 }}>
          <WheelPicker label="Nature" options={NATURE_OPTIONS} active={natIdx(state.p1, p1RankStat) !== 1}
            index={natIdx(state.p1, p1RankStat)} onChange={(i) => setNatureWheel('p1', p1RankStat, i)} />
          <WheelPicker label={p1OffLabel} options={SP_OPTIONS} active={(state.p1[p1OffKey] as number) > 0}
            index={state.p1[p1OffKey] as number}
            onChange={(i) => dispatch({ type: 'SET_SP', payload: { side: 'p1', key: p1OffKey as string, val: i } })} />
          <WheelPicker label="Rank" options={RANK_OPTIONS} active={(state.p1.stages[p1RankStat] || 0) !== 0}
            index={(state.p1.stages[p1RankStat] || 0) + 6}
            onChange={(i) => dispatch({ type: 'SET_STAT_STAGE', payload: { side: 'p1', stat: p1RankStat, val: i - 6 } })} />
        </div>

        <div style={{ display: 'flex', gap: 4, minWidth: 0 }}>
          <MetaPill icon="sparkles" label={state.p1.activeAbility ?? 'Ability'} onClick={() => openPicker('p1', 'ability')} />
          <MetaPill icon="shield" label={state.p1.item ?? 'Item'} onClick={() => openPicker('p1', 'item')} />
        </div>

        <span style={{ flex: 1 }} />
        <button style={addBtn} onClick={() => openAdvanced('p1')}>
          <Icon name="plus" size={12} color="var(--ink-3)" />
          Add item · ability · weather…
        </button>
      </div>

      {/* -------- center: result column -------- */}
      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', overflowX: 'hidden', scrollbarWidth: 'none', padding: '6px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ViewSwitch view={view} onChange={setView} compact />
          <button
            onClick={() => dispatch({ type: 'SET_DIRECTION', payload: defDir })}
            aria-label="Swap direction"
            title="Swap sides"
            style={{ width: 26, height: 26, flex: 'none', borderRadius: 8, display: 'grid', placeItems: 'center', background: 'var(--surface-inset)', border: '1px solid var(--line-2)', color: 'var(--ink-2)', cursor: 'pointer' }}
          >
            <Icon name="arrow-left-right" size={13} color="var(--ink-2)" />
          </button>
        </div>

        {view === 'damage' ? (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              {activeMoveType && <TypeBadge type={activeMoveType} size="sm" />}
              <span style={{ flex: '1 1 50px', fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--ink-1)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {r?.moveName ?? activeMove?.nameEn ?? 'No move'}
              </span>
              {hasSpreadMove && (
                <div style={{ display: 'flex', flexWrap: 'wrap', border: '1px solid var(--line-1)', borderRadius: 999, overflow: 'hidden', background: 'var(--surface-inset)' }}>
                  {([['1 target', false], ['2 targets', true]] as const).map(([label, spread]) => {
                    const on = state.isSpreadTarget === spread;
                    return (
                      <button key={label} type="button" onClick={() => dispatch({ type: 'SET_SPREAD_TARGET', payload: spread })}
                        style={{ padding: '2px 9px', cursor: 'pointer', border: 'none', fontFamily: 'var(--font-ui)', fontSize: 9.5, fontWeight: 700, lineHeight: 1.7, whiteSpace: 'nowrap', background: on ? 'var(--accent-soft)' : 'transparent', color: on ? 'var(--accent)' : 'var(--ink-3)' }}>
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ textAlign: 'center' }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 27, fontWeight: 700, color: 'var(--ink-1)', letterSpacing: 'var(--ls-readout)', lineHeight: 1 }}>{pct}</div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', fontWeight: 600, marginTop: 3 }}>
                <span>{dmg}</span> · <span style={{ color: 'var(--ink-1)' }}>{[nameOf(atk.selectedId), ...sideEffectsOn(atk, true)].join(' · ')}</span> vs <span style={{ color: 'var(--ink-1)' }}>{[nameOf(state[defDir].selectedId), ...sideEffectsOn(state[defDir], false)].join(' · ')}</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <KOVerdict verdict={ko.verdict} confidence={ko.confidence} tone={ko.tone} />
            </div>

            {r && (
              <div style={{ height: 7, background: 'var(--surface-inset)', borderRadius: 999, overflow: 'hidden', display: 'flex' }}>
                <div style={{ width: `${Math.min(100, r.minPercent)}%`, background: 'var(--danger)' }} />
                <div style={{ width: `${Math.min(100, r.maxPercent) - Math.min(100, r.minPercent)}%`, background: 'var(--danger-soft)', borderLeft: '1px solid var(--danger-line)' }} />
              </div>
            )}

            {(scenarios.crit || scenarios.maxBulk || scenarios.noSp) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <ScenarioRow label="Crit" range={scenarios.crit} />
                <ScenarioRow label="Opp. max bulk" range={scenarios.maxBulk} />
                <ScenarioRow label="Opp. no SP" range={scenarios.noSp} />
              </div>
            )}

            <ArenaBattlefieldRow state={state} dispatch={dispatch} />
          </>
        ) : (
          <CalculatorSpeedView state={state} dispatch={dispatch} nameOf={nameOf} layout="columns" />
        )}
      </div>

      {/* -------- defender (p2, right) -------- */}
      <div style={{
        ...panelBase,
        width: 'calc(clamp(224px, 30%, 280px) + var(--safe-right, 0px))',
        marginRight: 'calc(-1 * var(--safe-right, 0px))',
        padding: '8px calc(10px + var(--safe-right, 0px)) 8px 10px',
        borderLeft: '1px solid var(--line-1)',
      }}>
        <SideHeader side={state.p2} name={nameOf(state.p2.selectedId)} tone="danger" badge="Opp" onOpenSpecies={() => openPicker('p2', 'species')} mega={megaFor('p2')} />

        {onOpenScan && (
          <button onClick={onOpenScan} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', minHeight: 24, borderRadius: 8, background: 'var(--danger-soft)', border: '1px solid var(--danger-line)', color: 'var(--danger)', fontFamily: 'var(--font-ui)', fontSize: 10, fontWeight: 700, cursor: 'pointer' }}>
            <Icon name="scan-line" size={12} color="var(--danger)" />
            Scan opponent team
          </button>
        )}

        {defenderExtra}

        {/* HP: draggable bar + numeric input + steppers */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ ...microHdr, flex: 'none' }}>HP</span>
            <div onPointerDown={hpBarDown} style={{ flex: 1, height: 11, background: 'var(--surface-inset)', borderRadius: 999, overflow: 'hidden', cursor: 'ew-resize', touchAction: 'none' }}>
              <div style={{ width: `${hpP}%`, height: '100%', background: hpP > 30 ? 'var(--safe)' : 'var(--danger)' }} />
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, color: 'var(--ink-1)', minWidth: 34, textAlign: 'right' }}>{hpP}%</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
            <input
              aria-label="Defender HP percent"
              type="number" min={0} max={100} value={hpP}
              onChange={(e) => dispatch({ type: 'SET_HP_PERCENT', payload: { side: 'p2', val: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } })}
              style={{ width: 52, padding: '3px 6px', background: 'var(--surface-inset)', border: '1px solid var(--line-2)', borderRadius: 7, color: 'var(--ink-1)', fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 700, textAlign: 'center' }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--ink-4)' }}>%</span>
            <span style={{ flex: 1 }} />
            <button aria-label="Lower defender HP" onClick={() => stepHp(-1)} style={microBtn}>−</button>
            <button aria-label="Raise defender HP" onClick={() => stepHp(1)} style={microBtn}>+</button>
          </div>
        </div>

        {/* defender active move (opens move picker; matters when sides are swapped) */}
        <MoveRow
          move={state.p2.moves[state.p2.activeMoveIndex] as MoveData | null}
          result={p2Results[state.p2.activeMoveIndex] ?? null}
          active={dir === 'p2'}
          onClick={() => openMoves('p2')}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 4 }}>
          <WheelPicker label="Nature" options={NATURE_OPTIONS} active={natIdx(state.p2, p2RankStat) !== 1}
            index={natIdx(state.p2, p2RankStat)} onChange={(i) => setNatureWheel('p2', p2RankStat, i)} />
          <WheelPicker label="HP SP" options={SP_OPTIONS} active={state.p2.spHp > 0}
            index={state.p2.spHp}
            onChange={(i) => dispatch({ type: 'SET_SP', payload: { side: 'p2', key: 'spHp', val: i } })} />
          <WheelPicker label={p2DefLabel} options={SP_OPTIONS} active={(state.p2[p2DefKey] as number) > 0}
            index={state.p2[p2DefKey] as number}
            onChange={(i) => dispatch({ type: 'SET_SP', payload: { side: 'p2', key: p2DefKey as string, val: i } })} />
          <WheelPicker label="Rank" options={RANK_OPTIONS} active={(state.p2.stages[p2RankStat] || 0) !== 0}
            index={(state.p2.stages[p2RankStat] || 0) + 6}
            onChange={(i) => dispatch({ type: 'SET_STAT_STAGE', payload: { side: 'p2', stat: p2RankStat, val: i - 6 } })} />
        </div>

        <div style={{ display: 'flex', gap: 4, minWidth: 0 }}>
          <MetaPill icon="sparkles" label={state.p2.activeAbility ?? 'Ability'} onClick={() => openPicker('p2', 'ability')} />
          <MetaPill icon="shield" label={state.p2.item ?? 'Item'} onClick={() => openPicker('p2', 'item')} />
        </div>

        <span style={{ flex: 1 }} />
        <button style={addBtn} onClick={() => openAdvanced('p2')}>
          <Icon name="plus" size={12} color="var(--ink-3)" />
          Add item · screen · hazard…
        </button>
      </div>

      {sheets}
    </div>
  );
}
