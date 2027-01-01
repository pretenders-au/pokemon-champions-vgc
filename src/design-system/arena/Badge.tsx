import React from 'react';
import { TONES, type ArenaTone } from './tones';

/**
 * Badge — small status pill. `solid` makes the count-style filled badge;
 * otherwise a soft tinted pill.
 */
export function Badge({ children, tone = 'neutral', solid = false, style = {} }: {
  children: React.ReactNode; tone?: ArenaTone; solid?: boolean; style?: React.CSSProperties;
}) {
  const t = TONES[tone] || TONES.neutral;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        height: 22,
        padding: '0 9px',
        borderRadius: 'var(--r-pill)',
        fontFamily: 'var(--font-display)',
        fontSize: 'var(--fs-xs)',
        fontWeight: 'var(--fw-bold)',
        letterSpacing: '0.01em',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        background: solid ? t.fg : t.bg,
        color: solid ? 'var(--navy-900)' : t.fg,
        border: `1px solid ${solid ? 'transparent' : t.bd}`,
        ...style,
      }}
    >
      {children}
    </span>
  );
}
