// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import { initialPokemonState, type BuildEditor, type PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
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

describe('each control edits its own part of the build', () => {
  const pokemonList = [
    { id: 681, nameEn: 'Aegislash (Shield)', identifier: 'aegislash', type1: 'steel', type2: 'ghost' },
    { id: 727, nameEn: 'Incineroar', identifier: 'incineroar', type1: 'fire', type2: 'dark' },
  ] as PokemonBaseStats[];
  const moveList = [{ id: 1, nameEn: 'Fake Out', typeId: 1, damageClassId: 2 }] as MoveData[];
  const build: PokemonConfig = {
    ...initialPokemonState, selectedId: 681, type1: 'steel', type2: 'ghost', form: 'Blade', spHp: 32, spAtk: 20, nature: 'Adamant (+ATK, -SPA)',
    abilities: ['Stance Change', 'No Guard'], activeAbility: 'No Guard', item: 'Life Orb', moves: [moveList[0], null, null, null],
  };
  const setup = (config: Partial<PokemonConfig> = {}, props: Partial<React.ComponentProps<typeof PokemonConfigForm>> = {}, without: (keyof BuildEditor)[] = []) => {
    Element.prototype.scrollIntoView = vi.fn();
    const all = ['selectPokemon', 'selectPreset', 'importShowdown', 'loadConfig', 'setSp', 'setNature', 'toggleNature', 'setStage', 'setMove',
      'clearMove', 'setAbility', 'setItem', 'setType', 'toggleTypeOverride', 'toggleAegislashForm', 'resetStats'] as const;
    const actions = Object.fromEntries(all.filter((name) => !without.includes(name)).map((name) => [name, vi.fn()])) as unknown as Record<keyof BuildEditor, ReturnType<typeof vi.fn>>;
    render(<PokemonConfigForm config={{ ...build, ...config }} pokemonList={pokemonList} moveList={moveList} actions={actions} {...props} />);
    /** The calls so far, by control, without the click event that a plain button hands on. */
    const calls = () => Object.fromEntries(Object.entries(actions).filter(([, fn]) => fn.mock.calls.length)
      .map(([name, fn]) => [name, fn.mock.calls.map((args) => args.filter((arg) => !arg?.nativeEvent))]));
    return calls;
  };

  it('Pokémon, item and moves', () => {
    const calls = setup();
    fireEvent.change(screen.getByPlaceholderText('Aegislash (Shield) (Blade)'), { target: { value: 'inci' } });
    fireEvent.click(screen.getByText('Incineroar'));
    fireEvent.change(screen.getByPlaceholderText('Life Orb'), { target: { value: 'choice b' } });
    fireEvent.click(screen.getByText('Choice Band'));
    fireEvent.click(screen.getByText('Clear'));
    fireEvent.change(screen.getAllByPlaceholderText('Search Move...')[1], { target: { value: 'fake' } });
    fireEvent.click(screen.getByText('Pwr: --'));
    fireEvent.click(document.querySelector('.hover\\:bg-danger-soft')!);
    expect(calls()).toEqual({
      selectPokemon: [[pokemonList[1]]], setItem: [['Choice Band'], [null]], setMove: [[2, moveList[0]]], clearMove: [[0]],
    });
  });

  it('ability, nature and the stance of Aegislash', () => {
    const calls = setup();
    const [ability, nature] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    expect([ability.value, nature.value, nature.options.length]).toEqual(['No Guard', 'Adamant (+ATK, -SPA)', 25]);
    fireEvent.change(ability, { target: { value: 'Stance Change' } });
    fireEvent.change(nature, { target: { value: 'Hardy' } });
    fireEvent.click(screen.getByText('Stance: Blade'));
    expect(calls()).toEqual({ setAbility: [['Stance Change']], setNature: [['Hardy']], toggleAegislashForm: [[]] });
  });

  it('no stance button for another Pokémon, nor where the host has none', () => {
    setup({ selectedId: 727 });
    setup({}, {}, ['toggleAegislashForm']);
    expect(screen.queryByText(/Stance:/)).toBeNull();
  });

  it('types, once they are overridden', () => {
    const calls = setup({ isTypeOverridden: true });
    fireEvent.click(screen.getByRole('checkbox'));
    const [, , type1, type2] = screen.getAllByRole('combobox') as HTMLSelectElement[];
    expect([type1.value, type2.value]).toEqual(['steel', 'ghost']);
    fireEvent.change(type1, { target: { value: 'fire' } });
    fireEvent.change(type2, { target: { value: 'none' } });
    expect(calls()).toEqual({ toggleTypeOverride: [[]], setType: [[1, 'fire'], [2, null]] });
  });

  it('has no type override where the host hides it', () => {
    setup({ isTypeOverridden: true }, { hideTypeOverride: true });
    expect(screen.queryByText('Manual type override')).toBeNull();
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
  });

  it('SP of every stat, by slider and by number, in SP and in EVs', () => {
    const calls = setup();
    const sliders = screen.getAllByRole('slider');
    sliders.forEach((slider, i) => fireEvent.change(slider, { target: { value: String(i + 1) } }));
    const numbers = screen.getAllByRole('spinbutton');
    for (const value of ['99', '-3', '']) fireEvent.change(numbers[1], { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'SP/EV' }));
    expect((numbers[1] as HTMLInputElement).value).toBe('156');
    fireEvent.change(numbers[1], { target: { value: '999' } });
    fireEvent.change(sliders[5], { target: { value: '252' } });
    expect(calls()).toEqual({ setSp: [
      ['spHp', 1], ['spAtk', 2], ['spDef', 3], ['spSpa', 4], ['spSpd', 5], ['spSpe', 6],
      ['spAtk', 32], ['spAtk', 0], ['spAtk', 0], ['spAtk', 32], ['spSpe', 32],
    ] });
  });

  it('SP within the 66 of a team, until that limit is clicked away', () => {
    const calls = setup({}, { enforceSpLimit: true }); // 52 spent
    const speed = screen.getAllByRole('slider')[5];
    fireEvent.change(speed, { target: { value: '32' } });
    fireEvent.click(screen.getByText('Total SP Used (Max 66)'));
    fireEvent.change(speed, { target: { value: '32' } });
    expect(calls()).toEqual({ setSp: [['spSpe', 14], ['spSpe', 32]] });
  });

  it('nature and stages by stat, and the numbers that follow from them', () => {
    const calls = setup({ baseAtk: 50 }, { stages: { atk: 1, def: -2, spa: 0, spd: 0, spe: 0 } });
    const row = (label: string) => screen.getByText(label, { selector: '.col-span-2' }).parentElement!;
    const press = (label: string, n: number) => fireEvent.click(within(row(label)).getAllByRole('button')[n]);
    [0, 1, 2, 3].forEach((n) => press('Atk', n)); // nature + and -, stage - and +
    press('Spe', 3);
    fireEvent.click(screen.getByText('Reset Stats'));
    expect(calls()).toEqual({ toggleNature: [['atk', '+'], ['atk', '-']], setStage: [['atk', 0], ['atk', 2], ['spe', 1]], resetStats: [[]] });
    expect(within(row('HP')).queryAllByRole('button')).toHaveLength(0);
    expect(['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'].map((label) => row(label).lastElementChild!.textContent)).toEqual(['207', '148', '60', '108', '120', '120']);
  });

  it('a preset, which then says it was applied', () => {
    vi.useFakeTimers();
    const calls = setup({ selectedId: 727 });
    fireEvent.click(screen.getByText('Incineroar (Sitrus Berry)'));
    expect(calls()).toMatchObject({ selectPreset: [[{ id: 'incineroar-sitrus' }]] });
    expect(screen.getByText('Applied')).toBeTruthy();
    vi.useRealTimers();
  });

  it('offers only what the host can do', () => {
    setup({}, { title: 'Attacker' }, ['importShowdown', 'loadConfig', 'resetStats', 'setStage']);
    expect(screen.getByText('SELECT ATTACKER')).toBeTruthy();
    for (const text of ['Import', 'Export', 'Teams', 'Reset Stats']) expect(screen.queryByText(text)).toBeNull();
  });
});
