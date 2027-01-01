import React, { useState } from 'react';
import { WEATHERS, TERRAINS, type CalcState, type CalcAction } from '@/features/damage-calculator/hooks/useCalculatorState';
import { Chip, Sheet } from '@/design-system/arena';

const AURAS: { key: 'isFairyAura' | 'isDarkAura' | 'isAuraBreak'; label: string }[] = [
  { key: 'isFairyAura', label: 'Fairy Aura' },
  { key: 'isDarkAura', label: 'Dark Aura' },
  { key: 'isAuraBreak', label: 'Aura Break' },
];
const TITLES = { weather: 'Weather', terrain: 'Terrain', auras: 'Auras' };

/** ArenaBattlefieldRow — compact field-condition row for the landscape calculator center column. */
export function ArenaBattlefieldRow({ state, dispatch }: { state: CalcState; dispatch: React.Dispatch<CalcAction> }) {
  const [picker, setPicker] = useState<keyof typeof TITLES | null>(null);
  const anyAura = state.isFairyAura || state.isDarkAura || state.isAuraBreak;
  const pick = (action: CalcAction) => {
    dispatch(action);
    setPicker(null);
  };

  return (
    <div>
      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>
        BATTLEFIELD
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Chip tone="field" active={state.weather !== 'None'} onClick={() => setPicker('weather')}>
          {state.weather === 'None' ? '☀ Weather' : state.weather}
        </Chip>
        <Chip tone="accent" active={state.terrain !== 'None'} onClick={() => setPicker('terrain')}>
          {state.terrain === 'None' ? 'Terrain' : state.terrain}
        </Chip>
        <Chip tone="accent" active={state.isTrickRoom} onClick={() => dispatch({ type: 'TOGGLE_TRICK_ROOM' })}>
          Trick Room
        </Chip>
        <Chip tone="accent" active={state.isGravity} onClick={() => dispatch({ type: 'TOGGLE_GRAVITY' })}>
          Gravity
        </Chip>
        <Chip tone="accent" active={anyAura} onClick={() => setPicker('auras')}>
          Auras
        </Chip>
      </div>

      <Sheet open={picker !== null} onClose={() => setPicker(null)} title={picker ? TITLES[picker] : undefined}>
        {picker && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {picker === 'weather' && WEATHERS.map((w) => (
              <Chip key={w} tone="field" active={state.weather === w} onClick={() => pick({ type: 'SET_WEATHER', payload: w })}>{w}</Chip>
            ))}
            {picker === 'terrain' && TERRAINS.map((t) => (
              <Chip key={t} tone="accent" active={state.terrain === t} onClick={() => pick({ type: 'SET_TERRAIN', payload: t })}>{t}</Chip>
            ))}
            {/* Auras are independent toggles (multiple can be on), so the sheet stays open. */}
            {picker === 'auras' && AURAS.map((a) => (
              <Chip key={a.key} tone="accent" active={state[a.key]} onClick={() => dispatch({ type: 'TOGGLE_FIELD_AURA', payload: a.key })}>{a.label}</Chip>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  );
}
