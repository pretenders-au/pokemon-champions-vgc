// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DamageCalculatorTemplate from './DamageCalculatorTemplate';
import { initialState } from '@/features/damage-calculator/hooks/useCalculatorState';

describe('the "Spread moves" switch on the large layout', () => {
  it.each([[true, '2 targets', '1 target'], [false, '1 target', '2 targets']])('when it is %s, %s is on and %s changes it', (isSpreadTarget, on, other) => {
    const dispatch = vi.fn();
    render(<DamageCalculatorTemplate attackerPanel={null} defenderPanel={null} resultsPanel={null} state={{ ...initialState, isSpreadTarget }} dispatch={dispatch} />);
    expect(screen.getByText(on).className).toContain('text-accent');
    expect(screen.getByText(other).className).not.toContain('text-accent');
    fireEvent.click(screen.getByText(other));
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SPREAD_TARGET', payload: !isSpreadTarget });
  });
});

describe('the field conditions on the large layout', () => {
  const on = 'px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all bg-field-soft text-field border border-field-line';
  const off = 'px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all text-ink-3 hover:text-ink-1';
  const show = (dispatch = vi.fn()) => (state: Partial<typeof initialState> = {}) =>
    <DamageCalculatorTemplate attackerPanel={null} defenderPanel={null} resultsPanel={null} state={{ ...initialState, ...state }} dispatch={dispatch} />;
  /** The buttons beside a label, each with whether it is lit. */
  const group = (label: string) => [...screen.getByText(label).nextElementSibling!.querySelectorAll('button')];
  const lit = (label: string) => group(label).map((b) => {
    const classes = b.className.trim().split(/\s+/).join(' ');
    expect([on, off]).toContain(classes);
    return `${b.textContent}${classes === on ? '*' : ''}`;
  });

  it('lights what is set, in the order it is listed', () => {
    const { rerender } = render(show()());
    expect(lit('Field Weather')).toEqual(['None*', 'Sun', 'Rain', 'Sandstorm', 'Snow']);
    expect(lit('Field Auras')).toEqual(['Fairy', 'Dark', 'Break']);
    expect(lit('Field Terrain')).toEqual(['None*', 'Electric', 'Grassy', 'Misty', 'Psychic']);
    expect(lit('Field Gravity')).toEqual(['Active']);
    rerender(show()({ weather: 'Rain', terrain: 'Misty', isDarkAura: true, isAuraBreak: true, isGravity: true }));
    expect(lit('Field Weather')).toEqual(['None', 'Sun', 'Rain*', 'Sandstorm', 'Snow']);
    expect(lit('Field Auras')).toEqual(['Fairy', 'Dark*', 'Break*']);
    expect(lit('Field Terrain')).toEqual(['None', 'Electric', 'Grassy', 'Misty*', 'Psychic']);
    expect(lit('Field Gravity')).toEqual(['Active*']);
  });

  it('reports each click', () => {
    const dispatch = vi.fn();
    render(show(dispatch)());
    const sent = (label: string) => {
      dispatch.mockClear();
      group(label).forEach((b) => fireEvent.click(b));
      return dispatch.mock.calls.flat();
    };
    expect(sent('Field Weather')).toEqual(['None', 'Sun', 'Rain', 'Sandstorm', 'Snow'].map((payload) => ({ type: 'SET_WEATHER', payload })));
    expect(sent('Field Auras')).toEqual(['isFairyAura', 'isDarkAura', 'isAuraBreak'].map((payload) => ({ type: 'TOGGLE_FIELD_AURA', payload })));
    expect(sent('Field Terrain')).toEqual(['None', 'Electric', 'Grassy', 'Misty', 'Psychic'].map((payload) => ({ type: 'SET_TERRAIN', payload })));
    expect(sent('Field Gravity')).toEqual([{ type: 'TOGGLE_GRAVITY' }]);
  });
});
