import React from 'react';
import { Icon, type IconName } from '@/design-system/arena';

/** The row of three buttons under a team or Pokémon card. */
export const CardActions: React.FC<{
  onEdit: () => void; onExport: () => void; onRemove: () => void; removeLabel: string;
}> = ({ onEdit, onExport, onRemove, removeLabel }) => {
  const actions: { label: string; icon: IconName; tone: string; onClick: () => void }[] = [
    { label: 'Edit', icon: 'pencil', tone: 'var(--ink-2)', onClick: onEdit },
    { label: 'Export', icon: 'share', tone: 'var(--ink-2)', onClick: onExport },
    { label: removeLabel, icon: 'trash-2', tone: 'var(--danger)', onClick: onRemove },
  ];
  return (
    <div style={{ display: 'flex', borderTop: '1px solid var(--line-1)' }}>
      {actions.map((a, i) => (
        <button key={a.label} onClick={a.onClick} style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          height: 46, background: 'transparent', border: 'none',
          borderLeft: i ? '1px solid var(--line-1)' : 'none', cursor: 'pointer',
          color: a.tone, fontFamily: 'var(--font-ui)', fontSize: 13, fontWeight: 700,
        }}>
          <Icon name={a.icon} size={15} color={a.tone} />{a.label}
        </button>
      ))}
    </div>
  );
};

/** A move on a card, in the colour of its type. */
export function typeChip(type: string): React.CSSProperties {
  const c = `var(--type-${type})`;
  return {
    display: 'inline-flex', alignItems: 'center', height: 21, padding: '0 8px', borderRadius: 'var(--r-xs)',
    fontFamily: 'var(--font-ui)', fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap',
    color: c, background: `color-mix(in srgb, ${c} 15%, transparent)`, border: `1px solid color-mix(in srgb, ${c} 38%, transparent)`,
  };
}
