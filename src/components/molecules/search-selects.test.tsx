// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ItemSearchSelect from './ItemSearchSelect';
import MoveSearchSelect, { type MoveData } from './MoveSearchSelect';
import PokemonSearchSelect, { type PokemonBaseStats } from './PokemonSearchSelect';

const scrolledTo: (string | null)[] = [];
beforeEach(() => {
  scrolledTo.length = 0;
  Element.prototype.scrollIntoView = function (this: Element, options) { // jsdom has none
    expect(options).toEqual({ block: 'nearest' });
    scrolledTo.push(this.textContent);
  };
});

const pokemonList = [
  { id: 445, identifier: 'garchomp', nameEn: 'Garchomp', nameZh: '烈咬陸鯊' },
  { id: 10058, identifier: 'garchomp-mega', nameEn: 'Mega Garchomp', nameZh: null },
  { id: 444, identifier: 'gabite', nameEn: 'Gabite', nameZh: '尖牙陸鯊' },
] as PokemonBaseStats[];
const moveList = [
  { id: 1, nameEn: 'Ice Beam', nameZh: '冰凍光束', damageClassId: 3, power: 90 },
  { id: 2, nameEn: 'Ice Punch', nameZh: '冰凍拳', damageClassId: 2, power: 75 },
  { id: 3, nameEn: 'Icy Wind', nameZh: null, damageClassId: 3, power: null },
] as MoveData[];

const box = () => screen.getByRole('textbox') as HTMLInputElement;
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const press = (key: string) => fireEvent.keyDown(box(), { key });
/** What the list shows, row by row, and which row is lit. */
const rows = () => screen.queryAllByRole('button').filter((b) => b.className.includes('text-left'));
const texts = () => rows().map((r) => r.textContent);
const lit = () => rows().findIndex((r) => r.className.includes('bg-accent-soft'));
const outside = () => document.querySelector('.fixed.inset-0');

// What all three do. Each gets a box that finds at least three rows for its text.
describe.each([
  { name: 'Pokémon', text: 'ga', kept: '', open: (onSelect: () => void) => <PokemonSearchSelect label="" pokemonList={pokemonList} onSelect={onSelect} /> },
  { name: 'moves', text: 'ic', kept: 'Ice Punch', open: (onSelect: () => void) => <MoveSearchSelect label="" moveList={moveList} onSelect={onSelect} /> },
  { name: 'items', text: 'choice', kept: '', open: (onSelect: () => void) => <ItemSearchSelect label="" selectedItem={null} onSelect={onSelect} /> },
])('the search for $name', ({ text, kept, open }) => {
  const setup = () => {
    const onSelect = vi.fn();
    render(open(onSelect));
    fireEvent.focus(box());
    type(text);
    return onSelect;
  };

  it('lights the first row, and the arrows go round in both directions', () => {
    setup();
    expect(rows()).toHaveLength(3);
    const seen = [lit()];
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) { expect(press(key)).toBe(false); seen.push(lit()); }
    expect(seen).toEqual([0, 1, 2, 0, 2, 1]);
  });

  it('scrolls to the lit row when that changes', () => {
    setup();
    scrolledTo.length = 0;
    press('ArrowDown');
    expect(scrolledTo).toEqual([texts()[1]]);
    fireEvent.mouseEnter(rows()[1]); // lit already
    expect(scrolledTo).toHaveLength(1);
  });

  it('takes the lit row on Enter, closes, and leaves the right text in the box', () => {
    const onSelect = setup();
    press('ArrowDown');
    expect(press('Enter')).toBe(false);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(rows()).toHaveLength(0);
    expect(outside()).toBeNull();
    expect(box().value).toBe(kept);
  });

  it('takes the row that is clicked, closes, and leaves the same text', () => {
    const onSelect = setup();
    fireEvent.mouseEnter(rows()[1]);
    expect(lit()).toBe(1);
    fireEvent.click(rows()[1]);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(rows()).toHaveLength(0);
    expect(box().value).toBe(kept);
  });

  it('closes on Escape and keeps the text, and typing opens it again at the top', () => {
    const onSelect = setup();
    press('ArrowDown');
    press('Escape');
    expect(rows()).toHaveLength(0);
    expect(box().value).toBe(text);
    expect(press('Enter')).toBe(true); // closed: the key is left alone
    type(text.slice(0, -1));
    expect(lit()).toBe(0);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes on a click outside and keeps the text, and focus opens it again on the same row', () => {
    setup();
    press('ArrowDown');
    fireEvent.click(outside()!);
    expect(rows()).toHaveLength(0);
    expect(outside()).toBeNull();
    expect(box().value).toBe(text);
    fireEvent.focus(box());
    expect(lit()).toBe(1);
  });

  it('shows no list when nothing is found, and leaves the keys alone', () => {
    const onSelect = setup();
    type('zzzz');
    expect(rows()).toHaveLength(0);
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter']) expect(press(key)).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps the lit row when its host renders again', () => {
    const view = render(open(vi.fn()));
    fireEvent.focus(box());
    type(text);
    press('ArrowDown');
    view.rerender(open(vi.fn()));
    expect(lit()).toBe(1);
  });
});

