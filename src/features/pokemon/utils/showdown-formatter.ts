import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { bareNature, getFormattedNature } from '@/features/pokemon/utils/pokemon-natures';
import { STATS } from '@/features/pokemon/utils/stats';

export const formatShowdownSet = (config: PokemonConfig, speciesName: string): string => {
  const lines: string[] = [];

  // Line 1: Species + Item
  let header = speciesName;
  if (config.item) {
    header += ` @ ${config.item}`;
  }
  lines.push(header);

  // Ability
  if (config.activeAbility) {
    lines.push(`Ability: ${config.activeAbility}`);
  }

  // EVs
  const evs = STATS.filter((s) => config[s.spKey] > 0).map((s) => `${config[s.spKey]} ${s.label}`);
  if (evs.length > 0) {
    lines.push(`EVs: ${evs.join(' / ')}`);
  }

  // Nature
  lines.push(`${bareNature(getFormattedNature(config.nature))} Nature`);

  // Moves
  for (const move of config.moves) {
    if (move) {
      lines.push(`- ${move.nameEn}`);
    }
  }

  return lines.join('\n');
};

export const formatShowdownTeam = (teamMembers: { configuration: PokemonConfig; speciesName: string }[]): string => {
  return teamMembers
    .map(member => formatShowdownSet(member.configuration, member.speciesName))
    .join('\n\n');
};
