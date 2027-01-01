import React, { useState } from 'react';
import PokemonImage from '@/components/atoms/PokemonImage';
import SearchMenu from '@/components/molecules/SearchMenu';

export interface PokemonBaseStats {
  id: number;
  identifier: string;
  nameEn: string;
  nameZh: string | null;
  type1: string;
  type2: string | null;
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  baseSpAtk: number;
  baseSpDef: number;
  baseSpeed: number;
  weightKg: number;
}

interface PokemonSearchSelectProps {
  label?: string;
  pokemonList: PokemonBaseStats[];
  selectedPokemonName?: string | null;
  onSelect: (pokemon: PokemonBaseStats) => void;
}

const matches = (p: PokemonBaseStats, term: string) =>
  p.nameEn.toLowerCase().includes(term) || !!p.nameZh?.includes(term) || p.identifier.toLowerCase().includes(term);

const PokemonSearchSelect: React.FC<PokemonSearchSelectProps> = ({ label, pokemonList, selectedPokemonName, onSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');

  return (
    <div className="relative">
      {label && (
        <label className="text-xs font-bold text-ink-3 uppercase tracking-wider mb-1 block">
          {label}
        </label>
      )}
      <SearchMenu
        text={searchTerm}
        onTextChange={setSearchTerm}
        placeholder={selectedPokemonName || "Search Pokemon..."}
        inputClassName={`px-3 py-2 rounded-md focus:ring-accent font-medium ${!searchTerm && selectedPokemonName ? 'text-accent' : 'text-ink-1'}`}
        list={pokemonList}
        matches={matches}
        limit={50}
        onSelect={(p) => {
          onSelect(p);
          setSearchTerm('');
        }}
        rowKey={(p) => p.id}
        renderRow={(p, isActive) => (
          <>
            <PokemonImage id={p.id} name={p.nameEn} className="w-8 h-8" />
            <div className="flex flex-col">
              <span className={`text-sm font-semibold ${isActive ? 'text-accent' : 'text-ink-1'}`}>{p.nameEn}</span>
              {p.nameZh && <span className={`text-[10px] leading-tight ${isActive ? 'text-accent' : 'text-ink-3'}`}>{p.nameZh}</span>}
            </div>
          </>
        )}
      />
    </div>
  );
};

export default PokemonSearchSelect;
