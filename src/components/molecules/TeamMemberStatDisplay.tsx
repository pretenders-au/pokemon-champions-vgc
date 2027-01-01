import React from 'react';
import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { championsHP, championsStat } from '@/features/pokemon/utils/champions-stats';
import { natureMultiplier } from '@/features/pokemon/utils/pokemon-natures';
import { isOverSpBudget, SP_TOTAL } from '@/features/pokemon/utils/sp-ev-converter';
import { STATS } from '@/features/pokemon/utils/stats';

const TeamMemberStatDisplay: React.FC<{ config: PokemonConfig }> = ({ config }) => {
  const totalSp = STATS.reduce((sum, s) => sum + config[s.spKey], 0);

  return (
    <div className="bg-card rounded-xl border border-line p-2">
      <div className="grid grid-cols-4 gap-2 text-[8px] font-black text-ink-4 uppercase tracking-widest pb-1 border-b border-line mb-1">
        <div className="col-span-1 text-left">Stat</div>
        <div className="col-span-1 text-center">Base</div>
        <div className="col-span-1 text-center">SP</div>
        <div className="col-span-1 text-right">Total</div>
      </div>
      <div className="space-y-0.5">
        {STATS.map(({ key, label, baseKey, spKey }) => {
          const base = config[baseKey];
          const sp = config[spKey];
          const nature = natureMultiplier(config.nature, key);
          return (
            <div key={key} className="grid grid-cols-4 gap-2 items-center py-1 border-b border-line last:border-0 text-[10px]">
              <div className="col-span-1 font-black text-ink-4 uppercase tracking-tighter">{label}</div>
              <div className="col-span-1 text-center font-bold text-ink-3">{base}</div>
              <div className="col-span-1 text-center font-bold text-accent">{sp}</div>
              <div className={`col-span-1 text-right font-black ${nature > 1 ? 'text-danger' : nature < 1 ? 'text-accent' : 'text-ink-1'}`}>
                {key === 'hp' ? championsHP(base, sp) : championsStat(base, sp, nature)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between items-center pt-2 border-t border-line mt-1">
        <span className="text-[8px] font-black text-ink-4 uppercase tracking-tighter">Total SP</span>
        <span className={`text-[10px] font-black ${isOverSpBudget(totalSp) ? 'text-danger' : 'text-accent'}`}>
          {totalSp} / {SP_TOTAL}
        </span>
      </div>
    </div>
  );
};

export default TeamMemberStatDisplay;
