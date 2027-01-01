// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import { initialPokemonState, type BuildEditor } from '@/features/pokemon/hooks/usePokemonEditor';
import { parseShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { resolveSetWith } from '@/features/pokemon/utils/showdown-import';

vi.mock('@/features/calculator/components/TeamImportSelector', () => ({ TeamImportSelector: () => null }));

import PokemonConfigForm from './PokemonConfigForm';

it.each(['Shield', 'Blade'])('exports Aegislash in its %s Forme as text that Import reads', (form) => {
  const aegislash = { id: 681, nameEn: 'Aegislash (Shield)', type1: 'steel', type2: 'ghost' } as PokemonBaseStats;
  render(
    <PokemonConfigForm
      config={{ ...initialPokemonState, selectedId: 681, form }} pokemonList={[aegislash]} moveList={[]}
      actions={{ importShowdown: vi.fn() } as unknown as BuildEditor}
    />
  );
  fireEvent.click(screen.getByText('Export'));
  const text = (screen.getByDisplayValue(/ Nature/) as HTMLTextAreaElement).value;
  expect(resolveSetWith(parseShowdownSet(text)!, [aegislash], [], null).resolved?.pokemon.id).toBe(681);
});
