// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ArenaTeams } from './ArenaTeams';
import { ArenaTeamDetail } from './ArenaTeamDetail';
import { initialPokemonState } from '@/features/pokemon/hooks/usePokemonEditor';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { TeamWithMembers } from '@/db/repositories/team.repo';

const member = (id: string, order: number, selectedId: number) => ({ id, teamId: 't', order, configuration: { ...initialPokemonState, selectedId } });
const team = { id: 't', name: 'Rain', createdAt: new Date(), members: [member('a', 3, 445), member('b', 7, 6)] } as TeamWithMembers;
const pokemonList = [{ id: 445, nameEn: 'Garchomp' }, { id: 6, nameEn: 'Charizard' }] as PokemonBaseStats[];
const buttons = (names: string[]) => screen.getAllByRole('button').map((b) => b.textContent!).filter((text) => names.includes(text));

it('a team card opens, exports and deletes its team', () => {
  const on = { onNew: vi.fn(), onOpen: vi.fn(), onExport: vi.fn(), onDelete: vi.fn() };
  render(<ArenaTeams teams={[team]} loading={false} error={null} {...on} />);
  expect(buttons(['Edit', 'Export', 'Delete'])).toEqual(['Edit', 'Export', 'Delete']);
  fireEvent.click(screen.getByText('Edit'));
  fireEvent.click(screen.getByText('Rain')); // the card itself opens it too
  expect(on.onOpen.mock.calls).toEqual([['t'], ['t']]);
  fireEvent.click(screen.getByText('Export'));
  expect(on.onExport.mock.calls).toEqual([[team]]);
  fireEvent.click(screen.getByText('Delete'));
  expect(on.onDelete.mock.calls).toEqual([['t', 'Rain']]);
  expect(on.onOpen).toHaveBeenCalledTimes(2);
});

it('a Pokémon card edits and exports by place, and removes by order', () => {
  const on = { onRename: vi.fn(), onExportTeam: vi.fn(), onImportTeam: vi.fn(), onAdd: vi.fn(), onImportSingle: vi.fn(), onEdit: vi.fn(), onExportMember: vi.fn(), onRemove: vi.fn() };
  render(<ArenaTeamDetail team={team} pokemonList={pokemonList} {...on} />);
  expect(buttons(['Edit', 'Export', 'Remove'])).toEqual(['Export', 'Edit', 'Export', 'Remove', 'Edit', 'Export', 'Remove']); // the first one exports the team
  fireEvent.click(screen.getAllByText('Edit')[1]);
  fireEvent.click(screen.getByText('Garchomp'));
  expect(on.onEdit.mock.calls).toEqual([[1], [0]]);
  fireEvent.click(screen.getAllByText('Export')[2]);
  expect(on.onExportMember.mock.calls).toEqual([[1]]);
  fireEvent.click(screen.getAllByText('Remove')[1]);
  expect(on.onRemove.mock.calls).toEqual([[7]]);
  expect(on.onEdit).toHaveBeenCalledTimes(2);
});
