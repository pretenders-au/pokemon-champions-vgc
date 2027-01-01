import React from 'react';
import Typography from '@/components/atoms/Typography';
import PokemonImage from '@/components/atoms/PokemonImage';
import TypeBadge from '@/components/molecules/TypeBadge';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';

export type FullPokemonDetail = PokemonBaseStats;

interface PokemonDetailModalProps {
  pokemon: FullPokemonDetail;
  otherForms: { id: number; name: string }[];
  onClose: () => void;
  onFormSelect: (id: number) => void;
}

const PokemonDetailModal: React.FC<PokemonDetailModalProps> = ({ 
  pokemon, 
  otherForms, 
  onClose, 
  onFormSelect 
}) => {
  const statConfig = [
    { label: 'HP', value: pokemon.baseHp, color: 'bg-ink-3' },
    { label: 'Atk', value: pokemon.baseAttack, color: 'bg-ink-3' },
    { label: 'Def', value: pokemon.baseDefense, color: 'bg-ink-3' },
    { label: 'SpA', value: pokemon.baseSpAtk, color: 'bg-ink-3' },
    { label: 'SpD', value: pokemon.baseSpDef, color: 'bg-ink-3' },
    { label: 'Spe', value: pokemon.baseSpeed, color: 'bg-accent' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-lg bg-card border border-line rounded-2xl shadow-[var(--shadow-pop)] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 pb-4 flex justify-between items-start">
          <div className="flex items-center space-x-4">
            <PokemonImage id={pokemon.id} name={pokemon.nameEn} className="w-32 h-32 flex-shrink-0" />
            <div>
              <Typography variant="h1" className="text-2xl leading-tight">
                {pokemon.nameEn}
              </Typography>
              <div className="flex items-center space-x-2 mt-1">
                {pokemon.nameZh && (
                  <span className="text-ink-3 font-medium">
                    {pokemon.nameZh}
                  </span>
                )}
                <div className="flex space-x-1.5 ml-2">
                  <TypeBadge type={pokemon.type1} />
                  {pokemon.type2 && <TypeBadge type={pokemon.type2} />}
                </div>
              </div>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-raise rounded-full transition-colors text-ink-3 hover:text-ink-2"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-2 space-y-8">
          {/* Stats Section */}
          <section>
            <Typography variant="label" className="block mb-4 text-ink-3">Base stats</Typography>
            <div className="space-y-4">
              {statConfig.map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="flex justify-between text-sm font-medium">
                    <span className="text-ink-3 uppercase tracking-wide">{stat.label}</span>
                    <span className="text-ink-1">{stat.value}</span>
                  </div>
                  <div className="h-2 w-full bg-inset rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ease-out ${stat.color}`}
                      style={{ width: `${Math.min(100, (stat.value / 255) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Forms Section */}
          {otherForms.length > 0 && (
            <section className="pb-6">
              <Typography variant="label" className="block mb-4 text-ink-3">Other forms</Typography>
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {otherForms.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => onFormSelect(f.id)}
                    className={`flex flex-col items-center p-2 rounded-lg transition-all border ${
                      f.id === pokemon.id
                        ? 'bg-accent-soft border-accent-soft-line'
                        : 'border-transparent hover:bg-raise hover:border-line'
                    }`}
                  >
                    <PokemonImage id={f.id} name={f.name} className="w-12 h-12 mb-1" />
                    <span className={`text-[10px] text-center leading-tight font-medium ${f.id === pokemon.id ? 'text-accent' : 'text-ink-3'}`}>{f.name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default PokemonDetailModal;
