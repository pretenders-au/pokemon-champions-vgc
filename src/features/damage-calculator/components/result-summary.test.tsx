// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResultSummary } from './ResultSummary';
import { initialState } from '@/features/damage-calculator/hooks/useCalculatorState';

it('names what is set on each side beside its result: the controls are far below', () => {
  const results = [null, null, null, null];
  const summary = (state = initialState) =>
    <ResultSummary state={state} dispatch={vi.fn()} p1Results={results} p2Results={results} p1MaxHp={175} p2MaxHp={175} />;
  const { rerender } = render(summary());
  for (const label of ['Pokémon 1 Status', 'Pokémon 2 Status']) expect(screen.getByText(label)).toBeTruthy();

  rerender(summary({
    ...initialState,
    p1: { ...initialState.p1, isTailwind: true },
    p2: { ...initialState.p2, isReflect: true, hpPercent: (88 / 175) * 100 },
  }));
  expect(screen.getByText('Pokémon 1 Status · Tailwind')).toBeTruthy();
  expect(screen.getByText('Pokémon 2 Status · HP 50% · Reflect')).toBeTruthy();

  rerender(summary({ ...initialState, p2: { ...initialState.p2, isReflect: true }, weather: 'Rain', isSpreadTarget: false }));
  expect(screen.getByText('Pokémon 1 Status · 1 target · Rain')).toBeTruthy();
  expect(screen.getByText('Pokémon 2 Status · Reflect · 1 target · Rain')).toBeTruthy();
});
