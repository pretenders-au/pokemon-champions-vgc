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
