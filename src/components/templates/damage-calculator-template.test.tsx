// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DamageCalculatorTemplate from './DamageCalculatorTemplate';

describe('the "Spread moves" switch on the large layout', () => {
  it.each([[true, '2 targets', '1 target'], [false, '1 target', '2 targets']])('when it is %s, %s is on and %s changes it', (isSpreadTarget, on, other) => {
    const onSpreadTargetChange = vi.fn();
    render(
      <DamageCalculatorTemplate
        attackerPanel={null} defenderPanel={null} resultsPanel={null}
        isSpreadTarget={isSpreadTarget} onSpreadTargetChange={onSpreadTargetChange}
        activeWeather="None" onWeatherChange={vi.fn()} activeTerrain="None" onTerrainChange={vi.fn()}
        isFairyAura={false} isDarkAura={false} isAuraBreak={false} onToggleFieldAura={vi.fn()} isGravity={false} onToggleGravity={vi.fn()}
      />
    );
    expect(screen.getByText(on).className).toContain('text-accent');
    expect(screen.getByText(other).className).not.toContain('text-accent');
    fireEvent.click(screen.getByText(other));
    expect(onSpreadTargetChange).toHaveBeenCalledWith(!isSpreadTarget);
  });
});

describe('the field conditions on the large layout', () => {
  const on = 'px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all bg-field-soft text-field border border-field-line';
  const off = 'px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all text-ink-3 hover:text-ink-1';
  const props = {
    attackerPanel: null, defenderPanel: null, resultsPanel: null, isSpreadTarget: true, onSpreadTargetChange: vi.fn(),
    activeWeather: 'None', onWeatherChange: vi.fn(), activeTerrain: 'None', onTerrainChange: vi.fn(),
    isFairyAura: false, isDarkAura: false, isAuraBreak: false, onToggleFieldAura: vi.fn(), isGravity: false, onToggleGravity: vi.fn(),
  } as const;
  /** The buttons beside a label, each with whether it is lit. */
  const group = (label: string) => [...screen.getByText(label).nextElementSibling!.querySelectorAll('button')];
  const lit = (label: string) => group(label).map((b) => {
    const classes = b.className.trim().split(/\s+/).join(' ');
    expect([on, off]).toContain(classes);
    return `${b.textContent}${classes === on ? '*' : ''}`;
  });

  it('lights what is set, in the order it is listed', () => {
    const { rerender } = render(<DamageCalculatorTemplate {...props} />);
    expect(lit('Field Weather')).toEqual(['None*', 'Sun', 'Rain', 'Sandstorm', 'Snow']);
    expect(lit('Field Auras')).toEqual(['Fairy', 'Dark', 'Break']);
    expect(lit('Field Terrain')).toEqual(['None*', 'Electric', 'Grassy', 'Misty', 'Psychic']);
    expect(lit('Field Gravity')).toEqual(['Active']);
    rerender(<DamageCalculatorTemplate {...props} activeWeather="Rain" activeTerrain="Misty" isDarkAura isAuraBreak isGravity />);
    expect(lit('Field Weather')).toEqual(['None', 'Sun', 'Rain*', 'Sandstorm', 'Snow']);
    expect(lit('Field Auras')).toEqual(['Fairy', 'Dark*', 'Break*']);
    expect(lit('Field Terrain')).toEqual(['None', 'Electric', 'Grassy', 'Misty*', 'Psychic']);
    expect(lit('Field Gravity')).toEqual(['Active*']);
  });

  it('reports each click', () => {
    render(<DamageCalculatorTemplate {...props} />);
    for (const label of ['Field Weather', 'Field Auras', 'Field Terrain', 'Field Gravity']) group(label).forEach((b) => fireEvent.click(b));
    expect(props.onWeatherChange.mock.calls.flat()).toEqual(['None', 'Sun', 'Rain', 'Sandstorm', 'Snow']);
    expect(props.onToggleFieldAura.mock.calls.flat()).toEqual(['isFairyAura', 'isDarkAura', 'isAuraBreak']);
    expect(props.onTerrainChange.mock.calls.flat()).toEqual(['None', 'Electric', 'Grassy', 'Misty', 'Psychic']);
    expect(props.onToggleGravity).toHaveBeenCalledTimes(1);
  });
});
