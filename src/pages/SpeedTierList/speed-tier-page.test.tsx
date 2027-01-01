// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/hooks/useViewportMode', () => ({ useViewportMode: () => 'desktop' }));
vi.mock('@/features/formats/FormatContext', () => ({ useFormat: () => ({ format: 'Regulation M-B' }) }));
vi.mock('@/db/repositories/pokemon.repo', () => {
  const mon = (id: number, name: string, nameZh: string | null, baseSpeed: number) =>
    ({ id, name, nameZh, baseSpeed, maxPlus: baseSpeed + 65, maxNeutral: baseSpeed + 52, uninvested: baseSpeed + 20, minMinus: baseSpeed + 7 });
  return { pokemonRepository: {
    getSpeedTiers: async () => [mon(445, 'Garchomp', '烈咬陸鯊', 102), mon(6, 'Charizard', null, 100), mon(34, 'Ninetales', null, 100)],
    getPokemonById: async (id: number) => ({ id, identifier: 'x', nameEn: `Detail of ${id}`, nameZh: '烈', type1: 'fire', type2: null, baseHp: 51, baseAttack: 300, baseDefense: 1, baseSpAtk: 2, baseSpDef: 3, baseSpeed: 4 }),
    getForms: async () => [{ id: 6, name: 'Charizard' }, { id: 10034, name: 'Mega Charizard X' }],
  } };
});

import SpeedTierPage from './index';

it('shows the Pokémon by speed with their benchmarks, and the one that is clicked', async () => {
  render(<SpeedTierPage />);
  expect(await screen.findByText('Regulation M-B Speed Tiers')).toBeTruthy();
  const tiers = screen.getAllByText(/^Base \d/).map((header) => header.parentElement!.parentElement!.textContent);
  expect(tiers).toEqual(['Base 102Garchomp烈咬陸鯊Max+167Max154Min-109', 'Base 100CharizardMax+165Max152Min-107NinetalesMax+165Max152Min-107']);

  fireEvent.click(screen.getByText('Charizard'));
  expect(await screen.findByText('Detail of 6')).toBeTruthy();
  const bar = (label: string) => screen.getByText(label, { selector: 'section *' }).parentElement!.parentElement!;
  expect(bar('HP').textContent).toBe('HP51');
  expect([bar('HP'), bar('Atk')].map((b) => b.querySelector<HTMLElement>('[style]')!.style.width)).toEqual(['20%', '100%']);

  fireEvent.click(screen.getByText('Mega Charizard X'));
  expect(await screen.findByText('Detail of 10034')).toBeTruthy();
  fireEvent.click(document.querySelector('.backdrop-blur-sm')!);
  expect(screen.queryByText('Detail of 10034')).toBeNull();
});
