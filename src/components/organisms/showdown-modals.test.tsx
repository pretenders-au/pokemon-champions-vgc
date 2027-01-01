// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ShowdownImportModal from './ShowdownImportModal';
import TeamShowdownImportModal from './TeamShowdownImportModal';
import { fetchTeamFromUrl } from '@/services/paste-fetcher';

vi.mock('@/services/paste-fetcher', () => ({ fetchTeamFromUrl: vi.fn() }));

const onImport = vi.fn();
const onClose = vi.fn();
beforeEach(() => { onImport.mockClear(); onClose.mockClear(); });
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const box = () => document.querySelector('textarea')!;
const write = (value: string) => fireEvent.change(box(), { target: { value } });

describe.each([
  ['one set', ShowdownImportModal, 'Import'],
  ['a team', TeamShowdownImportModal, 'Import Team'],
])('importing %s', (_what, ImportModal, submit) => {
  it('hands over what it read, empties itself and closes', () => {
    render(<ImportModal isOpen onClose={onClose} onImport={onImport} />);
    expect(button(submit).disabled).toBe(true);
    write('Garchomp @ Life Orb');
    fireEvent.click(button(submit));
    expect([onImport.mock.calls[0][0]].flat()).toMatchObject([{ species: 'Garchomp', item: 'Life Orb' }]);
    expect(onClose).toHaveBeenCalledOnce();
    expect(box().value).toBe('');
  });

  it('stays open and says so when it reads nothing', () => {
    render(<ImportModal isOpen onClose={onClose} onImport={onImport} />);
    write('@ Life Orb');
    fireEvent.click(button(submit));
    expect(screen.getByText(/Could not parse/)).toBeTruthy();
    expect(onImport).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the text when it is cancelled', () => {
    const view = render(<ImportModal isOpen onClose={onClose} onImport={onImport} />);
    write('Garchomp');
    fireEvent.click(button('Cancel'));
    expect(onClose).toHaveBeenCalledOnce();
    view.rerender(<ImportModal isOpen={false} onClose={onClose} onImport={onImport} />);
    expect(document.querySelector('textarea')).toBeNull();
    view.rerender(<ImportModal isOpen onClose={onClose} onImport={onImport} />);
    expect(box().value).toBe('Garchomp');
  });
});

it('counts the Pokémon of a team, and fetches one from a link', async () => {
  render(<TeamShowdownImportModal isOpen onClose={onClose} onImport={onImport} />);
  expect(screen.getByText('Waiting for input...')).toBeTruthy();
  expect(button('Fetch URL').disabled).toBe(true);
  fireEvent.change(screen.getByPlaceholderText(/pokepast/), { target: { value: 'https://pokepast.es/abc' } });
  vi.mocked(fetchTeamFromUrl).mockRejectedValueOnce(new Error('No such paste.')).mockResolvedValueOnce({ text: 'Garchomp\n\nIncineroar' } as never);
  await act(async () => { fireEvent.click(button('Fetch URL')); });
  expect(screen.getByText('No such paste.')).toBeTruthy();
  await act(async () => { fireEvent.click(button('Fetch URL')); });
  expect(screen.queryByText('No such paste.')).toBeNull();
  expect(screen.getByText('2 Pokémon detected')).toBeTruthy();
  expect(fetchTeamFromUrl).toHaveBeenLastCalledWith('https://pokepast.es/abc');
});
