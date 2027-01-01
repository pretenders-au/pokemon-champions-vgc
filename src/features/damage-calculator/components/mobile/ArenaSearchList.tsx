import React, { useMemo, useState } from 'react';
import { Icon } from '@/design-system/arena';

const LIMIT = 100;

/** A search box over a scrolling list, for the species and item sheets. */
export function ArenaSearchList<T>({ placeholder, autoFocus, search, top, empty, renderRow }: {
  placeholder: string;
  autoFocus: boolean;
  /** Lists what the trimmed text finds, "" included. The same function on every render. */
  search: (text: string) => T[];
  /** Listed above the results, whatever was typed. */
  top?: React.ReactNode;
  /** Shown instead of results when there are none. */
  empty?: string;
  renderRow: (entry: T) => React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const found = useMemo(() => search(q.trim()), [q, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, height: '100%', minHeight: 0 }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <span style={{ position: 'absolute', left: 12, display: 'inline-flex', pointerEvents: 'none' }}>
          <Icon name="search" size={18} color="var(--ink-3)" />
        </span>
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          style={{
            height: 46,
            width: '100%',
            boxSizing: 'border-box',
            background: 'var(--surface-inset)',
            border: `1px solid ${focused ? 'var(--accent-soft-line)' : 'var(--line-2)'}`,
            boxShadow: focused ? '0 0 0 3px var(--accent-soft)' : 'none',
            borderRadius: 'var(--r-sm)',
            color: 'var(--ink-1)',
            padding: '0 14px 0 40px',
            fontFamily: 'var(--font-ui)',
            fontSize: 'var(--fs-body)',
            fontWeight: 500,
            outline: 'none',
            colorScheme: 'dark',
            transition: 'border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease)',
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {top}
        {empty && found.length === 0 && (
          <div style={{ color: 'var(--ink-3)', padding: '10px 2px', fontSize: 'var(--fs-sm)' }}>{empty}</div>
        )}
        {found.slice(0, LIMIT).map(renderRow)}
        {found.length > LIMIT && (
          <div style={{ color: 'var(--ink-4)', padding: '8px 2px 2px', fontSize: 'var(--fs-xs)', textAlign: 'center' }}>
            Showing {LIMIT} of {found.length} — keep typing to narrow.
          </div>
        )}
      </div>
    </div>
  );
}
