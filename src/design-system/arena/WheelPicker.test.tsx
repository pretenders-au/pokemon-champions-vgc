// @vitest-environment jsdom
import { render, screen, fireEvent, act } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { WheelPicker, RANK_OPTIONS, SP_OPTIONS } from './WheelPicker';

const ROW = 28; // must match WheelPicker's row height

// Drive the wheel the way a flick settles: set the scroll offset, fire scroll,
// then let the settle timer fire so it emits exactly once.
function flickTo(el: HTMLElement, index: number) {
  el.scrollTop = index * ROW;
  fireEvent.scroll(el);
  act(() => { vi.advanceTimersByTime(150); });
}

it('emits the settled index once when a flick comes to rest', () => {
  vi.useFakeTimers();
  const onChange = vi.fn();
  render(<WheelPicker label="Spe rank" options={RANK_OPTIONS} index={6} onChange={onChange} />);
  const wheel = screen.getByLabelText('Spe rank') as HTMLElement;

  flickTo(wheel, 9);                 // RANK_OPTIONS index 9 = stage +3
  vi.useRealTimers();

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(9);
});

it('does not re-emit when scrolled back to the current index', () => {
  vi.useFakeTimers();
  const onChange = vi.fn();
  render(<WheelPicker label="Spe rank" options={RANK_OPTIONS} index={6} onChange={onChange} />);
  const wheel = screen.getByLabelText('Spe rank') as HTMLElement;

  flickTo(wheel, 6);                 // same as current — no change
  vi.useRealTimers();

  expect(onChange).not.toHaveBeenCalled();
});

it('opens on its initial non-zero value and avoids writing scrollTop when starting at 0', () => {
  const scrollTopSetter = vi.spyOn(Element.prototype, 'scrollTop', 'set');
  try {
    const { rerender } = render(<WheelPicker label="HP SP" options={SP_OPTIONS} index={0} onChange={vi.fn()} />);
    const zeroWheel = screen.getByLabelText('HP SP') as HTMLElement;
    expect(zeroWheel.scrollTop).toBe(0);
    expect(zeroWheel.getAttribute('aria-valuetext')).toBe('0');
    expect(scrollTopSetter).not.toHaveBeenCalled();

    rerender(<WheelPicker label="HP SP" options={SP_OPTIONS} index={16} onChange={vi.fn()} />);
    expect(zeroWheel.scrollTop).toBe(16 * ROW);
    expect(zeroWheel.getAttribute('aria-valuetext')).toBe('16');

    rerender(<WheelPicker label="HP SP" options={SP_OPTIONS} index={0} onChange={vi.fn()} />);
    expect(zeroWheel.scrollTop).toBe(0);
    expect(zeroWheel.getAttribute('aria-valuetext')).toBe('0');

    render(<WheelPicker label="Atk SP" options={SP_OPTIONS} index={12} onChange={vi.fn()} />);
    const nonZeroWheel = screen.getByLabelText('Atk SP') as HTMLElement;
    expect(nonZeroWheel.scrollTop).toBe(12 * ROW);
    expect(nonZeroWheel.getAttribute('aria-valuetext')).toBe('12');
  } finally {
    scrollTopSetter.mockRestore();
  }
});
