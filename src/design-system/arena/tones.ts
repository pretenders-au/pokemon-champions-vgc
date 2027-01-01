export type ArenaTone = 'neutral' | 'accent' | 'safe' | 'danger' | 'field';

export const TONES: Record<ArenaTone, { bg: string; fg: string; bd: string }> = {
  neutral: { bg: 'var(--surface-inset)', fg: 'var(--ink-2)', bd: 'var(--line-2)' },
  accent:  { bg: 'var(--accent-soft)', fg: 'var(--accent-hover)', bd: 'var(--accent-soft-line)' },
  safe:    { bg: 'var(--safe-soft)', fg: 'var(--safe)', bd: 'var(--safe-line)' },
  danger:  { bg: 'var(--danger-soft)', fg: 'var(--danger)', bd: 'var(--danger-line)' },
  field:   { bg: 'var(--field-soft)', fg: 'var(--field)', bd: 'var(--field-line)' },
};
