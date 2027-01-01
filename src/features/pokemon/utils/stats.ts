import { championsStat } from '@/features/pokemon/utils/champions-stats';

/** The six stats in the order every screen lists them, with the fields of a Pokémon config that hold each. */
export const STATS = [
  { key: 'hp', label: 'HP', baseKey: 'baseHp', spKey: 'spHp' },
  { key: 'atk', label: 'Atk', baseKey: 'baseAtk', spKey: 'spAtk' },
  { key: 'def', label: 'Def', baseKey: 'baseDef', spKey: 'spDef' },
  { key: 'spa', label: 'SpA', baseKey: 'baseSpa', spKey: 'spSpa' },
  { key: 'spd', label: 'SpD', baseKey: 'baseSpd', spKey: 'spSpd' },
  { key: 'spe', label: 'Spe', baseKey: 'baseSpe', spKey: 'spSpe' },
] as const;

/**
 * Calculates Speed stats based on the custom Pokémon Champions formula:
 * floor((Base + 20 + SP) * Nature)
 * 
 * Max Speed (+Nature): 32 SP, Positive nature (1.1x)
 * Max Speed (Neutral): 32 SP, Neutral nature (1.0x)
 * Uninvested Speed: 0 SP, Neutral nature (1.0x)
 * Min Speed (-Nature): 0 SP, Negative nature (0.9x)
 */
export const calculateSpeedStats = (baseSpeed: number) => ({
  maxPlus: championsStat(baseSpeed, 32, 1.1),
  maxNeutral: championsStat(baseSpeed, 32, 1.0),
  uninvested: championsStat(baseSpeed, 0, 1.0),
  minMinus: championsStat(baseSpeed, 0, 0.9),
});
