// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useCalculatorActions } from './useCalculatorActions';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';

// Mock getDb to avoid DB dependency in tests
vi.mock('@/db', () => ({
  getDb: async () => ({
    abilities: [{ id: 144, nameEn: 'Regenerator', nameZh: '再生力' }, { id: 34, nameEn: 'Chlorophyll', nameZh: '葉綠素' }],
    pokemonAbilities: [{ pokemonId: 591, abilityId: 144, slot: 1 }, { pokemonId: 591, abilityId: 34, slot: 2 }],
  }),
}));

describe('useCalculatorActions - handleImportShowdown with fuzzy matches', () => {
  const mockPokemonList = [
    { id: 591, nameEn: 'Amoonguss', nameZh: '敗露球菇', baseHp: 114, type1: 'Grass', type2: 'Poison', baseAttack: 85, baseDefense: 70, baseSpAtk: 85, baseSpDef: 80, baseSpeed: 30 }
  ];
  const mockMoveList = [
    { id: 1, nameEn: 'Spore', nameZh: '蘑菇孢子' },
    { id: 2, nameEn: 'Rage Powder', nameZh: '愤怒粉' }
  ];

  let alertSpy: any;

  beforeEach(() => {
    alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('correctly maps fuzzy species, ability, items, and moves and returns corrections', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);

    const set: ParsedShowdownSet = {
      species: 'Amoongus', // fuzzy typo
      ability: 'Regeneratr', // fuzzy typo
      item: 'Rocky Helmt', // fuzzy typo
      nature: 'Bold',
      evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spor', 'Rage Powdr'] // fuzzy typos
    };

    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent');

    const corrections = await actions.handleImportShowdown('p1', set);

    expect(corrections).toContain('Pokémon: Amoongus ➔ Amoonguss');
    expect(corrections).toContain('Ability: Regeneratr ➔ Regenerator');
    expect(corrections).toContain('Item: Rocky Helmt ➔ Rocky Helmet');
    expect(corrections).toContain('Move: Spor ➔ Spore');
    expect(corrections).toContain('Move: Rage Powdr ➔ Rage Powder');

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'IMPORT_SHOWDOWN_SET',
      payload: expect.objectContaining({
        pokemon: expect.objectContaining({ id: 591, nameEn: 'Amoonguss' }),
        set: expect.objectContaining({
          species: 'Amoonguss',
          ability: 'Regenerator',
          item: 'Rocky Helmet'
        })
      })
    }));

    expect(dispatchEventSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    dispatchEventSpy.mockRestore();
  });

  it('alerts and returns early if species match fails', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);
    const set: ParsedShowdownSet = {
      species: 'UnknownPoke',
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await actions.handleImportShowdown('p1', set);
    expect(alertSpy).toHaveBeenCalledWith('Could not find Pokémon matching "UnknownPoke"');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('alerts and returns early if ability match fails', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);
    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Huge Power', // not in Amoonguss's ability list
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await actions.handleImportShowdown('p1', set);
    expect(alertSpy).toHaveBeenCalledWith('Could not find Ability matching "Huge Power"');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('alerts and returns early if item match fails', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);
    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Regenerator',
      item: 'Fake Item Name Here',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Spore']
    };

    await actions.handleImportShowdown('p1', set);
    expect(alertSpy).toHaveBeenCalledWith('Could not find Item matching "Fake Item Name Here"');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('alerts and returns early if move match fails', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);
    const set: ParsedShowdownSet = {
      species: 'Amoonguss',
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      nature: 'Bold',
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['Fake Move Name']
    };

    await actions.handleImportShowdown('p1', set);
    expect(alertSpy).toHaveBeenCalledWith('Could not find Move matching "Fake Move Name"');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('correctly imports Chinese/bilingual set, resolves Chinese terms, logs corrections, and updates state', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, mockPokemonList, mockMoveList);

    const set: ParsedShowdownSet = {
      species: '敗露球菇',
      ability: '再生力',
      item: '凹凸頭盔',
      nature: 'Bold',
      evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: ['蘑菇孢子', '愤怒粉']
    };

    const dispatchEventSpy = vi.spyOn(window, 'dispatchEvent');

    const corrections = await actions.handleImportShowdown('p1', set);

    expect(corrections).toContain('Ability: 再生力 ➔ Regenerator');
    expect(corrections).toContain('Item: 凹凸頭盔 ➔ Rocky Helmet');

    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'IMPORT_SHOWDOWN_SET',
      payload: expect.objectContaining({
        pokemon: expect.objectContaining({ id: 591, nameEn: 'Amoonguss' }),
        set: expect.objectContaining({
          species: 'Amoonguss',
          ability: 'Regenerator',
          item: 'Rocky Helmet'
        })
      })
    }));

    expect(dispatchEventSpy).toHaveBeenCalledWith(expect.any(CustomEvent));
    dispatchEventSpy.mockRestore();
  });
});

describe('calculator species and build loaders', () => {
  const pokemon = { id: 591, nameEn: 'Amoonguss' };
  const move = { id: 1, nameEn: 'Spore' };
  const abilities = ['Regenerator', 'Chlorophyll'];

  it.each([
    ['handleSelectPokemon', 'SELECT_POKEMON'],
    ['handleSwapForm', 'SWAP_FORM'],
  ] as const)('%s dispatches the species before reloading its abilities', async (method, type) => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, [pokemon], [move]);
    const pending = actions[method]('p2', pokemon);
    expect(dispatch.mock.calls).toEqual([[{ type, payload: { side: 'p2', pokemon } }]]);
    await pending;
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: 'SET_ABILITIES', payload: { side: 'p2', abilities } });
  });

  it('resolves preset and team moves in slot order, pads to four, and ignores missing species', async () => {
    const dispatch = vi.fn();
    const actions = useCalculatorActions(dispatch, [pokemon], [move]);
    const preset = { pokemonName: 'Amoonguss', moves: ['Missing', 'Spore'] };
    const config = { selectedId: 591, moves: [null, { nameEn: 'Spore' }, { nameEn: 'Missing' }, null, move] };
    await actions.handleSelectPreset('p1', preset);
    await actions.handleLoadConfig('p2', config);
    await actions.handleSelectPreset('p1', { ...preset, pokemonName: 'Missing' });
    await actions.handleLoadConfig('p2', { ...config, selectedId: 0 });
    const loaded = { pokemon, abilities, movesData: [null, move, null, null] };
    expect(dispatch.mock.calls).toEqual([
      [{ type: 'APPLY_PRESET', payload: { ...loaded, side: 'p1', preset } }],
      [{ type: 'LOAD_CONFIG', payload: { ...loaded, side: 'p2', config } }],
    ]);
  });
});
