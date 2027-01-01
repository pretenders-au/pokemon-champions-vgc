// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ArenaAddTeam } from './ArenaAddTeam';
import type { PokemonBaseStats } from '@/components/molecules/PokemonSearchSelect';
import type { MoveData } from '@/components/molecules/MoveSearchSelect';
import type { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { fetchTeamFromUrl } from '@/services/paste-fetcher';

vi.mock('@/services/paste-fetcher', () => ({ fetchTeamFromUrl: vi.fn() }));
// The scan tab pulls the capture pipeline, so here it is one button that saves a scanned Pokémon.
vi.mock('@/features/scan/ArenaPlayerScanReview', () => ({
  ArenaPlayerScanReview: ({ onSave }: { onSave: (m: PokemonConfig[]) => void }) => (
    <button onClick={() => onSave([{ selectedId: 445 } as PokemonConfig])}>save scan</button>
  ),
}));
// The card editor has its own suite: here one tap gives the Pokémon it was opened with a Life Orb.
vi.mock('./ArenaReviewMon', () => ({
  ArenaReviewMon: ({ member, onSave }: { member: { configuration: PokemonConfig }; onSave: (c: PokemonConfig) => void }) => {
    const [opened] = useState(member.configuration);
    return <button onClick={() => onSave({ ...opened, item: 'Life Orb' })}>give Life Orb</button>;
  },
}));
vi.mock('@/db/repositories/pokemon.repo', () => ({ pokemonRepository: {
  getPokemonAbilities: async () => ['Blaze'],
  getPokemonAbilitiesBilingual: async () => [{ nameEn: 'Sand Veil', nameZh: '沙隱' }, { nameEn: 'Rough Skin', nameZh: '粗糙皮膚' }],
} }));

const pokemonList = [
  { id: 445, identifier: 'garchomp', nameEn: 'Garchomp', nameZh: null, type1: 'dragon', type2: 'ground',
    baseHp: 108, baseAttack: 130, baseDefense: 95, baseSpAtk: 80, baseSpDef: 85, baseSpeed: 102 },
  { id: 6, identifier: 'charizard', nameEn: 'Charizard', nameZh: null, type1: 'fire', type2: 'flying',
    baseHp: 78, baseAttack: 84, baseDefense: 78, baseSpAtk: 109, baseSpDef: 85, baseSpeed: 100 },
] as PokemonBaseStats[];

const moveList = [{ id: 1, nameEn: 'Earthquake', nameZh: null, typeId: 5 }] as unknown as MoveData[];

const paste = (text: string, onCreate = vi.fn()) => {
  render(
    <ArenaAddTeam portrait={false} pokemonList={pokemonList} moveList={moveList} onBack={vi.fn()} onScanSave={vi.fn()} onCreate={onCreate} />
  );
  const box = screen.getByPlaceholderText(/paste a Pokémon Showdown team export/i);
  fireEvent.change(box, { target: { value: text } });
};

const SET = (species: string, ability = 'Rough Skin') =>
  `${species} @ Rocky Helmet\nAbility: ${ability}\nLevel: 50\nEVs: 252 Atk\nJolly Nature\n- Earthquake\n`;

beforeAll(() => {
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Element.prototype.scrollIntoView = vi.fn(); // jsdom has none; the Pokémon search calls it
});

describe('ArenaAddTeam — paste preview wiring', () => {
  it('previews a set whose species resolves', () => {
    paste(SET('Garchomp'));
    expect(screen.getByText('Garchomp')).toBeDefined();
    expect(screen.getByText(/1 Pokémon ready/i)).toBeDefined();
  });

  it('omits a set whose species does not resolve, rather than previewing an empty card', () => {
    // Set resolution treats an unknown species as fatal, so the slot is dropped entirely.
    // Before the module existed this produced a card with selectedId: null.
    paste(SET('Mewnobody'));
    expect(screen.queryByText(/1 Pokémon ready/i)).toBeNull();
    expect(screen.getByText(/0 Pokémon ready/i)).toBeDefined();
  });

  it('keeps the resolvable members of a mixed paste', () => {
    paste(SET('Garchomp') + '\n' + SET('Mewnobody'));
    expect(screen.getByText('Garchomp')).toBeDefined();
    expect(screen.getByText(/1 Pokémon ready/i)).toBeDefined();
  });

  it('names what it could not recognise, instead of leaving it out in silence', () => {
    paste(SET('Garchomp').replace('Rocky Helmet', 'Nonsense Item').replace('Jolly', 'Adament') + '\n' + SET('Mewnobody'));
    expect(screen.getByText('Not recognized: Item Nonsense Item · Nature Adament · Pokémon Mewnobody')).toBeDefined();
  });

  describe('and changes made on a card', () => {
    const onCreate = vi.fn();
    const box = () => screen.getByPlaceholderText(/paste a Pokémon Showdown team export/i);
    const pasteText = (value: string) => fireEvent.change(box(), { target: { value } });
    const giveLifeOrb = (name: string) => {
      fireEvent.click(screen.getAllByText(name)[0]);
      fireEvent.click(screen.getByText('give Life Orb'));
    };
    /** What "Create team" saves. */
    const created = () => {
      fireEvent.click(screen.getByText('Create team'));
      return onCreate.mock.calls.at(-1)![1].map((c: PokemonConfig) => [c.selectedId, c.item]);
    };

    beforeEach(() => {
      render(<ArenaAddTeam portrait={false} pokemonList={pokemonList} moveList={moveList} onBack={vi.fn()} onScanSave={vi.fn()} onCreate={onCreate} />);
    });

    it('stay on the Pokémon they were made on when the paste changes', () => {
      pasteText(SET('Garchomp'));
      giveLifeOrb('Garchomp');
      fireEvent.click(screen.getByText('Edit paste'));
      pasteText(SET('Charizard') + '\n' + SET('Garchomp'));
      expect(created()).toEqual([[6, 'Rocky Helmet'], [445, 'Life Orb']]);
      expect(screen.queryByText(/were dropped/)).toBeNull();
    });

    it('do not reach an identical set pasted beside it', () => {
      pasteText(SET('Garchomp') + '\n' + SET('Garchomp'));
      giveLifeOrb('Garchomp');
      expect(created()).toEqual([[445, 'Life Orb'], [445, 'Rocky Helmet']]);
    });

    it('are dropped out loud when the text of that Pokémon changes', () => {
      pasteText(SET('Garchomp') + '\n' + SET('Charizard'));
      giveLifeOrb('Garchomp');
      giveLifeOrb('Charizard');
      fireEvent.click(screen.getByText('Edit paste'));
      pasteText(SET('Garchomp').replace('Jolly', 'Adamant')); // and Charizard is gone altogether
      expect(screen.getByText('Changes made on the card were dropped because the text changed: Garchomp')).toBeDefined();
      giveLifeOrb('Garchomp');
      expect(screen.queryByText(/were dropped/)).toBeNull();
    });

    it('answer for what the paste got wrong', () => {
      pasteText(SET('Garchom').replace('Rocky Helmet', 'Nonsense Item') + '\n' + SET('Charizard').replace('Jolly', 'Adament'));
      expect(screen.getByText('Not recognized: Item Nonsense Item · Nature Adament')).toBeDefined();
      expect(screen.getByText('Auto-corrected: Garchom ➔ Garchomp')).toBeDefined();
      giveLifeOrb('Garchomp');
      expect(screen.getByText('Not recognized: Nature Adament')).toBeDefined();
      expect(screen.queryByText(/Auto-corrected/)).toBeNull();
    });

    it('start over when a fetched paste replaces the Pokémon under the open card', async () => {
      let arrives!: (paste: { text: string }) => void;
      vi.mocked(fetchTeamFromUrl).mockReturnValue(new Promise((resolve) => { arrives = resolve; }) as never);
      pasteText(SET('Garchomp'));
      fireEvent.change(screen.getByPlaceholderText(/link to fetch/), { target: { value: 'https://pokepast.es/1' } });
      fireEvent.click(screen.getByText('Fetch'));
      fireEvent.click(screen.getByText('Garchomp'));
      await act(async () => arrives({ text: SET('Charizard') }));
      fireEvent.click(screen.getByText('give Life Orb'));
      expect(created()).toEqual([[6, 'Life Orb']]);
    });
  });

  it('says which Pokémon it took a name for, and leaves the rest to the cards', () => {
    paste(SET('Garchom').replace('Rocky Helmet', '生命寶珠').replace('Jolly', '固執') + '\n' + SET('Charzard') + '\n' + SET('Garchomp'));
    expect(screen.getByText('Auto-corrected: Garchom ➔ Garchomp · Charzard ➔ Charizard')).toBeDefined();
    expect(screen.getByText('Life Orb')).toBeDefined();
  });

  it('checks the ability too, once it knows which ones the Pokémon can have', async () => {
    const onCreate = vi.fn();
    paste([SET('Garchomp', '粗糙皮膚'), SET('Charizard', 'Huge Nonsense')].join('\n'), onCreate);
    expect(await screen.findByText('Not recognized: Ability Huge Nonsense')).toBeDefined();
    fireEvent.click(screen.getByText('Create team'));
    const abilities = ['Sand Veil', 'Rough Skin']; // all of them, to choose from later
    expect(onCreate.mock.calls[0][1]).toMatchObject([{ abilities, activeAbility: 'Rough Skin' }, { abilities, activeAbility: 'Sand Veil' }]);
  });
});

describe('ArenaAddTeam layout', () => {
  // One preview card per row in portrait, three across otherwise.
  const renderAt = (portrait: boolean) =>
    render(
      <ArenaAddTeam
        pokemonList={pokemonList}
        moveList={moveList}
        onBack={vi.fn()}
        onScanSave={vi.fn()}
        onCreate={vi.fn()}
        portrait={portrait}
      />
    );

  const previewGrid = () => screen.getByTestId('add-team-preview-grid');

  it('stacks the preview cards in portrait', () => {
    renderAt(true);
    fireEvent.change(screen.getByPlaceholderText(/paste a Pokémon Showdown team export/i), { target: { value: SET('Garchomp') } });
    expect(previewGrid().style.gridTemplateColumns).toBe('1fr');
  });

  it('lays them out three across otherwise', () => {
    renderAt(false);
    fireEvent.change(screen.getByPlaceholderText(/paste a Pokémon Showdown team export/i), { target: { value: SET('Garchomp') } });
    expect(previewGrid().style.gridTemplateColumns).toContain('repeat(3');
  });
});

describe('ArenaAddTeam — editing a team', () => {
  const member = (selectedId: number) => ({ selectedId, nature: 'Hardy', moves: [null, null, null, null], item: null } as unknown as PokemonConfig);
  const ids = (members: PokemonConfig[]) => members.map((c) => c.selectedId);
  const confirm = vi.fn();
  const onCreate = vi.fn();
  const onScanSave = vi.fn();
  const editScreen = (team: PokemonConfig[], name = 'Rain') => (
    <ArenaAddTeam
      portrait={false} pokemonList={pokemonList} moveList={moveList} onBack={vi.fn()}
      initialName={name} initialConfigs={team} submitLabel="Save changes" onCreate={onCreate} onScanSave={onScanSave}
    />
  );
  const edit = (team: PokemonConfig[]) => render(editScreen(team));

  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('confirm', confirm);
  });

  it('opens on the team itself, and adding one keeps the others', async () => {
    edit([445, 445, 445, 445, 445].map(member));
    expect(screen.getByText(/5 Pokémon ready/i)).toBeDefined();

    fireEvent.change(screen.getByPlaceholderText('Search Pokemon...'), { target: { value: 'chariz' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Charizard/ })); });
    fireEvent.click(screen.getByText('Save changes'));
    expect(ids(onCreate.mock.calls[0][1])).toEqual([445, 445, 445, 445, 445, 6]);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('shows the same list on the Paste tab until something is pasted', () => {
    edit([member(445), member(6)]);
    fireEvent.click(screen.getByText('Paste'));
    fireEvent.click(screen.getByText('Garchomp'));
    fireEvent.click(screen.getByText('give Life Orb'));
    fireEvent.click(screen.getByText('Build'));
    fireEvent.click(screen.getByText('Save changes'));
    expect(onCreate.mock.calls[0][1].map((c: PokemonConfig) => c.item)).toEqual(['Life Orb', null]);
  });

  it('removing one by hand needs no confirmation', () => {
    edit([member(445), member(6)]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Garchomp' }));
    fireEvent.click(screen.getByText('Save changes'));
    expect(ids(onCreate.mock.calls[0][1])).toEqual([6]);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before a paste leaves the team with fewer Pokémon', () => {
    edit([member(445), member(6)]);
    fireEvent.click(screen.getByText('Paste'));
    fireEvent.click(screen.getByText('Edit paste'));
    fireEvent.change(screen.getByPlaceholderText(/paste a Pokémon Showdown team export/i), { target: { value: SET('Garchomp') } });

    fireEvent.click(screen.getByText('Save changes'));
    expect(confirm).toHaveBeenCalledWith('This team has 2 Pokémon. Replace it with 1?');
    expect(onCreate).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByText('Save changes'));
    expect(ids(onCreate.mock.calls[0][1])).toEqual([445]);
  });

  it('asks before a scan does, and passes the typed name on', async () => {
    edit([member(445), member(6)]);
    fireEvent.change(screen.getByPlaceholderText('Team name'), { target: { value: 'Sun' } });
    fireEvent.click(screen.getByText('Scan'));
    const saveScan = await screen.findByText('save scan');
    fireEvent.click(saveScan);
    expect(onScanSave).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(saveScan);
    expect(onScanSave).toHaveBeenCalledWith([{ selectedId: 445 }], 'Sun');
  });

  it('asks before it replaces what another window did to this team in the meantime', async () => {
    const { rerender } = edit([member(445)]);
    rerender(editScreen([member(445), member(6)]));
    fireEvent.click(screen.getByText('Save changes'));
    fireEvent.click(screen.getByText('Scan'));
    fireEvent.click(await screen.findByText('save scan'));
    expect(confirm.mock.calls).toEqual(Array(2).fill(['This team was changed in another window. Replace it with what is shown here?']));
    expect(onCreate).not.toHaveBeenCalled();
    expect(onScanSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Build'));
    rerender(editScreen([member(445)], 'Renamed there'));
    fireEvent.click(screen.getByText('Save changes'));
    expect(onCreate).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByText('Save changes'));
    expect(ids(onCreate.mock.calls[0][1])).toEqual([445]);
  });

  it('mounts the scan panel only once opened, then keeps it mounted across tab switches', async () => {
    edit([member(445)]);
    expect(screen.queryByText('save scan')).toBeNull();

    fireEvent.click(screen.getByText('Scan'));
    const saveScan = await screen.findByText('save scan');
    expect(saveScan).toBeTruthy();

    fireEvent.click(screen.getByText('Paste'));
    // Still mounted in the DOM (just hidden) so scanned state survives tab switches.
    expect(screen.getByText('save scan')).toBe(saveScan);
  });
});

