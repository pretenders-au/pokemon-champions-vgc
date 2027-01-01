// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SpeedTierPage from './index';

let viewportMode: 'arena' | 'arena-landscape' | 'desktop' = 'arena';

vi.mock('@/hooks/useViewportMode', () => ({
  useViewportMode: () => viewportMode,
}));

vi.mock('@/features/formats/FormatContext', () => ({
  useFormat: () => ({ format: 'Regulation M-D', formats: ['Regulation M-D'], setFormat: vi.fn() }),
}));

const getSpeedTiers = vi.fn();
const getPokemonById = vi.fn();
const getForms = vi.fn();

vi.mock('@/db/repositories/pokemon.repo', () => ({
  pokemonRepository: {
    getSpeedTiers: (...args: unknown[]) => getSpeedTiers(...args),
    getPokemonById: (...args: unknown[]) => getPokemonById(...args),
    getForms: (...args: unknown[]) => getForms(...args),
  },
}));

const SPEED_ROWS = [
  { id: 1000, name: 'Gholdengo', nameZh: null, baseSpeed: 84, maxPlus: 149, maxNeutral: 136, uninvested: 104, minMinus: 93 },
  { id: 6, name: 'Charizard', nameZh: null, baseSpeed: 100, maxPlus: 167, maxNeutral: 152, uninvested: 120, minMinus: 108 },
  { id: 145, name: 'Zapdos', nameZh: null, baseSpeed: 100, maxPlus: 167, maxNeutral: 152, uninvested: 120, minMinus: 108 },
];

const CHARIZARD_DETAIL = {
  id: 6, nameEn: 'Charizard', nameZh: null, identifier: 'charizard',
  type1: 'Fire', type2: 'Flying',
  baseHp: 78, baseAttack: 84, baseDefense: 78, baseSpAtk: 109, baseSpDef: 85, baseSpeed: 100,
};

const MEGA_Y_DETAIL = {
  id: 10035, nameEn: 'Charizard (Mega Y)', nameZh: null, identifier: 'charizard-mega-y',
  type1: 'Fire', type2: 'Flying',
  baseHp: 78, baseAttack: 104, baseDefense: 78, baseSpAtk: 159, baseSpDef: 115, baseSpeed: 100,
};

beforeEach(() => {
  viewportMode = 'arena';
  getSpeedTiers.mockReset().mockResolvedValue(SPEED_ROWS);
  getPokemonById.mockReset().mockImplementation(async (id: number) => (id === 10035 ? MEGA_Y_DETAIL : CHARIZARD_DETAIL));
  getForms.mockReset().mockResolvedValue([
    { id: 6, name: 'Charizard' },
    { id: 10035, name: 'Charizard (Mega Y)' },
  ]);
});

describe('SpeedTierPage mobile layouts', () => {
  it('portrait renders tiers, opens detail sheet on member click, switches alternate form, and closes', async () => {
    render(<SpeedTierPage />);
    expect(await screen.findByText('Base 100')).toBeTruthy();
    expect(screen.getByText('×2')).toBeTruthy();
    expect(screen.getByText('250')).toBeTruthy(); // Scarf = floor(167 * 1.5)

    fireEvent.click(screen.getByRole('button', { name: /Charizard/ }));
    expect(await screen.findByText('Base speed 100')).toBeTruthy();
    expect(screen.getByText('ALTERNATE FORMS')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Charizard (Mega Y)' }));
    await waitFor(() => expect(getPokemonById).toHaveBeenCalledWith(10035));
    expect(await screen.findByText('159')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByText('Base speed 100')).toBeNull());
  });

  it('landscape renders header, tiers, and empty state', async () => {
    viewportMode = 'arena-landscape';
    const { unmount } = render(<SpeedTierPage />);
    expect(await screen.findByText('Speed tiers')).toBeTruthy();
    expect(screen.getByText('· Regulation M-D')).toBeTruthy();
    expect(screen.getByText('Base 100')).toBeTruthy();
    expect(screen.getByText('250')).toBeTruthy();
    unmount();

    getSpeedTiers.mockResolvedValueOnce([]);
    render(<SpeedTierPage />);
    expect(await screen.findByText('No speed data found for Regulation M-D.')).toBeTruthy();
  });
});
