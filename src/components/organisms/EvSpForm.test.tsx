// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import EvSpForm from './EvSpForm';

const spread = { hp: 252, atk: 4, def: 0, spa: 0, spd: 0, spe: 12 };
const setup = () => {
  const onSpreadChange = vi.fn();
  const onReset = vi.fn();
  render(<EvSpForm spread={spread} onSpreadChange={onSpreadChange} onReset={onReset} totalEvs={268} totalSp={20} />);
  const set = (input: HTMLElement, value: string) => {
    onSpreadChange.mockClear();
    fireEvent.change(input, { target: { value } });
    return onSpreadChange.mock.calls[0]?.[0];
  };
  return { set, onReset, numbers: screen.getAllByRole('spinbutton'), sliders: screen.getAllByRole('slider') };
};

it('shows each stat in EVs and in SP, and the totals', () => {
  const { numbers } = setup();
  expect(['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'].every((label) => screen.getByText(label))).toBe(true);
  expect(numbers.map((n) => (n as HTMLInputElement).value)).toEqual(['252', '32', '4', '1', '0', '0', '0', '0', '0', '0', '12', '2']);
  expect(screen.getByText('Total EVs: 268 / 510')).toBeTruthy();
  expect(screen.getByText('53%')).toBeTruthy();
  expect(screen.getByText('Total SP Generated: 20 / 66')).toBeTruthy();
});

it('takes EVs between 0 and 252, by number or slider', () => {
  const { set, numbers, sliders } = setup();
  expect(set(numbers[2], '100')).toEqual({ ...spread, atk: 100 });
  expect(set(numbers[2], '999')).toEqual({ ...spread, atk: 252 });
  expect(set(numbers[2], '-4')).toEqual({ ...spread, atk: 0 });
  expect(set(numbers[2], '')).toEqual({ ...spread, atk: 0 });
  expect(set(sliders[5], '200')).toEqual({ ...spread, spe: 200 });
  expect([...numbers.slice(0, 1), sliders[0]].map((i) => ['min', 'max', 'step'].map((a) => i.getAttribute(a)))).toEqual(Array(2).fill(['0', '252', '4']));
});

it('takes SP between 0 and 32 as the EVs they stand for, and nothing from an emptied box', () => {
  const { set, numbers } = setup();
  expect(set(numbers[3], '2')).toEqual({ ...spread, atk: 12 });
  expect(set(numbers[3], '99')).toEqual({ ...spread, atk: 252 });
  expect(set(numbers[3], '-1')).toEqual({ ...spread, atk: 0 });
  expect(set(numbers[3], '')).toBeUndefined();
});

it('resets', () => {
  const { onReset } = setup();
  fireEvent.click(screen.getByText('Reset All'));
  expect(onReset).toHaveBeenCalledOnce();
});
