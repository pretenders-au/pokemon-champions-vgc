// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LazyView, NotFound } from './LazyView';

vi.mock('@/pages/NotFound', () => { throw new Error('404'); });

describe('LazyView', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('says so when a view cannot be fetched, and shows the next view the user goes to', async () => {
    const { rerender } = render(<LazyView resetKey="/teams"><NotFound /></LazyView>);
    expect((await screen.findByRole('alert')).textContent).toContain("Couldn't load this view.");
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();

    rerender(<LazyView resetKey="/"><p>calculator</p></LazyView>);
    expect(screen.getByText('calculator')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
