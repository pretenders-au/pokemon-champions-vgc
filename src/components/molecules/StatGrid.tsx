import React, { useState } from 'react';
import { attackingAbilityMultiplier, calculateHP, calculateStat } from '@/features/damage-calculator/utils/damage-calc';
import { convertSpToEv, convertEvToSp, capSpToBudget, isOverSpBudget, SP_TOTAL } from '@/features/pokemon/utils/sp-ev-converter';
import { natureMultiplier } from '@/features/pokemon/utils/pokemon-natures';
import { STATS } from '@/features/pokemon/utils/stats';
import type { PokemonConfig, BuildEditor } from '@/features/pokemon/hooks/usePokemonEditor';

interface StatRowProps {
  stat: (typeof STATS)[number];
  config: PokemonConfig;
  actions: BuildEditor;
  stage: number;
  onSpChange: (val: number) => void;
  isEvMode: boolean;
}

const StatRow: React.FC<StatRowProps> = ({ stat, config, actions, stage, onSpChange, isEvMode }) => {
  const { key: statKey, label } = stat;
  const { toggleNature, setStage } = actions;
  const base = config[stat.baseKey];
  const sp = config[stat.spKey];
  const isHp = statKey === 'hp';
  const multiplier = natureMultiplier(config.nature, statKey);
  const isBoosted = multiplier > 1;
  const isHindered = multiplier < 1;
  
  const total = isHp
    ? calculateHP(base, sp)
    : calculateStat(base, sp, multiplier, stage, attackingAbilityMultiplier(config.activeAbility, statKey));

  return (
    <div className="grid grid-cols-12 gap-2 items-center py-1.5 border-b border-line last:border-0">
      {/* 1. Stat Label */}
      <div className="col-span-2 text-xs font-black text-ink-4 uppercase tracking-tighter">{label}</div>

      {/* 2. Base */}
      <div className="col-span-1 text-center text-sm font-bold text-ink-3">
        {base}
      </div>

      {/* 3. SP Slider */}
      <div className="col-span-3 px-1">
        <input
          type="range"
          min="0"
          max={isEvMode ? 252 : 32}
          step={isEvMode ? 4 : 1}
          value={isEvMode ? convertSpToEv(sp) : sp}
          onChange={(e) => onSpChange(isEvMode ? convertEvToSp(parseInt(e.target.value, 10)) : parseInt(e.target.value, 10))}
          className="w-full h-1 bg-inset rounded-lg appearance-none cursor-pointer accent-accent"
        />
      </div>

      {/* 4. SP Numeric Input */}
      <div className="col-span-1 flex justify-center">
        <input
          type="number"
          min="0"
          max={isEvMode ? 252 : 32}
          step={isEvMode ? 4 : 1}
          value={sp === 0 ? '' : (isEvMode ? convertSpToEv(sp) : sp)}
          placeholder="0"
          onChange={(e) => {
            const rawVal = parseInt(e.target.value, 10);
            if (isNaN(rawVal)) {
              onSpChange(0);
              return;
            }
            const val = Math.min(isEvMode ? 252 : 32, Math.max(0, rawVal));
            onSpChange(isEvMode ? convertEvToSp(val) : val);
          }}
          className="w-10 bg-card border border-line-2 text-center text-[11px] font-black text-accent rounded-lg py-1 outline-none focus:border-accent focus:ring-2 focus:ring-accent-soft transition-all appearance-none"
        />
      </div>

      {/* 5. Nature Buttons */}
      <div className="col-span-2 flex justify-center">
        {!isHp ? (
          <div className="flex gap-1">
            <button
              onClick={() => toggleNature(statKey, '+')}
              className={`w-5 h-5 flex items-center justify-center rounded-md text-[10px] font-black transition-all ${isBoosted ? 'bg-danger-soft text-danger border border-danger-line' : 'bg-inset text-ink-4 hover:bg-raise'}`}
            >
              +
            </button>
            <button
              onClick={() => toggleNature(statKey, '-')}
              className={`w-5 h-5 flex items-center justify-center rounded-md text-[10px] font-black transition-all ${isHindered ? 'bg-accent-soft text-accent border border-accent-soft-line' : 'bg-inset text-ink-4 hover:bg-raise'}`}
            >
              -
            </button>
          </div>
        ) : <div className="h-5" />}
      </div>

      {/* 6. Stage Controls */}
      <div className="col-span-2 flex justify-center">
        {!isHp && setStage ? (
          <div className="flex items-center bg-inset rounded-lg px-1 py-0.5 border border-line">
            <button
              onClick={() => setStage(statKey, stage - 1)}
              className="text-[10px] font-black text-ink-4 hover:text-accent px-1"
            >
              -
            </button>
            <span className={`text-[10px] font-black min-w-[14px] text-center ${stage > 0 ? 'text-safe' : stage < 0 ? 'text-danger' : 'text-ink-4'}`}>
              {stage !== 0 ? (stage > 0 ? `+${stage}` : stage) : ''}
            </span>
            <button
              onClick={() => setStage(statKey, stage + 1)}
              className="text-[10px] font-black text-ink-4 hover:text-safe px-1"
            >
              +
            </button>
          </div>
        ) : <div className="h-5" />}
      </div>

      {/* 7. Total */}
      <div className={`col-span-1 text-right text-base font-black ${isBoosted ? 'text-danger' : isHindered ? 'text-accent' : 'text-ink-1'}`}>
        {total}
      </div>
    </div>
  );
};

