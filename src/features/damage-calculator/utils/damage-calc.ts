// @smogon/calc (0.12.0+) models the Champions-original Mega abilities natively, so nothing below
// special-cases them. See docs/champions-new-abilities.md.
import { calculate, Pokemon, Move, Field, Generations, Result, toID } from '@smogon/calc';
import { bareNature } from '@/features/pokemon/utils/pokemon-natures';
import { championsHP, championsStat } from '@/features/pokemon/utils/champions-stats';

/**
 * Pokémon Champions Stat and Damage Formulas (Level 50 VGC)
 */

export const calculateHP = championsHP;

/** HP left, from the percentage it is kept as: 9 of 175 comes back as 8.999…, which is not 8. */
export const remainingHP = (maxHp: number, percent: number): number => Math.floor(maxHp * (percent / 100) + 1e-9);

export const calculateStat = (
  base: number, 
  sp: number, 
  nature: number, 
  stage: number = 0,
  abilityMultiplier: number = 1.0
): number => {
  const raw = championsStat(base, sp, nature);
  const withStage = Math.floor(raw * getStageMultiplier(stage));
  return Math.floor(withStage * abilityMultiplier);
};

/** How much an ability raises a stat before any battle condition does: the stat grid shows it. */
export const attackingAbilityMultiplier = (ability: string | null, statKey: string): number => {
  if (statKey !== 'atk') return 1;
  switch (ability?.toLowerCase()) {
    case 'huge power':
    case 'pure power':
      return 2;
    case 'guts':
      return 1.5;
    default:
      return 1;
  }
};

export const normalizeSmogonName = (name: string): string => {
  if (!name) return name;

  const fallbacks: Record<string, string> = {
    'Urshifu (Single Strike)': 'Urshifu',
    'Urshifu (Rapid Strike)': 'Urshifu-Rapid-Strike',
    'Urshifu (Single Strike Gmax)': 'Urshifu-Gmax',
    'Urshifu (Rapid Strike Gmax)': 'Urshifu-Rapid-Strike-Gmax',
    'Ogerpon (Teal Mask)': 'Ogerpon',
    'Ogerpon (Wellspring Mask)': 'Ogerpon-Wellspring',
    'Ogerpon (Hearthflame Mask)': 'Ogerpon-Hearthflame',
    'Ogerpon (Cornerstone Mask)': 'Ogerpon-Cornerstone',
    'Calyrex (Ice Rider)': 'Calyrex-Ice',
    'Calyrex (Shadow Rider)': 'Calyrex-Shadow',
    'Necrozma (Dusk Mane)': 'Necrozma-Dusk-Mane',
    'Necrozma (Dawn Wings)': 'Necrozma-Dawn-Wings',
    'Necrozma (Ultra)': 'Necrozma-Ultra',
    'Zygarde (10% Forme)': 'Zygarde-10%',
    'Zygarde (Complete Forme)': 'Zygarde-Complete',
    'Kyurem (Black)': 'Kyurem-Black',
    'Kyurem (White)': 'Kyurem-White',
    'Terapagos (Terastal Form)': 'Terapagos-Terastal',
    'Terapagos (Stellar Form)': 'Terapagos-Stellar',
    'Zacian (Crowned Sword)': 'Zacian-Crowned',
    'Zamazenta (Crowned Shield)': 'Zamazenta-Crowned',
    'Palafin (Hero Form)': 'Palafin-Hero',
    'Mega Charizard X': 'Charizard-Mega-X',
    'Mega Charizard Y': 'Charizard-Mega-Y',
    'Mega Mewtwo X': 'Mewtwo-Mega-X',
    'Mega Mewtwo Y': 'Mewtwo-Mega-Y',
    'Aegislash (Shield)': 'Aegislash-Shield',
    'Aegislash (Blade)': 'Aegislash-Blade',
    'Floette': 'Floette-Eternal', // the one in Champions, and the holder Floettite knows
    // Smogon's Tatsugirinite only recognises these exact names as its holders; any other
    // name lets Knock Off take the 1.5x boost against the stone.
    'Tatsugiri (Curly)': 'Tatsugiri',
    'Tatsugiri (Droopy)': 'Tatsugiri-Droopy',
    'Tatsugiri (Stretchy)': 'Tatsugiri-Stretchy',
    'Tatsugiri (Curly Mega)': 'Tatsugiri-Curly-Mega',
    'Tatsugiri (Droopy Mega)': 'Tatsugiri-Droopy-Mega',
    'Tatsugiri (Stretchy Mega)': 'Tatsugiri-Stretchy-Mega',
  };

  if (fallbacks[name]) {
    return fallbacks[name];
  }

  let normalized = name;

  normalized = normalized.replace(/^(Alolan|Galarian|Hisuian|Paldean)\s+(.+)$/, (match, region, pokemon) => {
    const regionMap: Record<string, string> = {
      'Alolan': 'Alola',
      'Galarian': 'Galar',
      'Hisuian': 'Hisui',
      'Paldean': 'Paldea'
    };
    return `${pokemon}-${regionMap[region]}`;
  });

  normalized = normalized.replace(/^Mega\s+(.+)$/, '$1-Mega');

  // Every gendered dex row carries a "(Male)"/"(Female)" suffix. Smogon names the
  // male form bare and gives a distinct -F species only where the female differs
  // mechanically; Frillish/Jellicent/Pyroar females are cosmetic, so both map bare.
  const femaleIsDistinct = ['Basculegion', 'Meowstic', 'Indeedee', 'Oinkologne'];
  const gendered = normalized.match(/^(.+) \((Male|Female)\)$/);
  if (gendered) {
    const [, species, gender] = gendered;
    return gender === 'Female' && femaleIsDistinct.includes(species) ? `${species}-F` : species;
  }

  return normalized;
};

