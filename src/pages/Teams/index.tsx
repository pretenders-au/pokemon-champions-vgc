import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTeams, TeamMember, TeamWithMembers } from '@/features/teams/hooks/useTeams';
import PokemonImage from '@/components/atoms/PokemonImage';
import ItemImage from '@/components/atoms/ItemImage';
import TeamExportModal from '@/components/organisms/TeamExportModal';
import { LazyView, ScanTeamModal } from '@/components/templates/LazyView';
import { ParsedShowdownSet } from '@/features/pokemon/utils/showdown-parser';
import { resolveSets, KIND_LABEL } from '@/features/pokemon/utils/showdown-import';
import { appDex } from '@/features/pokemon/utils/appDex';
import { usePokemonList, useMoveList } from '@/features/pokemon/hooks/useDex';
import { PokemonConfig } from '@/features/pokemon/hooks/usePokemonEditor';
import { useFormat } from '@/features/formats/FormatContext';
import { useToast } from '@/hooks/useToast';
import { ToastNotification } from '@/components/atoms/ToastNotification';
import { useViewportMode } from '@/hooks/useViewportMode';
import { ArenaTeams } from '@/features/teams/components/mobile/ArenaTeams';
import { ArenaTeamsLandscape } from '@/features/teams/components/mobile/ArenaTeamsLandscape';
import { ArenaAddTeam } from '@/features/teams/components/mobile/ArenaAddTeam';
import { ArenaReviewMon } from '@/features/teams/components/mobile/ArenaReviewMon';

