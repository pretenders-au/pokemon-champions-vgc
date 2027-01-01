import React from 'react';
import { Icon, Sprite, Sheet, TypeBadge } from '@/design-system/arena';
import PokemonImage from '@/components/atoms/PokemonImage';
import type { FullPokemonDetail } from '@/components/organisms/PokemonDetailModal';
import type { PokemonWithSpeeds } from './index';

export interface ArenaSpeedTiersProps {
  portrait: boolean;
  groups: { baseSpeed: number; pokemon: PokemonWithSpeeds[] }[];
  isLoading: boolean;
  format: string;
  onSelect: (id: number) => void;
  detail: FullPokemonDetail | null;
  otherForms: { id: number; name: string }[];
  onCloseDetail: () => void;
  onFormSelect: (id: number) => void;
}

const LEGEND = 'Lv 50 · Max+ = 32 SP, boosting nature · Scarf ×1.5';
const STATS: { label: string; key: keyof FullPokemonDetail }[] = [
  { label: 'HP', key: 'baseHp' }, { label: 'Atk', key: 'baseAttack' },
  { label: 'Def', key: 'baseDefense' }, { label: 'SpA', key: 'baseSpAtk' },
  { label: 'SpD', key: 'baseSpDef' }, { label: 'Spe', key: 'baseSpeed' },
];

const Detail: React.FC<{ mon: FullPokemonDetail; forms: { id: number; name: string }[]; onFormSelect: (id: number) => void }> = ({ mon, forms, onFormSelect }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
      <Sprite dex={mon.id} size={64} ring tone="accent" />
      <div>
        <div style={{ display: 'flex', gap: 5, marginBottom: 6 }}>
          {[mon.type1, mon.type2].filter(Boolean).map((t) => <TypeBadge key={t} type={String(t)} />)}
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-3)' }}>Base speed {mon.baseSpeed}</div>
      </div>
    </div>
    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', color: 'var(--ink-3)', marginBottom: 10 }}>BASE STATS</div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
      {STATS.map(({ label, key }) => {
        const v = Number(mon[key] ?? 0);
        return (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 32, fontSize: 11, fontWeight: 700, color: 'var(--ink-3)' }}>{label}</span>
            <span style={{ width: 32, fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 700, color: 'var(--ink-1)', textAlign: 'right' }}>{v}</span>
            <div style={{ flex: 1, height: 8, background: 'var(--surface-inset)', borderRadius: 999, overflow: 'hidden' }}>
              <div style={{ width: `${Math.min(100, (v / 160) * 100)}%`, height: '100%', background: label === 'Spe' ? 'var(--accent)' : 'var(--ink-3)' }} />
            </div>
          </div>
        );
      })}
    </div>
    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', color: 'var(--ink-3)', marginBottom: 10 }}>ALTERNATE FORMS</div>
    {forms.length > 1 ? (
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {forms.map((f) => (
          <button key={f.id} onClick={() => onFormSelect(f.id)} style={{ padding: '8px 12px', borderRadius: 'var(--r-sm)', background: 'var(--surface-inset)', border: '1px solid var(--line-2)', fontSize: 13, fontWeight: 600, color: 'var(--ink-2)', cursor: 'pointer' }}>{f.name}</button>
        ))}
      </div>
    ) : (
      <div style={{ fontSize: 13, color: 'var(--ink-4)' }}>No alternate forms.</div>
    )}
  </div>
);

const BenchBox: React.FC<{ label: string; value: number; portrait: boolean; accent?: boolean }> = ({ label, value, portrait, accent }) => (
  <div style={portrait
    ? { padding: '5px 6px', borderRadius: 'var(--r-xs)', background: accent ? 'var(--accent-soft)' : 'var(--surface-inset)', border: `1px solid ${accent ? 'var(--accent-soft-line)' : 'var(--line-1)'}` }
    : { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: accent ? 46 : 42, padding: '2px 8px', borderRadius: 'var(--r-xs)', background: accent ? 'var(--accent-soft)' : 'var(--surface-card)', border: `1px solid ${accent ? 'var(--accent-soft-line)' : 'var(--line-1)'}` }
  }>
    <div style={{ fontSize: portrait ? 8 : 7.5, fontWeight: 700, letterSpacing: portrait ? '0.03em' : '0.05em', textTransform: 'uppercase', color: accent ? 'var(--accent)' : 'var(--ink-4)' }}>{label}</div>
    <div style={{ fontFamily: 'var(--font-display)', fontSize: portrait ? (accent ? 13.5 : 13) : (accent ? 14 : 12.5), fontWeight: accent ? 800 : 700, color: accent ? 'var(--accent)' : 'var(--ink-3)', ...(portrait ? { marginTop: 1 } : {}) }}>{value}</div>
  </div>
);

const MemberRow: React.FC<{ mon: PokemonWithSpeeds; onClick: () => void }> = ({ mon, onClick }) => (
  <button
    onClick={onClick}
    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}
  >
    <div style={{ width: 40, height: 40, flex: 'none', display: 'grid', placeItems: 'center', background: 'var(--surface-inset)', borderRadius: 10, overflow: 'hidden' }}>
      <PokemonImage id={mon.id} name={mon.name} className="max-w-full max-h-full object-contain" />
    </div>
    <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ink-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{mon.name}</span>
  </button>
);

