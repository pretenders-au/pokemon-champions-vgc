import React from 'react';
import ProgressBar from '@/components/molecules/ProgressBar';
import { convertEvToSp, convertSpToEv, SP_TOTAL } from '@/features/pokemon/utils/sp-ev-converter';

export interface EvSpread {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

interface EvSpFormProps {
  spread: EvSpread;
  onSpreadChange: (spread: EvSpread) => void;
  onReset: () => void;
  totalEvs: number;
  totalSp: number;
}

const EvSpForm: React.FC<EvSpFormProps> = ({ 
  spread, 
  onSpreadChange, 
  onReset,
  totalEvs, 
  totalSp
}) => {
  const stats: { key: keyof EvSpread; label: string }[] = [
    { key: 'hp', label: 'HP' },
    { key: 'atk', label: 'Attack' },
    { key: 'def', label: 'Defense' },
    { key: 'spa', label: 'Sp. Atk' },
    { key: 'spd', label: 'Sp. Def' },
    { key: 'spe', label: 'Speed' },
  ];

  const handleStatChange = (key: keyof EvSpread, value: number) => {
    onSpreadChange({ ...spread, [key]: value });
  };

  return (
    <div className="bg-card border border-line rounded-xl p-6">
      <div className="space-y-2 divide-y divide-line">
        {stats.map(({ key, label }) => (
          <div key={key} className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg hover:bg-raise transition-colors">
            <span className="text-ink-1 font-semibold min-w-[100px]">
              {label}
            </span>

            <div className="flex flex-1 items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-ink-3 font-bold uppercase tracking-wider">EVs:</span>
                <input
                  type="number"
                  value={spread[key]}
                  onChange={(e) => handleStatChange(key, Math.max(0, Math.min(252, parseInt(e.target.value, 10) || 0)))}
                  min={0}
                  max={252}
                  step={4}
                  className="w-24 px-3 py-2 bg-inset border border-line-2 rounded-md focus:outline-none focus:ring-accent focus:border-accent text-ink-1 font-medium"
                />
              </div>

              <input
                type="range"
                value={spread[key]}
                onChange={(e) => handleStatChange(key, parseInt(e.target.value, 10))}
                min={0}
                max={252}
                step={4}
                className="h-2 bg-inset rounded-lg appearance-none cursor-pointer accent-accent flex-1 min-w-[100px]"
              />

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-xs text-accent font-bold uppercase tracking-wider">SP:</span>
                <input
                  type="number"
                  value={convertEvToSp(spread[key])}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) {
                      handleStatChange(key, convertSpToEv(Math.max(0, Math.min(32, val))));
                    }
                  }}
                  min={0}
                  max={32}
                  className="w-20 px-3 py-2 bg-accent-soft border border-accent-soft-line rounded-md focus:outline-none focus:ring-accent focus:border-accent text-accent font-bold text-center"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 pt-6 border-t border-line space-y-6">
        <ProgressBar 
          label="Total EVs" 
          current={totalEvs} 
          max={510} 
        />
        <ProgressBar
          label="Total SP Generated"
          current={totalSp}
          max={SP_TOTAL}
        />
        
        <div className="flex justify-center pt-4">
          <button
            onClick={onReset}
            className="px-8 py-2.5 bg-danger-soft text-danger border border-danger-line rounded-xl font-black uppercase tracking-widest text-xs hover:bg-danger-soft-hover hover:text-danger transition-all"
          >
            Reset All
          </button>
        </div>
      </div>
    </div>
  );
};

export default EvSpForm;
