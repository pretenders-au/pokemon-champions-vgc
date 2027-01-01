// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import CropStep from './CropStep';

describe('CropStep resize handles and move drag', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  function setup() {
    const { container } = render(
      <CropStep blob={new Blob(['x'])} onCropped={vi.fn()} onCancel={vi.fn()} />,
    );
    const img = container.querySelector('img')!;
    Object.defineProperty(img, 'clientWidth', { value: 200 });
    Object.defineProperty(img, 'clientHeight', { value: 100 });
    fireEvent.load(img);
    const stage = img.parentElement!;
    const boxEl = stage.querySelector('.cursor-move') as HTMLDivElement;
    boxEl.setPointerCapture = vi.fn();
    boxEl.releasePointerCapture = vi.fn();
    stage.releasePointerCapture = vi.fn();
    const handles = Array.from(boxEl.children) as HTMLDivElement[];
    handles.forEach((h) => {
      h.setPointerCapture = vi.fn();
      h.releasePointerCapture = vi.fn();
    });
    return { stage, boxEl, handles };
  }

  it('moves the crop box and resizes each corner (nw, ne, sw, se) with the expected sign', () => {
    const { stage, boxEl, handles } = setup();
    // Initial default: right 40% => x=120, y=0, w=80, h=100
    expect(boxEl.style.left).toBe('120px');
    expect(boxEl.style.width).toBe('80px');

    // Move left by 20px
    fireEvent.pointerDown(boxEl, { clientX: 150, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 130, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(stage, { pointerId: 1 });
    expect(boxEl.style.left).toBe('100px');
    expect(boxEl.style.width).toBe('80px');

    // NW handle (index 0): drag (+10, +10) => x=110, y=10, w=70, h=90
    fireEvent.pointerDown(handles[0], { clientX: 100, clientY: 0, pointerId: 2 });
    fireEvent.pointerMove(stage, { clientX: 110, clientY: 10, pointerId: 2 });
    fireEvent.pointerUp(stage, { pointerId: 2 });
    expect([boxEl.style.left, boxEl.style.top, boxEl.style.width, boxEl.style.height]).toEqual(['110px', '10px', '70px', '90px']);

    // NE handle (index 1): drag (+10, +10) => x=110, y=20, w=80, h=80
    fireEvent.pointerDown(handles[1], { clientX: 180, clientY: 10, pointerId: 3 });
    fireEvent.pointerMove(stage, { clientX: 190, clientY: 20, pointerId: 3 });
    fireEvent.pointerUp(stage, { pointerId: 3 });
    expect([boxEl.style.left, boxEl.style.top, boxEl.style.width, boxEl.style.height]).toEqual(['110px', '20px', '80px', '80px']);

    // SW handle (index 2): drag (-10, -10) => x=100, y=20, w=90, h=70
    fireEvent.pointerDown(handles[2], { clientX: 110, clientY: 100, pointerId: 4 });
    fireEvent.pointerMove(stage, { clientX: 100, clientY: 90, pointerId: 4 });
    fireEvent.pointerUp(stage, { pointerId: 4 });
    expect([boxEl.style.left, boxEl.style.top, boxEl.style.width, boxEl.style.height]).toEqual(['100px', '20px', '90px', '70px']);

    // SE handle (index 3): drag (-20, -10) => x=100, y=20, w=70, h=60
    fireEvent.pointerDown(handles[3], { clientX: 190, clientY: 90, pointerId: 5 });
    fireEvent.pointerMove(stage, { clientX: 170, clientY: 80, pointerId: 5 });
    fireEvent.pointerUp(stage, { pointerId: 5 });
    expect([boxEl.style.left, boxEl.style.top, boxEl.style.width, boxEl.style.height]).toEqual(['100px', '20px', '70px', '60px']);
  });
});
