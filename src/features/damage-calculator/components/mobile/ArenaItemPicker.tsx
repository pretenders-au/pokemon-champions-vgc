import React from 'react';
import { Generations } from '@smogon/calc';
import { ItemIcon } from '@/design-system/arena';
import { ArenaSearchList } from './ArenaSearchList';

const gen = Generations.get(9);
const ALL_ITEMS = Array.from(gen.items).map((i) => i.name).sort();
const POPULAR = ['Choice Band', 'Choice Specs', 'Choice Scarf', 'Life Orb', 'Assault Vest', 'Focus Sash', 'Leftovers', 'Sitrus Berry', 'Booster Energy'];
const searchItems = (text: string) => {
  const term = text.toLowerCase();
  return term ? ALL_ITEMS.filter((n) => n.toLowerCase().includes(term)) : POPULAR;
};

const row = (active: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 48, padding: '7px 10px',
  borderRadius: 'var(--r-sm)', cursor: 'pointer', textAlign: 'left',
  background: active ? 'var(--accent-soft)' : 'var(--surface-inset)',
  border: `1px solid ${active ? 'var(--accent-soft-line)' : 'var(--line-2)'}`,
});

/**
 * ArenaItemPicker — dark, Arena-native held-item picker (replaces the reused light
 * ItemSearchSelect). Search field + a "No item" row + item rows (icon + name).
 * Item pool is @smogon/calc Gen 9; empty search shows a popular shortlist.
 */
export function ArenaItemPicker({ selectedItem, onSelect, autoFocus = true }: {
  selectedItem: string | null;
  onSelect: (item: string | null) => void;
  autoFocus?: boolean;
}) {
  const none = selectedItem == null || selectedItem === 'None';

  return (
    <ArenaSearchList
      placeholder="Search item"
      autoFocus={autoFocus}
      search={searchItems}
      top={
        <button onClick={() => onSelect(null)} style={row(none)}>
          <span style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', flex: '0 0 auto', color: 'var(--ink-3)', fontSize: 18 }}>—</span>
          <span style={{ flex: 1, color: 'var(--ink-2)', fontWeight: 600, fontSize: 'var(--fs-body)' }}>No item</span>
        </button>
      }
      renderRow={(name) => (
        <button key={name} onClick={() => onSelect(name)} style={row(name === selectedItem)}>
          <ItemIcon item={name} size={26} />
          <span style={{ flex: 1, minWidth: 0, color: 'var(--ink-1)', fontWeight: 600, fontSize: 'var(--fs-body)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
        </button>
      )}
    />
  );
}