interface StatGridProps {
  config: PokemonConfig;
  actions: BuildEditor;
  stages?: Record<string, number>;
  enforceSpLimit: boolean;
}

const StatGrid: React.FC<StatGridProps> = ({ config, actions, stages, enforceSpLimit }) => {
  const [isEvMode, setIsEvMode] = useState(false);
  const [isLimitEnforced, setIsLimitEnforced] = useState(enforceSpLimit);

  const totalSp = STATS.reduce((sum, s) => sum + config[s.spKey], 0);
  const totalEv = STATS.reduce((sum, s) => sum + convertSpToEv(config[s.spKey]), 0);
  const isOverLimit = isLimitEnforced && isOverSpBudget(totalSp);

  return (
    <div className="space-y-1">
      {/* Header Row */}
      <div className="grid grid-cols-12 gap-2 text-[9px] font-black text-ink-4 uppercase tracking-widest pb-2 border-b border-line mb-2 items-center">
        <div className="col-span-2">Stat</div>
        <div className="col-span-1 text-center">Base</div>
        <div className="col-span-3 flex justify-center items-center">
          <button
            onClick={() => setIsEvMode(!isEvMode)}
            className="flex items-center gap-1 bg-inset hover:bg-raise px-2 py-0.5 rounded transition-colors border border-line-2"
          >
            <span className={isEvMode ? 'text-ink-4' : 'text-accent font-black'}>SP</span>
            <span className="text-ink-4">/</span>
            <span className={isEvMode ? 'text-accent font-black' : 'text-ink-4'}>EV</span>
          </button>
        </div>
        <div className="col-span-1 text-center"></div>
        <div className="col-span-2 text-center">Nature</div>
        <div className="col-span-2 text-center">Stage</div>
        <div className="col-span-1 text-right">Total</div>
      </div>
      
      <div className="space-y-1">
        {STATS.map((stat) => (
          <StatRow
            key={stat.key}
            stat={stat}
            config={config}
            actions={actions}
            stage={stages?.[stat.key] ?? 0}
            onSpChange={(val) => actions.setSp(stat.spKey, isLimitEnforced ? capSpToBudget(val, totalSp, config[stat.spKey]) : val)}
            isEvMode={isEvMode}
          />
        ))}
      </div>

      {/* Summary Footer */}
      <div className="flex justify-between items-center pt-3 border-t border-line mt-2">
        <div className="flex items-center gap-3">
          <span
            onClick={() => setIsLimitEnforced(!isLimitEnforced)}
            className={`text-[10px] font-black uppercase tracking-widest cursor-pointer transition-colors ${isLimitEnforced ? 'text-ink-4 hover:text-danger' : 'text-ink-4 hover:text-accent'}`}
            title={isLimitEnforced ? "Click to disable SP/EV limit" : `Click to enable SP/EV limit (Max ${SP_TOTAL}/508)`}
          >
            {isEvMode ? `Total EV Used ${isLimitEnforced ? '(Max 508)' : ''}` : `Total SP Used ${isLimitEnforced ? `(Max ${SP_TOTAL})` : ''}`}
          </span>
          {actions.resetStats && (
            <button
              onClick={actions.resetStats}
              className="text-[10px] font-black text-danger hover:text-danger uppercase tracking-widest bg-danger-soft hover:bg-danger-soft-hover px-2 py-1 rounded transition-colors"
            >
              Reset Stats
            </button>
          )}
        </div>
        <span
          onClick={() => setIsLimitEnforced(!isLimitEnforced)}
          className={`text-base font-black cursor-pointer transition-colors ${isOverLimit ? 'text-danger hover:text-danger' : 'text-accent hover:text-accent'}`}
          title={isLimitEnforced ? "Click to disable SP/EV limit" : `Click to enable SP/EV limit (Max ${SP_TOTAL}/508)`}
        >
          {isEvMode ? totalEv : totalSp} {isLimitEnforced && <span className="text-ink-4 font-bold">/ {isEvMode ? 508 : SP_TOTAL}</span>}
        </span>
      </div>
    </div>
  );
};

export default StatGrid;