export const mapToSmogonPokemon = (
  stateSide: any, 
  pokemonName: string,
  baseType1: string,
  baseType2?: string | null,
  weightKg?: number
): Pokemon => {
  const gen = Generations.get(9);
  
  const currentHp = remainingHP(calculateHP(stateSide.baseHp, stateSide.spHp), stateSide.hpPercent);

  const t1 = stateSide.isTypeOverridden ? stateSide.type1 : baseType1;
  const t2 = stateSide.isTypeOverridden ? stateSide.type2 : baseType2;

  const types = [t1, t2]
    .filter(Boolean)
    .filter(t => t!.toLowerCase() !== 'none')
    .map(t => t!.charAt(0).toUpperCase() + t!.slice(1).toLowerCase());

  // Use 'None' as species if overridden to prevent species-specific logic (like Garchomp's Ground immunity)
  // from interfering with our manual type selection.
  const effectiveName = stateSide.isTypeOverridden ? 'None' : normalizeSmogonName(pokemonName);

  // Champions correctness: SP is encoded into the base stat below (base + SP),
  // so EVs stay at their default of 0. @smogon/calc then computes (base + SP + 20) * nature
  // at Lv50 with its default IVs of 31 — the exact Champions stat — and this survives the clone()
  // inside calculate(), which rebuilds stats from evs + species.baseStats (not rawStats).
  const p = new Pokemon(gen, effectiveName, {
    level: 50,
    ability: stateSide.activeAbility?.replace('’', "'") || undefined, // the dex has Dragon’s Maw, the engine Dragon's Maw
    abilityOn: stateSide.activeAbility === 'Slow Start', // it starts on, for five turns; the engine waits to be told
    item: stateSide.item || undefined,
    nature: bareNature(stateSide.nature) as any,
    boosts: stateSide.stages,
    curHP: currentHp,
    alliesFainted: stateSide.faintedCount,
    overrides: {
      types: types as any,
      weightkg: weightKg,
      baseStats: {
        hp: stateSide.baseHp + (stateSide.spHp || 0),
        atk: stateSide.baseAtk + (stateSide.spAtk || 0),
        def: stateSide.baseDef + (stateSide.spDef || 0),
        spa: stateSide.baseSpa + (stateSide.spSpa || 0),
        spd: stateSide.baseSpd + (stateSide.spSpd || 0),
        spe: stateSide.baseSpe + (stateSide.spSpe || 0),
      }
    }
  });

  // Deep override: ensure the instance and its species reference use the overridden types
  if (stateSide.isTypeOverridden) {
    p.types = types as unknown as typeof p.types;
    if (p.species) {
      // Nuclear option: Shadow the species object entirely and change ID to prevent cached lookups
      p.species = {
        ...p.species,
        id: 'custom' as any,
        types: types,
        name: pokemonName as any
      } as any;
    }
  }
  
  return p;
};

export const mapToSmogonField = (
  weather: string, 
  isFairyAura: boolean = false,
  isDarkAura: boolean = false,
  isAuraBreak: boolean = false,
  terrain: string = 'None',
  isGravity: boolean = false,
  attackerSide: any = {},
  defenderSide: any = {}
): Field => {
  return new Field({
    weather: weather === 'None' ? undefined : (weather === 'Sandstorm' ? 'Sand' : weather) as any,
    gameType: 'Doubles', // always: a screen takes off a third, not half
    isFairyAura,
    isDarkAura,
    isAuraBreak,
    terrain: terrain === 'None' ? undefined : terrain as any,
    isGravity,
    attackerSide,
    defenderSide,
  });
};

