// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TeamImportSelector } from './TeamImportSelector';

// Mock PokemonImage and ItemImage
vi.mock('@/components/atoms/PokemonImage', () => ({
  default: ({ id, className }: any) => <div data-testid="pokemon-image" data-id={id} className={className} />
}));

vi.mock('@/components/atoms/ItemImage', () => ({
  default: ({ name, className }: any) => <div data-testid="item-image" data-name={name} className={className} />
}));

// Mock useTeams hook
let mockTeams: any[] = [];
let mockLoading = false;

vi.mock('@/features/teams/hooks/useTeams', () => ({
  useTeams: () => ({
    teams: mockTeams,
    loading: mockLoading
  })
}));

describe('TeamImportSelector', () => {
  const mockPokemonList = [
    { id: 591, nameEn: 'Amoonguss', nameZh: '敗露球菇' },
    { id: 6, nameEn: 'Charizard', nameZh: '噴火龍' }
  ];

  const mockOnSelect = vi.fn();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    mockOnSelect.mockClear();
    mockOnClose.mockClear();
    mockTeams = [];
    mockLoading = false;
  });

  it('renders loading state when loading is true', () => {
    mockLoading = true;
    render(
      <TeamImportSelector 
        pokemonList={mockPokemonList}
        onSelect={mockOnSelect}
        onClose={mockOnClose}
      />
    );
    expect(screen.getByText('Loading teams...')).toBeDefined();
  });

  it('renders empty state when there are no teams, with a link that stays inside the app', () => {
    render(
      <MemoryRouter basename="/app" initialEntries={['/app/']}>
        <TeamImportSelector
          pokemonList={mockPokemonList}
          onSelect={mockOnSelect}
          onClose={mockOnClose}
        />
      </MemoryRouter>
    );
    expect(screen.getByText('No teams found')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Go to team builder' }).getAttribute('href')).toBe('/app/teams');
  });

  it('renders team select options and member list with resolved species name', () => {
    mockTeams = [
      {
        id: 'team-1',
        name: 'My VGC Team',
        members: [
          {
            id: 'member-1',
            configuration: {
              selectedId: 591,
              nature: 'Bold',
              activeAbility: 'Regenerator',
              item: 'Rocky Helmet'
            }
          }
        ]
      }
    ];

    render(
      <TeamImportSelector 
        pokemonList={mockPokemonList}
        onSelect={mockOnSelect}
        onClose={mockOnClose}
      />
    );

    // Verify team name is in selector option
    expect(screen.getByRole('option', { name: 'My VGC Team' })).toBeDefined();

    // Verify resolved species name is rendered
    expect(screen.getByText('敗露球菇 / Amoonguss')).toBeDefined();

    // Verify nature and ability are rendered as metadata
    expect(screen.getByText('Bold • Regenerator')).toBeDefined();
  });

  it('shows the first team when the one it shows is deleted in another window', () => {
    const team = (id: string, name: string, selectedId: number) => ({ id, name, members: [{ id: `${id}-1`, configuration: { selectedId, nature: 'Bold' } }] });
    const picker = () => <TeamImportSelector pokemonList={mockPokemonList} onSelect={mockOnSelect} onClose={mockOnClose} />;
    mockTeams = [team('sun', 'Sun', 6), team('rain', 'Rain', 591), team('snow', 'Snow', 591)];
    const { rerender } = render(picker());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'rain' } });
    expect(screen.getByText('敗露球菇 / Amoonguss')).toBeDefined();

    mockTeams = [mockTeams[0], mockTeams[2]];
    rerender(picker());
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('sun');
    expect(screen.getByText('噴火龍 / Charizard')).toBeDefined();
  });

  it('keeps showing the same team when another window adds one in front of it', () => {
    const picker = () => <TeamImportSelector pokemonList={mockPokemonList} onSelect={mockOnSelect} onClose={mockOnClose} />;
    mockTeams = [{ id: 'sun', name: 'Sun', members: [] }];
    const { rerender } = render(picker());
    mockTeams = [{ id: 'rain', name: 'Rain', members: [] }, ...mockTeams];
    rerender(picker());
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('sun');
  });

  it('calls onSelect and onClose when a member is clicked', () => {
    const memberConfig = {
      selectedId: 6,
      nature: 'Jolly',
      activeAbility: 'Solar Power',
      item: 'Charizardite Y'
    };

    mockTeams = [
      {
        id: 'team-1',
        name: 'My VGC Team',
        members: [
          {
            id: 'member-2',
            configuration: memberConfig
          }
        ]
      }
    ];

    render(
      <TeamImportSelector 
        pokemonList={mockPokemonList}
        onSelect={mockOnSelect}
        onClose={mockOnClose}
      />
    );

    const button = screen.getByRole('button', { name: /噴火龍 \/ Charizard/ });
    fireEvent.click(button);

    expect(mockOnSelect).toHaveBeenCalledWith(memberConfig);
    expect(mockOnClose).toHaveBeenCalled();
  });
});
