import React from 'react';
import { TYPE_IDS } from '@/features/pokemon/utils/pokemon-types';
import { NATURES } from '@/features/pokemon/utils/pokemon-natures';
import { AEGISLASH_ID, type PokemonConfig, type BuildEditor } from '@/features/pokemon/hooks/usePokemonEditor';

interface MetadataSectionProps {
  config: PokemonConfig;
  actions: BuildEditor;
  hideTypeOverride: boolean;
}

export const MetadataSection: React.FC<MetadataSectionProps> = ({ config, actions, hideTypeOverride }) => {
  return (
    <div className="pt-4 border-t border-line flex flex-col gap-4">
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-black text-ink-3 uppercase tracking-widest block">
            Ability & Nature
          </label>
          {config.selectedId === AEGISLASH_ID && actions.toggleAegislashForm && (
            <button
              onClick={actions.toggleAegislashForm}
              className={`text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded-full border transition-all ${
                config.form === 'Blade'
                  ? 'bg-danger-soft text-danger border-danger-line'
                  : 'bg-accent-soft text-accent border-accent-soft-line'
              }`}
            >
              Stance: {config.form || 'Shield'}
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <select
              value={config.activeAbility || ''}
              onChange={(e) => actions.setAbility(e.target.value)}
              className="flex-1 h-9 bg-inset border border-line rounded-xl px-3 text-xs font-bold text-ink-2 outline-none focus:ring-2 focus:ring-accent/20"
            >
              {config.abilities.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
            <select
              value={config.nature}
              onChange={(e) => actions.setNature(e.target.value)}
              className="flex-1 h-9 bg-inset border border-line rounded-xl px-3 text-xs font-bold text-ink-2 outline-none focus:ring-2 focus:ring-accent/20"
            >
              {NATURES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!hideTypeOverride && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-black text-ink-3 uppercase tracking-widest">Manual type override</label>
            <input
              type="checkbox"
              checked={config.isTypeOverridden}
              onChange={actions.toggleTypeOverride}
              className="w-3.5 h-3.5 rounded border-line-2 text-accent focus:ring-accent"
            />
          </div>
          {config.isTypeOverridden && (
            <div className="flex gap-2">
              <select
                value={config.type1 || ''}
                onChange={(e) => actions.setType(1, e.target.value)}
                className="flex-1 h-9 bg-field-soft border border-field-line rounded-xl px-3 text-xs font-bold text-field outline-none"
              >
                {Object.keys(TYPE_IDS).map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
              <select
                value={config.type2 || 'none'}
                onChange={(e) => actions.setType(2, e.target.value === 'none' ? null : e.target.value)}
                className="flex-1 h-9 bg-field-soft border border-field-line rounded-xl px-3 text-xs font-bold text-field outline-none"
              >
                <option value="none">NONE</option>
                {Object.keys(TYPE_IDS).map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
