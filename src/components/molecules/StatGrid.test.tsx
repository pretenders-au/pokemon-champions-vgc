// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatGrid from './StatGrid';
import { initialPokemonState, type BuildEditor } from '@/features/pokemon/hooks/usePokemonEditor';

const totals = (activeAbility: string | null) => {
  const config = { ...initialPokemonState, baseHp: 101, baseAtk: 102, baseDef: 103, baseSpa: 104, baseSpd: 105, baseSpe: 106, activeAbility };
  const { unmount } = render(<StatGrid config={config} actions={{ toggleNature: vi.fn() } as unknown as BuildEditor} />);
  const rows = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'].map((label) => screen.getByText(label, { selector: '.col-span-2' }).parentElement!.textContent);
  unmount();
  return rows;
};

it('counts the abilities that raise Attack, and no other stat or ability', () => {
  const plain = totals(null);
  expect(plain[1]).toContain('122');
  for (const [ability, attack] of [['Huge Power', '244'], ['pure power', '244'], ['Guts', '183']]) {
    expect(totals(ability)).toEqual(plain.map((row, i) => (i === 1 ? row!.replace('122', attack) : row)));
  }
  for (const ability of ['Fur Coat', 'Defeatist', 'Levitate']) expect(totals(ability)).toEqual(plain);
});