// Pokémon Champions rebalances some moves — First Impression is 100 BP, Slash 80, Snap Trap is
// Steel, … — and upstream records that in its Champions generation (gen 0). The engine runs the
// gen 9 mechanics, so borrow the Champions base power and type wherever they differ from gen 9.
// scripts/sync-champions-move-data.ts copies the same values into the dex so the picker agrees.
export const championsMoveOverrides = (moveName: string): { basePower?: number; type?: string } => {
  const id = toID(moveName);
  const champ = Generations.get(0).moves.get(id);
  const main = Generations.get(9).moves.get(id);
  if (!champ || !main) return {};
  const out: { basePower?: number; type?: string } = {};
  if (champ.basePower !== undefined && champ.basePower !== main.basePower) out.basePower = champ.basePower;
  if (champ.type && champ.type !== main.type) out.type = champ.type;
  return out;
};

/** Whether the move hits both opponents, so that each takes less damage while two are left. */
export const isSpreadMove = (moveName: string, terrain: string): boolean => {
  if (moveName === 'Expanding Force') return terrain === 'Psychic';
  if (moveName === 'Dragon Darts') return true; // one dart each
  const target = Generations.get(9).moves.get(toID(moveName))?.target;
  return target === 'allAdjacent' || target === 'allAdjacentFoes';
};

/** Whether the engine has the move. A saved build may hold one that it lacks, and the engine throws on those. */
export const isCalculable = (moveName: string): boolean => !!Generations.get(9).moves.get(toID(moveName));

export const mapToSmogonMove = (
  moveName: string,
  isCrit: boolean = false,
  hits?: number,
  customBp?: number,
  isSpreadTarget: boolean = true
): Move => {
  const gen = Generations.get(9);
  const overrides: { basePower?: number; type?: string; target?: string; multihit?: number } = championsMoveOverrides(moveName);
  if (customBp !== undefined) overrides.basePower = customBp; // an explicit BP (Last Respects, …) wins
  if (!isSpreadTarget) overrides.target = 'normal'; // one target left: full power
  else if (moveName === 'Dragon Darts') overrides.multihit = 1; // the other dart hits the other opponent
  const options: any = { isCrit, hits };
  if (Object.keys(overrides).length > 0) options.overrides = overrides;
  return new Move(gen, moveName, options);
};

export const getMovePowerModifier = (moveName: string, battleState: { faintedCount: number }): number | undefined => {
  if (moveName === 'Last Respects') {
    return 50 + battleState.faintedCount * 50;
  }
  return undefined;
};

/** How many times a move can hit, or null for the ones that hit once. */
export const getMultiHitLimits = (moveName: string): { min: number; max: number } | null => {
  const move = Generations.get(9).moves.get(toID(moveName));
  if (!move?.multihit) return null;
  const [min, max] = Array.isArray(move.multihit) ? move.multihit : [move.multihit, move.multihit];
  return { min: move.multiaccuracy ? 1 : min, max }; // with a check before each hit it may stop after one
};

export const getStageMultiplier = (stage: number): number => {
  if (stage > 0) return (2 + stage) / 2;
  if (stage < 0) return 2 / (2 + Math.abs(stage));
  return 1;
};

export const calculateSmogonDamage = (
  attacker: Pokemon,
  defender: Pokemon,
  move: Move,
  field: Field
): Result => {
  const gen = Generations.get(9);
  const result = calculate(gen, attacker, defender, move, field);
  if (move.target !== 'normal' || result.move.target === 'normal' || !move.named('Expanding Force')) return result;
  // In Psychic Terrain the engine makes Expanding Force a spread move, and 1.5x as strong, by its
  // name, also when one target is left. Under another name it stays at the target we gave it.
  const overrides: any = { ...move.overrides, name: 'Expanding Force (one target)', basePower: move.bp * 1.5 };
  return calculate(gen, attacker, defender, new Move(gen, move.name, { isCrit: move.isCrit, overrides }), field);
};

/** Flatten @smogon/calc damage output (multi-hit = array of arrays summed) to [min..max]. */
export const flattenDamage = (arr: any[]): number[] => {
  if (arr.length === 0) return [0];
  if (Array.isArray(arr[0])) {
    const min = arr.reduce((acc, sub) => acc + (typeof sub[0] === 'number' ? sub[0] : 0), 0);
    const max = arr.reduce((acc, sub) => acc + (typeof sub[sub.length - 1] === 'number' ? sub[sub.length - 1] : 0), 0);
    return [min, max];
  }
  return arr.filter((d) => typeof d === 'number');
};
