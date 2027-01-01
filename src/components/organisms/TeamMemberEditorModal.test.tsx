// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';

vi.mock('@/components/organisms/PokemonConfigForm', () => ({ default: () => null }));

import TeamMemberEditorModal from './TeamMemberEditorModal';

it('stays open, with what was changed, until it is saved', async () => {
  const config = { selectedId: 445, item: 'Leftovers', moves: [null, null, null, null] } as unknown as PokemonConfig;
  const onSave = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  const onClose = vi.fn();
  render(<TeamMemberEditorModal isOpen onClose={onClose} onSave={onSave} initialConfig={config} pokemonList={[]} moveList={[]} />);
  const save = () => act(async () => { fireEvent.click(screen.getByText('Save Changes')); });
  await save();
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ selectedId: 445, item: 'Leftovers' }));
  expect(onClose).not.toHaveBeenCalled();
  await save();
  expect(onClose).toHaveBeenCalledOnce();
});