it('adds a Pokémon in the Build tab with nothing chosen yet, in the form teams are stored in', async () => {
  const onCreate = vi.fn();
  render(<ArenaAddTeam portrait={false} pokemonList={pokemonList} moveList={moveList} onBack={vi.fn()} onScanSave={vi.fn()} onCreate={onCreate} />);
  fireEvent.click(screen.getByText('Build'));
  fireEvent.change(screen.getByPlaceholderText('Search Pokemon...'), { target: { value: 'char' } });
  await act(async () => { fireEvent.click(screen.getByText('Charizard')); });
  fireEvent.click(screen.getByText('Create team'));
  // As text: two windows compare stored Pokémon as text, so the order of the fields counts.
  expect(JSON.stringify(onCreate.mock.calls[0][1])).toBe(JSON.stringify([{
    selectedId: 6, type1: 'fire', type2: 'flying',
    baseHp: 78, baseAtk: 84, baseDef: 78, baseSpa: 109, baseSpd: 85, baseSpe: 100,
    spHp: 0, spAtk: 0, spDef: 0, spSpa: 0, spSpd: 0, spSpe: 0,
    nature: 'Hardy', moves: [null, null, null, null], activeMoveIndex: 0, abilities: ['Blaze'], activeAbility: 'Blaze', item: null, hpPercent: 100, isTypeOverridden: false,
  }]));
});