describe('PokemonSearchSelect', () => {
  it('finds by English and Chinese name and by identifier, whatever the case', () => {
    const onSelect = vi.fn();
    render(<PokemonSearchSelect label="Add Pokémon" pokemonList={pokemonList} onSelect={onSelect} />);
    expect(screen.getByText('Add Pokémon')).toBeTruthy();
    fireEvent.focus(box());
    expect(rows()).toHaveLength(0); // nothing typed
    type('陸鯊');
    expect(texts()).toEqual(['Garchomp烈咬陸鯊', 'Gabite尖牙陸鯊']);
    type('garchomp-MEGA');
    expect(texts()).toEqual(['Mega Garchomp']);
    press('Enter');
    expect(onSelect).toHaveBeenCalledWith(pokemonList[1]);
  });

  it('shows the chosen one in the empty box, in the accent colour until something is typed', () => {
    render(<PokemonSearchSelect label="" pokemonList={pokemonList} selectedPokemonName="Gabite" onSelect={vi.fn()} />);
    expect(box().placeholder).toBe('Gabite');
    expect(box().className).toContain('text-accent');
    type('g');
    expect(box().className).toContain('text-ink-1');
  });

  it('stops at 50, and follows a new list', () => {
    const many = Array.from({ length: 60 }, (_, id) => ({ id, identifier: `mon-${id}`, nameEn: `Mon ${id}`, nameZh: null })) as PokemonBaseStats[];
    const view = render(<PokemonSearchSelect label="" pokemonList={many} onSelect={vi.fn()} />);
    type('mon');
    expect(rows()).toHaveLength(50);
    press('ArrowDown');
    view.rerender(<PokemonSearchSelect label="" pokemonList={many.slice(0, 2)} onSelect={vi.fn()} />);
    expect(texts()).toEqual(['Mon 0', 'Mon 1']);
    expect(lit()).toBe(0);
  });
});

describe('MoveSearchSelect', () => {
  it('shows name, class and power, and finds by Chinese name', () => {
    const onSelect = vi.fn();
    render(<MoveSearchSelect label="" moveList={moveList} onSelect={onSelect} />);
    expect(box().placeholder).toBe('Search Move...');
    fireEvent.focus(box());
    expect(rows()).toHaveLength(0);
    type('IC');
    expect(texts()).toEqual(['Ice Beam冰凍光束SpecialPwr: 90', 'Ice Punch冰凍拳PhysicalPwr: 75', 'Icy WindSpecialPwr: --']);
    type('冰凍拳');
    fireEvent.click(rows()[0]);
    expect(onSelect).toHaveBeenCalledWith(moveList[1]);
    fireEvent.focus(box()); // the text it kept finds it again
    expect(texts()).toEqual(['Ice Punch冰凍拳PhysicalPwr: 75']);
  });

  it('stops at 15', () => {
    render(<MoveSearchSelect label="" moveList={Array.from({ length: 20 }, (_, id) => ({ ...moveList[0], id }))} onSelect={vi.fn()} />);
    type('ice');
    expect(rows()).toHaveLength(15);
  });
});

describe('ItemSearchSelect', () => {
  const POPULAR = ['Choice Band', 'Choice Specs', 'Choice Scarf', 'Life Orb', 'Assault Vest', 'Focus Sash', 'Leftovers', 'Sitrus Berry', 'Booster Energy'];

  it('offers the popular items before anything is typed, and then all of them in order', () => {
    const onSelect = vi.fn();
    render(<ItemSearchSelect label="" selectedItem={null} onSelect={onSelect} />);
    expect(box().placeholder).toBe('Search Item...');
    expect(rows()).toHaveLength(0);
    fireEvent.focus(box());
    expect(texts()).toEqual(POPULAR);
    expect(scrolledTo).toEqual([]); // opening it does not move the page
    type('CHOICE');
    expect(texts()).toEqual(['Choice Band', 'Choice Scarf', 'Choice Specs']);
    fireEvent.click(rows()[1]);
    expect(onSelect).toHaveBeenCalledWith('Choice Scarf');
    type('e');
    expect(rows()).toHaveLength(50);
  });

  it('clears the item and the text, and stays as open as it was', () => {
    const onSelect = vi.fn();
    render(<ItemSearchSelect label="HOLD ITEM" selectedItem="Life Orb" onSelect={onSelect} />);
    expect(screen.getByText('HOLD ITEM')).toBeTruthy();
    expect(box().placeholder).toBe('Life Orb');
    expect(box().className).toContain('text-accent');
    type('choice');
    expect(box().className).toContain('text-accent');
    fireEvent.click(screen.getByText('Clear'));
    expect(onSelect).toHaveBeenCalledWith(null);
    expect(box().value).toBe('');
    expect(texts()).toEqual(POPULAR);
  });

  it('has nothing to clear without an item', () => {
    render(<ItemSearchSelect label="HOLD ITEM" selectedItem={null} onSelect={vi.fn()} />);
    expect(screen.queryByText('Clear')).toBeNull();
  });
});
