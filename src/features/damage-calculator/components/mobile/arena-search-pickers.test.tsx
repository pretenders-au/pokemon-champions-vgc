// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ArenaItemPicker } from './ArenaItemPicker';
import { ArenaPokemonPicker } from './ArenaPokemonPicker';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';

const names = () => screen.getAllByRole('button').map((b) => b.textContent);
const search = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } });

describe('ArenaItemPicker', () => {
  it('offers "No item" and the popular ones, marks the one held, and searches all', () => {
    const onSelect = vi.fn();
    render(<ArenaItemPicker selectedItem="Life Orb" onSelect={onSelect} />);
    expect(names()).toEqual(['—No item', 'Choice Band', 'Choice Specs', 'Choice Scarf', 'Life Orb', 'Assault Vest', 'Focus Sash', 'Leftovers', 'Sitrus Berry', 'Booster Energy']);
    expect(screen.getByText('Life Orb').closest('button')!.style.background).toBe('var(--accent-soft)');
    expect(screen.getByText('No item').closest('button')!.style.background).toBe('var(--surface-inset)');

    search(' CHOICE ');
    expect(names()).toEqual(['—No item', 'Choice Band', 'Choice Scarf', 'Choice Specs']);
    fireEvent.click(screen.getByText('Choice Scarf'));
    expect(onSelect).toHaveBeenLastCalledWith('Choice Scarf');
    fireEvent.click(screen.getByText('No item'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('says when it shows only the first hundred, and nothing more when none is found', () => {
    render(<ArenaItemPicker selectedItem={null} onSelect={vi.fn()} />);
    search('e');
    expect(names().length).toBe(101);
    expect(screen.getByText(/^Showing 100 of \d+ — keep typing to narrow\.$/)).toBeTruthy();
    search('zzz');
    expect(names()).toEqual(['—No item']);
    expect(screen.queryByText(/Showing|found/)).toBeNull();
  });
});

describe('ArenaPokemonPicker', () => {
  const mon = (id: number, nameEn: string, nameZh: string | null, type1: string, type2: string | null) => ({ id, nameEn, nameZh, type1, type2 }) as PokemonBaseStats;
  const charizard = mon(6, 'Charizard', '噴火龍', 'fire', 'flying');
  const pokemonList = [charizard, mon(25, 'Pikachu', '皮卡丘', 'electric', null), mon(26, 'Raichu', null, 'electric', null)];

  it('finds by either name, and says when there is none', () => {
    const onSelect = vi.fn();
    render(<ArenaPokemonPicker pokemonList={pokemonList} onSelect={onSelect} />);
    expect(screen.getAllByRole('button').length).toBe(3);
    search(' CHU');
    expect(screen.getAllByRole('button').length).toBe(2);
    search('噴火');
    fireEvent.click(screen.getByText('Charizard'));
    expect(onSelect).toHaveBeenCalledWith(charizard);
    search('zzz');
    expect(screen.getByText('No Pokémon found.')).toBeTruthy();
  });

  it('says when it shows only the first hundred', () => {
    render(<ArenaPokemonPicker pokemonList={Array.from({ length: 101 }, (_, i) => mon(i + 1, `Mon ${i + 1}`, null, 'normal', null))} onSelect={vi.fn()} />);
    expect(screen.getAllByRole('button').length).toBe(100);
    expect(screen.getByText('Showing 100 of 101 — keep typing to narrow.')).toBeTruthy();
  });
});

describe.each([
  ['Search item', (autoFocus?: boolean) => <ArenaItemPicker selectedItem={null} onSelect={vi.fn()} autoFocus={autoFocus} />],
  ['Search Pokémon', (autoFocus?: boolean) => <ArenaPokemonPicker pokemonList={[]} onSelect={vi.fn()} autoFocus={autoFocus} />],
])('the "%s" box', (placeholder, picker) => {
  it('is ready to type in, unless asked not to, and shows a ring while it is', () => {
    const { unmount } = render(picker());
    const box = screen.getByPlaceholderText(placeholder);
    expect(document.activeElement).toBe(box);
    expect(box.style.boxShadow).toBe('0 0 0 3px var(--accent-soft)');
    fireEvent.blur(box);
    expect(box.style.boxShadow).toBe('none');
    unmount();

    render(picker(false));
    expect(document.activeElement).toBe(document.body);
  });
});
