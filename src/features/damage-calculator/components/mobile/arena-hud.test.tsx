// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ArenaHud } from './ArenaHud';
import { initialSide, initialState } from '@/features/damage-calculator/hooks/useCalculatorState';

const side = { ...initialSide, selectedId: 1 };
const state = { ...initialState, p1: side, p2: side };
const results = [{ minPercent: 62, maxPercent: 74, minDamage: 10, maxDamage: 12, moveName: 'Tackle' } as any];

const hudProps = {
  state,
  dir: 'p1' as const,
  onSwap: () => {},
  p1Results: results,
  p2Results: results,
  nameOf: () => 'Bulbasaur',
};

describe('ArenaHud lines', () => {
  it('name the move and the matchup, and nothing else while nothing is set', () => {
    render(<ArenaHud {...hudProps} />);
    expect(screen.getByText('Tackle')).toBeTruthy();
    expect(screen.getByText('vs').parentElement!.textContent).toBe('Bulbasaur vs Bulbasaur');
  });

  it('name what is set on the field too: its controls are far below', () => {
    render(<ArenaHud {...hudProps} state={{ ...state, weather: 'Rain', terrain: 'Psychic', isSpreadTarget: false, isDarkAura: true, isGravity: true }} />);
    expect(screen.getByText('Tackle · 1 target · Rain · Psychic terrain · Dark aura · Gravity')).toBeTruthy();
  });

  it('name overridden types, and Always crit for the attacker only', () => {
    const set = { ...side, isTypeOverridden: true, moves: [{ nameEn: 'Tackle' }, null, null, null] as never, movesForceCrit: [true, false, false, false] };
    render(<ArenaHud {...hudProps} state={{ ...state, p1: set, p2: set }} />);
    expect(screen.getByText('vs').parentElement!.textContent).toBe('Bulbasaur · Types overridden · Always crit vs Bulbasaur · Types overridden');
  });

  it('give the HP in whole percent, also when it was typed in points', () => {
    render(<ArenaHud {...hudProps} state={{ ...state, p2: { ...side, hpPercent: (88 / 175) * 100 } }} />);
    expect(screen.getByText('vs').parentElement!.textContent).toBe('Bulbasaur vs Bulbasaur · HP 50%');
  });
});

describe('ArenaHud roll bar', () => {
  it('renders a roll bar when there is an active result', () => {
    const { container } = render(<ArenaHud {...hudProps} />);
    expect(container.querySelector('[data-testid="hud-roll-bar"]')).toBeTruthy();
  });

  it('does not render a roll bar when there is no active result', () => {
    const emptyProps = { ...hudProps, p1Results: [null], p2Results: [null] };
    const { container } = render(<ArenaHud {...emptyProps} />);
    expect(container.querySelector('[data-testid="hud-roll-bar"]')).toBeNull();
  });
});
