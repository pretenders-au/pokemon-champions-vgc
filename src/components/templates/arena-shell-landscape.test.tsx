// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import ArenaShell from './ArenaShell';

vi.mock('@/features/formats/FormatContext', () => ({
  useFormat: () => ({ format: 'Reg M-B', setFormat: vi.fn(), availableFormats: ['Reg M-B'] }),
}));

describe('ArenaShell landscape', () => {
  // ponytail: jsdom has no matchMedia; ThemeToggle (rendered by ArenaShell) needs it.
  // Same stub pattern as src/design-system/arena/theme-toggle.test.tsx.
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

  it('portrait (default) renders app bar title and bottom tab labels', () => {
    render(<MemoryRouter initialEntries={['/']}><ArenaShell /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Calculator' })).toBeTruthy(); // AppBar title
    expect(screen.getByText('Teams')).toBeTruthy(); // TabBar label
  });

  it.each([
    ['/', 'Calculator', 'Calculator'],
    ['/teams/new', 'Teams', 'Teams'],
    ['/ev-converter', 'EV / SP', 'EV/SP'],
    ['/speed-tiers', 'Speed tiers', 'Speed tiers'],
    ['/scan', 'Calculator', 'Calculator'],
  ])('%s has its title and tab, and every tab opens its page', (path, title, tab) => {
    const Path = () => <output>{useLocation().pathname}</output>;
    render(<MemoryRouter initialEntries={[path]}><ArenaShell /><Path /></MemoryRouter>);
    expect(screen.getByRole('heading').textContent).toBe(title);
    const tabs = within(screen.getByRole('navigation')).getAllByRole('button');
    expect(tabs.filter((b) => b.style.color === 'var(--accent)').map((b) => b.textContent)).toEqual([tab]);
    expect(tabs.map((b) => { fireEvent.click(b); return screen.getByRole('status').textContent; }))
      .toEqual(['/', '/teams', '/ev-converter', '/speed-tiers']);
  });

  it('landscape renders the nav rail instead of app bar + tab bar', () => {
    render(<MemoryRouter initialEntries={['/']}><ArenaShell landscape /></MemoryRouter>);
    expect(screen.getByLabelText('Primary')).toBeTruthy(); // NavRail
    expect(screen.getByLabelText('Teams')).toBeTruthy(); // rail icon button
    expect(screen.queryByText('Teams')).toBeNull(); // no TabBar text label
    expect(screen.queryByRole('heading', { name: 'Calculator' })).toBeNull(); // no AppBar title
    expect(screen.getByText('M-B')).toBeTruthy(); // compact RegPill in rail
  });

  it('pads the content region for the island-aware right inset', () => {
    const markup = renderToStaticMarkup(<MemoryRouter initialEntries={['/']}><ArenaShell landscape /></MemoryRouter>);
    expect(markup).toContain('padding-right:var(--safe-right)');
  });

  it('opens the landscape regulation menu beside the inset rail', () => {
    render(<MemoryRouter initialEntries={['/']}><ArenaShell landscape /></MemoryRouter>);

    fireEvent.click(screen.getByText('M-B'));

    const menu = screen.getByRole('menu', { name: 'Regulation' });
    expect(menu.style.left).toContain('64px');
    expect(menu.style.left).toContain('--safe-left');
    expect(menu.style.bottom).toContain('10px');
    expect(menu.style.bottom).toContain('safe-area-inset-bottom');
  });
});