const MemberChip: React.FC<{ mon: PokemonWithSpeeds }> = ({ mon }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 13px 5px 6px', borderRadius: 999, background: 'var(--surface-inset)', border: '1px solid var(--line-2)' }}>
    <div style={{ width: 30, height: 30, flex: 'none', display: 'grid', placeItems: 'center', background: 'var(--surface-card)', borderRadius: 8, overflow: 'hidden' }}>
      <PokemonImage id={mon.id} name={mon.name} className="max-w-[90%] max-h-[90%] object-contain" />
    </div>
    <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-1)', whiteSpace: 'nowrap' }}>{mon.name}</span>
  </div>
);

/**
 * Mobile Speed Tiers (portrait design 4b, landscape design 4a): one card per
 * base-speed tier carrying its four shared benchmarks (Min− / Max / Max+ /
 * Scarf). Portrait lists tappable members opening a detail sheet; landscape
 * puts benchmarks in the card header and renders members as chips.
 */
export const ArenaSpeedTiers: React.FC<ArenaSpeedTiersProps> = ({
  portrait, groups, isLoading, format, onSelect, detail, otherForms, onCloseDetail, onFormSelect,
}) => {
  const cards = groups.map((g) => {
    const b = g.pokemon[0];
    const benchmarks = (
      <>
        <BenchBox label="Min−" value={b.minMinus} portrait={portrait} />
        <BenchBox label="Max" value={b.maxNeutral} portrait={portrait} />
        <BenchBox label="Max+" value={b.maxPlus} portrait={portrait} accent />
        <BenchBox label="Scarf" value={Math.floor(b.maxPlus * 1.5)} portrait={portrait} />
      </>
    );
    return (
      <div key={g.baseSpeed} style={{ border: '1px solid var(--line-1)', background: 'var(--surface-card)', borderRadius: 'var(--r-md)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: portrait ? 8 : 9, padding: portrait ? '9px 12px' : '8px 12px', ...(portrait ? {} : { background: 'var(--surface-inset)' }), borderBottom: '1px solid var(--line-1)' }}>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: portrait ? 15 : 14, fontWeight: 800, color: 'var(--ink-1)', letterSpacing: 'var(--ls-tight)' }}>Base {g.baseSpeed}</span>
          {g.pokemon.length > 1 && (
            <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--accent)', background: 'var(--accent-soft)', border: '1px solid var(--accent-soft-line)', borderRadius: 999, padding: '1px 7px' }}>×{g.pokemon.length}</span>
          )}
          {!portrait && (
            <>
              <span style={{ flex: 1 }} />
              <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>{benchmarks}</div>
            </>
          )}
        </div>
        {portrait && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 5, padding: '10px 12px 0' }}>{benchmarks}</div>
        )}
        <div style={portrait ? { display: 'flex', flexDirection: 'column', gap: 6, padding: '11px 12px' } : { display: 'flex', flexWrap: 'wrap', gap: 7, padding: '10px 12px' }}>
          {g.pokemon.map((m) => (portrait ? <MemberRow key={m.id} mon={m} onClick={() => onSelect(m.id)} /> : <MemberChip key={m.id} mon={m} />))}
        </div>
      </div>
    );
  });

  if (portrait) {
    if (isLoading) return <div style={{ padding: 'var(--sp-6) var(--gutter)', color: 'var(--ink-3)', textAlign: 'center' }}>Loading speed tiers…</div>;
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px var(--gutter) var(--sp-7)' }}>
        {cards}
        <div style={{ fontSize: 10, color: 'var(--ink-4)', textAlign: 'center', paddingTop: 2 }}>{LEGEND}</div>
        <Sheet open={!!detail} onClose={onCloseDetail} title={detail?.nameEn ?? ''}>
          {detail && <Detail mon={detail} forms={otherForms} onFormSelect={onFormSelect} />}
        </Sheet>
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-page)' }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 11, padding: '10px 16px', borderBottom: '1px solid var(--line-1)' }}>
        <Icon name="gauge" size={18} color="var(--accent)" />
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 700, color: 'var(--ink-1)' }}>Speed tiers</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-4)' }}>· {format}</span>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 14px' }}>
        {isLoading ? (
          <div style={{ padding: 'var(--sp-6)', color: 'var(--ink-3)', textAlign: 'center' }}>Loading speed tiers…</div>
        ) : groups.length === 0 ? (
          <div style={{ padding: 'var(--sp-6)', color: 'var(--ink-4)', textAlign: 'center' }}>No speed data found for {format}.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{cards}</div>
        )}
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 16, padding: '8px 16px', borderTop: '1px solid var(--line-1)', background: 'var(--surface-sticky)' }}>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 10, color: 'var(--ink-4)' }}>{LEGEND}</span>
      </div>
    </div>
  );
};