const TeamsPage: React.FC = () => {
  const { teams, loading: teamsLoading, error, createTeam, deleteTeam, updateTeam, saveMember } = useTeams();
  const { format } = useFormat();
  const navigate = useNavigate();
  const location = useLocation();
  // Desktop "Import team" is a full page (route), not a modal. /teams/new renders
  // the ArenaAddTeam screen in place of the team list.
  const onNewTeamRoute = location.pathname.endsWith('/teams/new');

  const pokemonList = usePokemonList(format);
  const moveList = useMoveList();
  const [exportTeam, setExportTeam] = useState<TeamWithMembers | null>(null);
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(); // undefined until first opened: not fetched yet
  const { toast } = useToast();
  const mode = useViewportMode();
  const isMobile = mode === 'arena';
  // Landscape "new team" full-screen view + which team to focus after a create.
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [editedTeam, setEditedTeam] = useState<TeamWithMembers | null>(null); // when set, the add-team page edits this team
  const [focusTeamId, setFocusTeamId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ team: TeamWithMembers; member: TeamMember } | null>(null);

  const handleImportTeam = async (sets: ParsedShowdownSet[], opts?: { name?: string; navigate?: boolean; teamId?: string }) => {
    const { members: newMembers, corrections, errors } = await resolveSets(sets.slice(0, 6), appDex(pokemonList, moveList));

    if (errors.length > 0) {
      alert(`The following terms could not be recognized:\n${errors.map((e) => `${KIND_LABEL[e.kind]}: ${e.value}`).join('\n')}`);
    }

    if (newMembers.length === 0) {
      alert('Could not find any Pokémon from the import text in our database.');
      return;
    }

    const existing = opts?.teamId ? teams.find((t) => t.id === opts.teamId) : null;
    const teamName = opts?.name?.trim() || existing?.name || (sets[0].species + "'s Team");
    let teamId: string;
    if (opts?.teamId) {
      await updateTeam(opts.teamId, () => ({ name: teamName, members: newMembers }));
      teamId = opts.teamId;
    } else {
      teamId = await createTeam(teamName, newMembers);
    }

    if (corrections.length > 0) {
      window.dispatchEvent(new CustomEvent('showdown-imported', { detail: { side: 'team', corrections } }));
    }

    if (opts?.navigate !== false) navigate(`/teams/${teamId}`);
    return teamId;
  };

  const handleSavePlayerTeam = async (members: PokemonConfig[], name: string) => {
    if (!members.length) return;
    const first = pokemonList.find(p => p.id === members[0].selectedId);
    const teamId = await createTeam(name.trim() || `${first?.nameEn ?? 'Scanned'}'s Team`, members);
    if (mode === 'arena-landscape') finishAddTeam(teamId);
    else navigate(`/teams/${teamId}`);
  };

  // An editor stays open on a team that another tab deletes, and saving brings the team back.
  const asStored = (team: TeamWithMembers) => teams.find((t) => t.id === team.id) ?? team;

  const handleSaveReviewedMon = async (config: PokemonConfig) => {
    if (reviewTarget && await saveMember(reviewTarget.team, reviewTarget.member, config)) setReviewTarget(null);
  };

  const handleDeleteTeam = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete the team "${name}"?`)) {
      await deleteTeam(id);
      setReviewTarget(null); // may still be open behind the upright layout
    }
  };

  const editTeam = editedTeam && asStored(editedTeam);
  const closeAddTeam = () => { setCreatingTeam(false); setEditedTeam(null); };
  const finishAddTeam = (teamId: string) => { setFocusTeamId(teamId); closeAddTeam(); };

  // Shared by the landscape and portrait ArenaAddTeam full-screen flows.
  const handleAddTeamCreate = async (name: string, members: PokemonConfig[]) => {
    if (editTeam) {
      await updateTeam(editTeam.id, () => ({ name: name.trim() || editTeam.name, members }));
      finishAddTeam(editTeam.id);
    } else {
      const nm = name.trim() || `${pokemonList.find((p) => p.id === members[0]?.selectedId)?.nameEn ?? 'New'}'s Team`;
      finishAddTeam(await createTeam(nm, members));
    }
  };
  const handleAddTeamScanSave = (members: PokemonConfig[], name: string) =>
    editTeam ? handleAddTeamCreate(name, members) : handleSavePlayerTeam(members, name);

  // Desktop /teams/new page: create then land on the new team's detail.
  const handleCreateFromNewPage = async (name: string, members: PokemonConfig[]) => {
    const nm = name.trim() || `${pokemonList.find((p) => p.id === members[0]?.selectedId)?.nameEn ?? 'New'}'s Team`;
    const id = await createTeam(nm, members);
    navigate(`/teams/${id}`);
  };

  // ponytail: shared modals for both mobile frames; landscape = master-detail, portrait = card list
  if (isMobile || mode === 'arena-landscape') {
    return (
      <>
        {creatingTeam ? (
          <ArenaAddTeam
            portrait={isMobile}
            pokemonList={pokemonList}
            moveList={moveList}
            initialName={editTeam?.name}
            initialConfigs={editTeam ? editTeam.members.map((m) => m.configuration) : undefined}
            submitLabel={editTeam ? 'Save changes' : undefined}
            onBack={closeAddTeam}
            onScanSave={handleAddTeamScanSave}
            onCreate={handleAddTeamCreate}
          />
        ) : mode === 'arena-landscape' ? (
          reviewTarget ? (
            <ArenaReviewMon
              portrait={false}
              member={reviewTarget.member}
              teamName={asStored(reviewTarget.team).name}
              pokemonList={pokemonList}
              moveList={moveList}
              onBack={() => setReviewTarget(null)}
              onSave={handleSaveReviewedMon}
              onSendToCalc={() => navigate('/')}
            />
          ) : (
            <ArenaTeamsLandscape
              teams={teams} pokemonList={pokemonList} loading={teamsLoading} error={error}
              onNew={() => setCreatingTeam(true)}
              focusId={focusTeamId}
              onEdit={(team) => { setEditedTeam(team); setCreatingTeam(true); }}
              onDelete={handleDeleteTeam}
              onExport={setExportTeam}
              onReviewMon={(team, member) => setReviewTarget({ team, member })}
            />
          )
        ) : (
          <ArenaTeams
            teams={teams} loading={teamsLoading} error={error}
            onNew={() => setCreatingTeam(true)}
            onOpen={(id) => navigate(`/teams/${id}`)}
            onExport={(team) => setExportTeam(team)}
            onDelete={handleDeleteTeam}
          />
        )}
        {exportTeam && (
          <TeamExportModal
            isOpen={!!exportTeam}
            onClose={() => setExportTeam(null)}
            teamName={exportTeam.name}
            members={exportTeam.members.map(m => ({
              configuration: m.configuration,
              speciesName: pokemonList.find(p => p.id === m.configuration.selectedId)?.nameEn || 'Unknown'
            }))}
          />
        )}
        <ToastNotification message={toast} />
      </>
    );
  }

  if (teamsLoading) {
    return <div className="container mx-auto p-4 max-w-4xl text-center text-ink-2">Loading teams...</div>;
  }

  if (error) {
    return <div className="container mx-auto p-4 max-w-4xl text-danger">Error: {error}</div>;
  }

  if (onNewTeamRoute) {
    return (
      <div className="h-[calc(100vh_-_8rem)] max-w-5xl mx-auto">
        <ArenaAddTeam
          portrait={false}
          pokemonList={pokemonList}
          moveList={moveList}
          initialMethod="paste"
          onBack={() => navigate('/teams')}
          onScanSave={handleSavePlayerTeam}
          onCreate={handleCreateFromNewPage}
        />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-ink-1">Teams</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setIsScanModalOpen(true)}
            className="px-4 py-2 rounded bg-inset text-ink-1 border border-line-2 hover:bg-raise"
          >
            Scan team
          </button>
          <button
            onClick={() => navigate('/teams/new')}
            className="bg-accent text-accent-ink px-4 py-2 rounded-lg hover:bg-accent-hover transition-colors"
          >
            Import team
          </button>
        </div>
      </div>

      {teams.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border border-line">
          <p className="text-ink-3 mb-4">You haven't created any teams yet.</p>
          <button
            onClick={() => navigate('/teams/new')}
            className="text-accent font-semibold hover:underline"
          >
            Create your first team
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {teams.map((team) => (
            <div key={team.id} className="bg-card rounded-xl border border-line overflow-hidden flex flex-col">
              <div className="p-4 flex-1">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-bold text-ink-1 line-clamp-1" title={team.name}>
                    {team.name}
                  </h3>
                  <span className="text-xs text-ink-3 whitespace-nowrap bg-inset px-2 py-1 rounded-full">
                    {team.members.length} / 6
                  </span>
                </div>
                <p className="text-sm text-ink-3 mb-4">
                  Created {team.createdAt.toLocaleDateString()}
                </p>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  {team.members.slice(0, 6).map((member) => (
                    <div
                      key={member.id}
                      className="bg-inset border border-line p-1 rounded flex items-center justify-center gap-1"
                      title={member.configuration.nature}
                    >
                      <PokemonImage
                        id={member.configuration.selectedId!}
                        name={member.configuration.activeAbility || "pokemon"}
                        className="w-16 h-16"
                      />
                      <ItemImage
                        name={member.configuration.item}
                        className="w-6 h-6"
                        title={member.configuration.item || "No Item"}
                      />
                    </div>
                  ))}
                  {team.members.length === 0 && (
                    <span className="text-sm italic text-ink-4">Empty team</span>
                  )}
                </div>
              </div>
              <div className="bg-inset px-4 py-3 border-t border-line flex justify-between">
                <div className="flex gap-4">
                  <Link
                    to={`/teams/${team.id}`}
                    className="text-accent hover:text-accent-hover font-medium text-sm transition-colors"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => setExportTeam(team)}
                    className="text-accent hover:text-accent-hover font-medium text-sm transition-colors"
                  >
                    Export
                  </button>
                </div>
                <button
                  onClick={() => handleDeleteTeam(team.id, team.name)}
                  className="text-danger hover:underline font-medium text-sm transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {exportTeam && (
        <TeamExportModal
          isOpen={!!exportTeam}
          onClose={() => setExportTeam(null)}
          teamName={exportTeam.name}
          members={exportTeam.members.map(m => ({
            configuration: m.configuration,
            speciesName: pokemonList.find(p => p.id === m.configuration.selectedId)?.nameEn || 'Unknown'
          }))}
        />
      )}

      {isScanModalOpen !== undefined && (
        <LazyView>
          <ScanTeamModal
            isOpen={isScanModalOpen}
            onClose={() => setIsScanModalOpen(false)}
            pokemonList={pokemonList}
            host={{ kind: 'import', onImport: handleImportTeam }}
          />
        </LazyView>
      )}
      <ToastNotification message={toast} />
    </div>
  );
};

export default TeamsPage;
