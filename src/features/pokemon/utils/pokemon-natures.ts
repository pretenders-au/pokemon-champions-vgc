export const NATURES = [
  "Hardy",
  "Lonely (+ATK, -DEF)",
  "Adamant (+ATK, -SPA)",
  "Naughty (+ATK, -SPD)",
  "Brave (+ATK, -SPE)",
  "Bold (+DEF, -ATK)",
  "Docile",
  "Impish (+DEF, -SPA)",
  "Lax (+DEF, -SPD)",
  "Relaxed (+DEF, -SPE)",
  "Modest (+SPA, -ATK)",
  "Mild (+SPA, -DEF)",
  "Bashful",
  "Rash (+SPA, -SPD)",
  "Quiet (+SPA, -SPE)",
  "Calm (+SPD, -ATK)",
  "Gentle (+SPD, -DEF)",
  "Careful (+SPD, -SPA)",
  "Quirky",
  "Sassy (+SPD, -SPE)",
  "Timid (+SPE, -ATK)",
  "Hasty (+SPE, -DEF)",
  "Jolly (+SPE, -SPA)",
  "Naive (+SPE, -SPD)",
  "Serious"
];

/** The games' Chinese names, in Traditional and Simplified characters. */
const CHINESE_NAMES = new Map(Object.entries({
  '勤奮': 'Hardy', '勤奋': 'Hardy',
  '怕寂寞': 'Lonely',
  '固執': 'Adamant', '固执': 'Adamant',
  '頑皮': 'Naughty', '顽皮': 'Naughty',
  '勇敢': 'Brave',
  '大膽': 'Bold', '大胆': 'Bold',
  '坦率': 'Docile',
  '淘氣': 'Impish', '淘气': 'Impish',
  '樂天': 'Lax', '乐天': 'Lax',
  '悠閒': 'Relaxed', '悠闲': 'Relaxed',
  '內斂': 'Modest', '内敛': 'Modest',
  '慢吞吞': 'Mild',
  '害羞': 'Bashful',
  '馬虎': 'Rash', '马虎': 'Rash',
  '冷靜': 'Quiet', '冷静': 'Quiet',
  '溫和': 'Calm', '温和': 'Calm',
  '溫順': 'Gentle', '温顺': 'Gentle',
  '慎重': 'Careful',
  '浮躁': 'Quirky',
  '自大': 'Sassy',
  '膽小': 'Timid', '胆小': 'Timid',
  '急躁': 'Hasty',
  '爽朗': 'Jolly',
  '天真': 'Naive',
  '認真': 'Serious', '认真': 'Serious',
}));

/** The neutral nature. Five names are neutral; this is the one we produce. */
export const NEUTRAL_NATURE = 'Hardy';

interface NaturePair {
  boostedStat: string | null;
  hinderedStat: string | null;
}

/** The pair each nature names, read off its display form: "Adamant (+ATK, -SPA)". */
const PAIRS = new Map(NATURES.map((nature): [string, NaturePair] => {
  const [name, boostedStat = null, hinderedStat = null] = nature.toLowerCase().match(/\w+/g)!;
  return [name, { boostedStat, hinderedStat }];
}));

/**
 * The bare name, as @smogon/calc and Showdown spell it — `NATURES` carries a decorated
 * display form ("Adamant (+ATK, -SPA)"), and a pasted set may use the Chinese name.
 */
export const bareNature = (nature: string): string => {
  const bare = nature.split(' (')[0].trim();
  return CHINESE_NAMES.get(bare) ?? bare;
};

/** The stat conventionally dumped when tuning `stat` — Atk, or SpA when tuning Atk. */
const dumpStatFor = (stat: string): string => (stat === 'atk' ? 'spa' : 'atk');

/**
 * The multiplier a nature applies to one stat. The single source of truth: the stat
 * display and the damage engine both read this, so they cannot disagree.
 *
 * A nature is a boost+hinder PAIR. Anything that isn't a real nature — an empty string,
 * an unknown name, or one of the five neutral natures — is 1.0 across the board.
 */
export const natureMultiplier = (nature: string, stat: string): number => {
  const { boostedStat, hinderedStat } = getNatureStats(nature);
  const s = stat.toLowerCase();
  return boostedStat === s ? 1.1 : hinderedStat === s ? 0.9 : 1.0;
};

export const getNatureStats = (nature: string): NaturePair =>
  PAIRS.get(bareNature(nature).toLowerCase()) ?? { boostedStat: null, hinderedStat: null };

export const getNatureFromStats = (boostedStat: string | null, hinderedStat: string | null): string =>
  NATURES.find((n) => n.endsWith(`(+${boostedStat?.toUpperCase()}, -${hinderedStat?.toUpperCase()})`)) ?? NEUTRAL_NATURE;

/**
 * Nature naming the result of putting `stat` at a wheel position: 0 = hinder, 1 = neutral,
 * 2 = boost.
 *
 * A nature is a boost+hinder PAIR, so setting one half needs the other. An existing opposite
 * half is kept — tuning Def while SpA is already dumped gives Impish, not Bold — and only when
 * there is none do we fall back to the conventional dump stat.
 */
export const natureForStatWheel = (nature: string, stat: string, target: number): string => {
  if (target === 1) return NEUTRAL_NATURE;
  const { boostedStat: boost, hinderedStat: hinder } = getNatureStats(nature);
  const partner = dumpStatFor(stat);
  return target === 2
    ? getNatureFromStats(stat, hinder && hinder !== stat ? hinder : partner)
    : getNatureFromStats(boost && boost !== stat ? boost : partner, stat);
};

/** Where `stat` currently sits on that wheel: 0 = hindered, 1 = neutral, 2 = boosted. */
export const natureWheelIndex = (nature: string, stat: string): number => {
  const m = natureMultiplier(nature, stat);
  return m > 1 ? 2 : m < 1 ? 0 : 1;
};

/**
 * Apply one `+`/`-` press. Pressing the stat that is already set returns to neutral;
 * otherwise this is the wheel move to that position, so both editing surfaces agree.
 */
export const toggleNature = (nature: string, stat: string, mod: '+' | '-'): string => {
  const { boostedStat: boost, hinderedStat: hinder } = getNatureStats(nature);
  if (mod === '+') return boost === stat ? NEUTRAL_NATURE : natureForStatWheel(nature, stat, 2);
  return hinder === stat ? NEUTRAL_NATURE : natureForStatWheel(nature, stat, 0);
};

/** Single-letter stat labels used across the Arena cards (H/A/B/C/D/S). */
export const STAT_SHORT: Record<string, string> = { hp: 'H', atk: 'A', def: 'B', spa: 'C', spd: 'D', spe: 'S' };

/**
 * Compact arrow form for a card, e.g. "↑C ↓A". Neutral natures have no pair to point at,
 * so they show their name instead.
 */
export const natureArrows = (nature: string): string => {
  const { boostedStat: up, hinderedStat: down } = getNatureStats(nature);
  if (!up || !down) return getFormattedNature(nature);
  return `↑${STAT_SHORT[up] ?? up} ↓${STAT_SHORT[down] ?? down}`;
};

/** The `NATURES` entry for an English or Chinese name, or null when it isn't a nature. */
export const findNature = (name: string): string | null =>
  NATURES.find((n) => bareNature(n).toLowerCase() === bareNature(name).toLowerCase()) ?? null;

/** Anything that isn't a real nature becomes the neutral one: @smogon/calc throws on a name it doesn't know. */
export const getFormattedNature = (nature: string): string => {
  if (!nature) return NEUTRAL_NATURE;
  return findNature(nature) ?? NEUTRAL_NATURE;
};
