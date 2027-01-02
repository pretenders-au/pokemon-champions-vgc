import { describe, it, expect } from 'vitest';
import { convertSCtoTC, matchSpecies, matchMove, matchAbility, matchItem } from '@/features/pokemon/utils/showdown-matcher';

describe('showdown-matcher', () => {
  const mockPokemonList = [
    { id: 591, nameEn: 'Amoonguss', nameZh: '敗露球菇' },
    { id: 6, nameEn: 'Charizard', nameZh: '噴火龍' },
    { id: 10035, nameEn: 'Mega Charizard Y', nameZh: '超級噴火龍Y' },
    { id: 137, nameEn: 'Porygon2', nameZh: '3D龍II' }
  ];
  const mockMoveList = [
    { id: 1, nameEn: 'Spore', nameZh: '蘑菇孢子' },
    { id: 2, nameEn: 'U-turn', nameZh: '急速折返' }
  ];
  const mockAbilityNames = [
    'Regenerator',
    'Intimidate',
    '威嚇',
    '再生力',
    '黃金之軀'
  ];

  it('translates SC to TC', () => {
    expect(convertSCtoTC('败露球菇')).toBe('敗露球菇');
    expect(convertSCtoTC('喷火龙')).toBe('噴火龍');
  });

  it('matches species exactly and fuzzily in English', () => {
    const res = matchSpecies('Amoongus', mockPokemonList);
    expect(res).not.toBeNull();
    expect(res!.match.id).toBe(591);
    expect(res!.isFuzzy).toBe(true);
  });

  it('matches species exactly and fuzzily in Chinese (SC & TC)', () => {
    const res1 = matchSpecies('败露球菇', mockPokemonList);
    expect(res1!.match.id).toBe(591);
    expect(res1!.isFuzzy).toBe(false); // Exact match after SC->TC conversion

    const res2 = matchSpecies('败露菇', mockPokemonList);
    expect(res2!.match.id).toBe(591);
    expect(res2!.isFuzzy).toBe(true);
  });

  it('matches exact Megas without fuzzy flag', () => {
    const res = matchSpecies('超級噴火龍Y', mockPokemonList);
    expect(res!.match.id).toBe(10035);
    expect(res!.isFuzzy).toBe(false);
  });

  it('matches Megas correctly using regex rules in Chinese', () => {
    const res = matchSpecies('噴火龍-Mega-Y', mockPokemonList);
    expect(res!.match.id).toBe(10035);
    expect(res!.isFuzzy).toBe(true);
  });

  describe('a name the dex spells out further', () => {
    const dex = [
      { id: 10256, nameEn: 'Palafin (Hero)', nameZh: '海豚俠 (Hero)' },
      { id: 964, nameEn: 'Palafin (Zero)', nameZh: '海豚俠 (Zero)' },
      { id: 925, nameEn: 'Maushold (Family Of Four)', nameZh: '一家鼠 (Family Of Four)' },
      { id: 931, nameEn: 'Squawkabilly (Green Plumage)', nameZh: '怒鸚哥 (Green Plumage)' },
      { id: 10261, nameEn: 'Squawkabilly (Yellow Plumage)', nameZh: '怒鸚哥 (Yellow Plumage)' },
      { id: 666, nameEn: 'Vivillon', nameZh: '彩粉蝶' },
      { id: 711, nameEn: 'Gourgeist (Average)', nameZh: '南瓜怪人 (Average)' },
      { id: 670, nameEn: 'Floette', nameZh: '花葉蒂', identifier: 'floette-eternal' },
      { id: 658, nameEn: 'Greninja', nameZh: '甲賀忍蛙' },
      { id: 128, nameEn: 'Tauros', nameZh: '肯泰羅' },
      { id: 10322, nameEn: 'Tatsugiri (Curly Mega)', nameZh: '米立龍 (Curly Mega)' },
    ];
    const found = (query: string) => matchSpecies(query, dex)?.match.nameEn ?? null;

    it('is the default form when it names none', () => {
      expect(found('Palafin')).toBe('Palafin (Zero)');
      expect(found('海豚俠')).toBe('Palafin (Zero)');
      for (const name of ['Palafin', '海豚俠', 'Vivillon-Pokeball']) expect(matchSpecies(name, dex)!.isFuzzy).toBe(true); // to be told
    });

    it('is the species when its form only looks different', () => {
      expect(found('Maushold-Four')).toBe('Maushold (Family Of Four)');
      expect(found('Vivillon-Pokeball')).toBe('Vivillon');
      expect(found('Vivillon-High Plains')).toBe('Vivillon');
      expect(found('Squawkabilly-Yellow')).toBe('Squawkabilly (Yellow Plumage)');
    });

    it('is the plain row for a form that differs only in its ability', () => {
      expect(found('Greninja-Bond')).toBe('Greninja');
    });

    it('is the Eternal Floette, the one in Champions, with or without its form', () => {
      for (const name of ['Floette-Eternal', 'Floette']) expect(matchSpecies(name, dex)).toMatchObject({ isFuzzy: false, resolvedName: 'Floette' });
    });

    it('is nobody when the form has stats or types of its own', () => {
      for (const name of ['Gourgeist-Super', 'Greninja-Ash', 'Tauros-Paldea-Aqua', 'Vivillon-Mega']) expect(found(name)).toBeNull();
    });

    it('is exact when it is the dex name of a Mega', () => {
      expect(matchSpecies('Tatsugiri-Curly-Mega', dex)).toMatchObject({ isFuzzy: false, resolvedName: 'Tatsugiri (Curly Mega)' });
    });
  });

  it('does not take a Pokémon that is missing from the list for a typo of another one', () => {
    const list = [
      { id: 411, nameEn: 'Bastiodon', nameZh: '護城龍' },
      { id: 923, nameEn: 'Pawmot', nameZh: '巴布土撥' },
      { id: 474, nameEn: 'Porygon-Z', nameZh: '多邊獸Ｚ' },
      { id: 10239, nameEn: 'Hisuian Zoroark', nameZh: '洗翠的樣子 索羅亞克', identifier: 'zoroark-hisui' },
      { id: 10251, nameEn: 'Tauros (Paldea Aqua Breed)', nameZh: '肯泰羅', identifier: 'tauros-paldea-aqua-breed' },
    ];
    expect(matchSpecies('Gastrodon', list)).toBeNull();
    expect(matchSpecies('Pawmo', list)).toBeNull();
    expect(matchSpecies('Porygon', list)).toBeNull();
    expect(matchSpecies('Zorua-Hisui', list)).toBeNull();
    expect(matchSpecies('Bastiodn', list)!.match.nameEn).toBe('Bastiodon');
    expect(matchSpecies('Tauros-Paldea-Aqua', list)!.match.nameEn).toBe('Tauros (Paldea Aqua Breed)');
  });

  it('matches hybrid English/Chinese terms case-insensitively', () => {
    const res1 = matchSpecies('3D龍ii', mockPokemonList);
    expect(res1!.match.id).toBe(137);
    expect(res1!.isFuzzy).toBe(false);

    const res2 = matchSpecies('3d龍II', mockPokemonList);
    expect(res2!.match.id).toBe(137);
    expect(res2!.isFuzzy).toBe(false);
  });

  it('matches moves fuzzily', () => {
    const res = matchMove('Uturn', mockMoveList);
    expect(res!.match.nameEn).toBe('U-turn');
  });

  it('matches abilities exactly and fuzzily in English and Chinese', () => {
    const resExactEn = matchAbility('Regenerator', mockAbilityNames);
    expect(resExactEn!.match).toBe('Regenerator');
    expect(resExactEn!.isFuzzy).toBe(false);

    const resExactZh = matchAbility('威嚇', mockAbilityNames);
    expect(resExactZh!.match).toBe('威嚇');
    expect(resExactZh!.isFuzzy).toBe(false);

    const resFuzzyEn = matchAbility('regenratr', mockAbilityNames);
    expect(resFuzzyEn!.match).toBe('Regenerator');
    expect(resFuzzyEn!.isFuzzy).toBe(true);

    const resFuzzyZh = matchAbility('黃金軀', mockAbilityNames);
    expect(resFuzzyZh!.match).toBe('黃金之軀');
    expect(resFuzzyZh!.isFuzzy).toBe(true);
  });

  it('matches items exactly and fuzzily', () => {
    const resExact = matchItem('Choice Band');
    expect(resExact!.match).toBe('Choice Band');
    expect(resExact!.isFuzzy).toBe(false);

    // Exact normalized match is not fuzzy
    const resExactNorm = matchItem('choiceband');
    expect(resExactNorm!.match).toBe('Choice Band');
    expect(resExactNorm!.isFuzzy).toBe(false);

    // Typo match is fuzzy
    const resFuzzyTypo = matchItem('Choic Band');
    expect(resFuzzyTypo!.match).toBe('Choice Band');
    expect(resFuzzyTypo!.isFuzzy).toBe(true);

    // None and (No Item) matches
    const resNone = matchItem('None');
    expect(resNone!.match).toBe('None');
    expect(resNone!.isFuzzy).toBe(false);

    const resNoItem = matchItem('(No Item)');
    expect(resNoItem!.match).toBe('(No Item)');
    expect(resNoItem!.isFuzzy).toBe(false);
  });

  it('translates common VGC items from Chinese', () => {
    const res1 = matchItem('命玉');
    expect(res1!.match).toBe('Life Orb');
    expect(res1!.isFuzzy).toBe(false);

    const res2 = matchItem('剩饭');
    expect(res2!.match).toBe('Leftovers');
    expect(res2!.isFuzzy).toBe(false);

    const res3 = matchItem('凹凸頭盔');
    expect(res3!.match).toBe('Rocky Helmet');
    expect(res3!.isFuzzy).toBe(false);
  });

  it('matches moves by Chinese name too, and says which name it took', () => {
    expect(matchMove('急速折返', mockMoveList)).toEqual({ match: mockMoveList[1], originalQuery: '急速折返', resolvedName: '急速折返', isFuzzy: false });
    expect(matchMove('蘑菇孢', mockMoveList)).toEqual({ match: mockMoveList[0], originalQuery: '蘑菇孢', resolvedName: '蘑菇孢子', isFuzzy: true });
    expect(matchMove('Sporee', mockMoveList)).toEqual({ match: mockMoveList[0], originalQuery: 'Sporee', resolvedName: 'Spore', isFuzzy: true });
    expect(matchMove('Protect', mockMoveList)).toBeNull();
    expect(matchMove('守住', mockMoveList)).toBeNull();
  });

  it('takes the first of two names that are as close', () => {
    expect(matchAbility('Abcdefgx', ['Abcdefgh', 'Abcdefgi'])!.match).toBe('Abcdefgh');
  });

  it('reads the English in an item that is part Chinese, and keeps the query as it was', () => {
    expect(matchItem('生命宝珠 ')).toEqual({ match: 'Life Orb', originalQuery: '生命宝珠 ', resolvedName: 'Life Orb', isFuzzy: false });
    expect(matchItem('道具 Life Orb')).toEqual({ match: 'Life Orb', originalQuery: '道具 Life Orb', resolvedName: 'Life Orb', isFuzzy: false });
    expect(matchItem('道具 Life Or')).toEqual({ match: 'Life Orb', originalQuery: '道具 Life Or', resolvedName: 'Life Orb', isFuzzy: true });
  });

  it('returns null for unrecognized items', () => {
    const res = matchItem('未知道具');
    expect(res).toBeNull();
  });
});
