import React, { useCallback } from 'react';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { Sprite, TypeBadge } from '@/design-system/arena';
import { ArenaSearchList } from './ArenaSearchList';

/**
 * ArenaPokemonPicker — a dark, Arena-native species picker (replaces the reused
 * light PokemonSearchSelect inside the mobile sheet). Search field + a scrollable
 * list of sprite / EN + ZH name / type rows.
 */
export function ArenaPokemonPicker({ pokemonList, onSelect, autoFocus = true }: {
  pokemonList: PokemonBaseStats[];
  onSelect: (p: PokemonBaseStats) => void;
  autoFocus?: boolean;
}) {
  const search = useCallback((text: string) => {
    const term = text.toLowerCase();
    return term ? pokemonList.filter((p) => p.nameEn.toLowerCase().includes(term) || p.nameZh?.includes(text)) : pokemonList;
  }, [pokemonList]);

  return (
    <ArenaSearchList
      placeholder="Search Pokémon"
      autoFocus={autoFocus}
      search={search}
      empty="No Pokémon found."
      renderRow={(p) => {
        const types = [p.type1, p.type2].filter(Boolean) as string[];
        return (
          <button
            key={p.id}
            onClick={() => onSelect(p)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              width: '100%',
              minHeight: 56,
              padding: '8px 10px',
              borderRadius: 'var(--r-sm)',
              background: 'var(--surface-inset)',
              border: '1px solid var(--line-2)',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <Sprite dex={p.id} name={p.nameEn} size={40} />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ color: 'var(--ink-1)', fontWeight: 700, fontSize: 'var(--fs-body)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nameEn}</span>
              {p.nameZh && <span style={{ color: 'var(--ink-3)', fontSize: 'var(--fs-xs)' }}>{p.nameZh}</span>}
            </div>
            <div style={{ display: 'flex', gap: 4, flex: '0 0 auto' }}>
              {types.map((t) => <TypeBadge key={t} type={t} size="sm" />)}
            </div>
          </button>
        );
      }}
    />
  );
}
