// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePokemonEditor } from './usePokemonEditor';
import { parseShowdownSet } from '@/features/pokemon/utils/showdown-parser';

vi.mock('@/db/repositories/pokemon.repo', () => ({
  pokemonRepository: {
    getPokemonAbilities: async () => ['Sand Veil', 'Rough Skin'],
    getPokemonAbilitiesBilingual: async () => [{ nameEn: 'Sand Veil', nameZh: '沙隱' }, { nameEn: 'Rough Skin', nameZh: '鯊魚皮' }],
  },
}));
const pokemonList = [{ id: 445, nameEn: 'Garchomp', nameZh: '烈咬陸鯊' }] as never;
const moveList = [{ id: 1, nameEn: 'Dragon Claw', nameZh: '龍爪' }, { id: 2, nameEn: 'Earthquake', nameZh: '地震' }] as never;

/** The editor after one Showdown set was imported into it. */
const importing = async (text: string) => {
  const { result } = renderHook(() => usePokemonEditor());
  await act(async () => { await result.current.handleImportShowdown(parseShowdownSet(text)!, pokemonList, moveList); });
  return result.current.state;
};

describe('usePokemonEditor — Showdown import', () => {
  it('reads what every other import reads, and says what it assumed', async () => {
    const corrections = vi.fn();
    const onImported = (e: Event) => corrections((e as CustomEvent).detail.corrections);
    window.addEventListener('showdown-imported', onImported);
    expect(await importing('烈咬陸鯊 @ 生命寶珠\nAbility: 鯊魚皮\n固執 Nature\n- 龍爪\n- Earthquak')).toMatchObject({
      selectedId: 445, item: 'Life Orb', activeAbility: 'Rough Skin', nature: 'Adamant (+ATK, -SPA)',
      moves: [{ nameEn: 'Dragon Claw' }, { nameEn: 'Earthquake' }, null, null],
    });
    expect(corrections.mock.calls[0][0]).toContain('Move: Earthquak ➔ Earthquake');
    window.removeEventListener('showdown-imported', onImported);
  });

  it('names what it does not know and leaves the Pokémon as it was', async () => {
    vi.stubGlobal('alert', vi.fn());
    for (const [line, message] of [
      ['Adament Nature', 'Could not find Nature matching "Adament"'],
      ['- Nonsense Move', 'Could not find Move matching "Nonsense Move"'],
    ]) {
      expect(await importing(`Garchomp\n${line}`)).toMatchObject({ selectedId: null });
      expect(alert).toHaveBeenLastCalledWith(message);
    }
  });
});

it('edits the selected build and restores the saved HP and active slot', async () => {
  const { result } = renderHook(() => usePokemonEditor());
  const { editor, loadConfig } = result.current;
  const shield = { id: 681, type1: 'steel', type2: 'ghost', baseAttack: 50, baseDefense: 140 };
  await act(async () => { await editor.selectPokemon(shield); });
  expect(result.current.state).toMatchObject({ selectedId: 681, form: 'Shield', activeAbility: 'Sand Veil' });
  act(() => {
    editor.setSp('spAtk', 40);
    editor.setNature('Hardy');
    editor.toggleNature('atk', '+');
    editor.setItem('Life Orb');
    editor.setAbility('Rough Skin');
    editor.setMove(2, moveList[0]);
    editor.toggleTypeOverride();
    editor.setType(2, 'fire');
    editor.toggleAegislashForm!();
  });
  const edited = result.current.state;
  expect(edited).toMatchObject({
    spAtk: 32, nature: 'Adamant (+ATK, -SPA)', item: 'Life Orb', activeAbility: 'Rough Skin',
    activeMoveIndex: 2, moves: [null, null, moveList[0], null], isTypeOverridden: true,
    type2: 'fire', form: 'Blade',
  });
  expect(edited.baseAtk).toBe(140);
  act(() => {
    editor.clearMove(2);
    editor.resetStats!();
    editor.setNature('Hardy');
  });
  expect(result.current.state).toMatchObject({ spAtk: 0, nature: 'Hardy', moves: [null, null, null, null] });
  act(() => loadConfig({ ...edited, hpPercent: 35 }));
  expect(result.current.state).toEqual({ ...edited, hpPercent: 35 });
  expect(result.current.loadConfig).toBe(loadConfig);
});

it('applies a preset by species and move name, leaving unrecognized and unused slots empty', async () => {
  const { result } = renderHook(() => usePokemonEditor());
  const preset = {
    pokemonName: 'Garchomp', nature: 'Jolly', ability: 'Rough Skin', item: 'Life Orb',
    moves: ['Dragon Claw', 'Missing', 'Earthquake'], sp: { hp: 2, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 },
  };
  await act(async () => { await result.current.handleSelectPreset(preset, pokemonList, moveList); });
  expect(result.current.state).toMatchObject({
    selectedId: 445, nature: 'Jolly (+SPE, -SPA)', activeAbility: 'Rough Skin', item: 'Life Orb',
    moves: [moveList[0], null, moveList[1], null], activeMoveIndex: 0, spSpe: 32,
  });
});
