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
