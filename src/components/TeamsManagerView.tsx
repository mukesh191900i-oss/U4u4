import React, { useState } from 'react';
import { Edit3, Play, Plus, Save, Trash2, X } from 'lucide-react';
import { LogoStyle, PlayerRole, Team } from '../types/cricket';
import { TeamLogo } from './TeamLogo';

interface TeamsManagerViewProps {
  teams: Team[];
  onSaveTeams: (next: Team[]) => void;
  onLoadTeamInMatch: (teamId: string) => void;
}

const ROLES: PlayerRole[] = ['BAT', 'WK', 'AR', 'BOWL'];
const LOGO_STYLES: LogoStyle[] = ['shield', 'crown', 'star', 'flame', 'bolt', 'lion'];
const COLORS = ['#2563EB', '#EAB308', '#DC2626', '#16A34A', '#F97316', '#0891B2', '#7C3AED', '#EC4899'];

export const TeamsManagerView: React.FC<TeamsManagerViewProps> = ({
  teams,
  onSaveTeams,
  onLoadTeamInMatch,
}) => {
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>('BAT');

  const handleCreateTeam = () => {
    const id = `team_${Date.now()}`;
    setEditingTeam({
      id,
      name: '',
      shortName: '',
      color: '#F97316',
      logoStyle: 'shield',
      players: [],
    });
    setNewPlayerName('');
  };

  const handleEditTeam = (team: Team) => {
    setEditingTeam(JSON.parse(JSON.stringify(team)));
    setNewPlayerName('');
  };

  const handleAddPlayerToDraft = () => {
    if (!editingTeam) return;
    const clean = newPlayerName.trim();
    if (!clean) return;
    const nextPlayers = [
      ...editingTeam.players,
      {
        id: `${editingTeam.id}_p_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        role: newPlayerRole,
        isKeeper: newPlayerRole === 'WK',
      },
    ];
    setEditingTeam({ ...editingTeam, players: nextPlayers });
    setNewPlayerName('');
  };

  const handleRemovePlayerFromDraft = (playerId: string) => {
    if (!editingTeam) return;
    setEditingTeam({
      ...editingTeam,
      players: editingTeam.players.filter((p) => p.id !== playerId),
    });
  };

  const handleSaveDraft = () => {
    if (!editingTeam) return;
    const cleanName = editingTeam.name.trim() || 'New Team';
    const cleanShort =
      editingTeam.shortName.trim().toUpperCase().slice(0, 4) ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase() ||
      'TM';

    const cleaned: Team = {
      ...editingTeam,
      name: cleanName,
      shortName: cleanShort,
      players: editingTeam.players
        .map((p) => ({ ...p, name: p.name.trim() }))
        .filter((p) => p.name.length > 0),
    };
    const exists = teams.some((t) => t.id === cleaned.id);
    const next = exists
      ? teams.map((t) => (t.id === cleaned.id ? cleaned : t))
      : [...teams, cleaned];
    onSaveTeams(next);
    setEditingTeam(null);
  };

  const handleDeleteTeam = (id: string) => {
    if (teams.length <= 2) return;
    onSaveTeams(teams.filter((t) => t.id !== id));
    setConfirmDeleteId(null);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingTeam) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditingTeam({ ...editingTeam, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <div className="broadcast-panel rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase text-white">
            Saved Teams
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Add permanent teams saved in your browser. Players can be pre-added here or typed live during matches.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateTeam}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-colors"
        >
          <Plus size={16} />
          <span>Add New Team</span>
        </button>
      </div>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {teams.map((team) => (
          <div key={team.id} className="broadcast-panel rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <TeamLogo team={team} size="lg" />
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold uppercase text-white truncate">
                    {team.name}
                  </h3>
                  <div className="text-xs text-slate-400">
                    {team.shortName} ·{' '}
                    {team.players.length > 0
                      ? `${team.players.length} Saved Players`
                      : 'Enter players on match start'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEditTeam(team)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                  title="Edit team and players"
                >
                  <Edit3 size={15} />
                </button>
                {teams.length > 2 && (
                  <>
                    {confirmDeleteId === team.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(team.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(team.id)}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-red-600/30 text-slate-400 hover:text-red-300 transition-colors"
                        title="Delete team"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {team.players.length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-300 pt-2 border-t border-white/10">
                {team.players.map((p, idx) => (
                  <div key={p.id} className="truncate py-0.5 flex items-center justify-between gap-1">
                    <span className="truncate">
                      <span className="text-slate-500 font-mono mr-1">{idx + 1}.</span>
                      {p.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{p.role}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                type="button"
                onClick={() => onLoadTeamInMatch(team.id)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-orange-500 hover:text-slate-950 text-xs font-semibold text-amber-400 flex items-center gap-1.5 transition-colors"
              >
                <Play size={13} fill="currentColor" />
                <span>Load into Match</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Team & Optional Player Roster Editor Modal */}
      {editingTeam && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-950/80 border-b border-white/10 flex items-center justify-between shrink-0">
              <h3 className="font-display text-xl font-bold uppercase text-white">
                Save Permanent Team
              </h3>
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="flex flex-wrap items-center gap-4">
                <TeamLogo
                  team={{
                    ...editingTeam,
                    name: editingTeam.name || 'Team',
                    shortName: editingTeam.shortName || 'TM',
                  }}
                  size="xl"
                />
                <div className="flex-1 min-w-[200px] grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs text-slate-400 mb-1">Team Name</label>
                    <input
                      type="text"
                      autoFocus
                      value={editingTeam.name}
                      onChange={(e) => setEditingTeam({ ...editingTeam, name: e.target.value })}
                      placeholder="Enter team name..."
                      className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Short Code</label>
                    <input
                      type="text"
                      maxLength={4}
                      value={editingTeam.shortName}
                      onChange={(e) =>
                        setEditingTeam({ ...editingTeam, shortName: e.target.value.toUpperCase() })
                      }
                      placeholder="ABC"
                      className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm font-mono text-white uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditingTeam({ ...editingTeam, color: c })}
                      className={`w-7 h-7 rounded-md border-2 ${
                        editingTeam.color === c ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer">
                    Upload Logo
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {editingTeam.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setEditingTeam({ ...editingTeam, logoDataUrl: undefined })}
                      className="text-xs text-red-400"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-6 gap-2">
                {LOGO_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      setEditingTeam({ ...editingTeam, logoStyle: st, logoDataUrl: undefined })
                    }
                    className={`h-8 rounded text-xs capitalize border ${
                      editingTeam.logoStyle === st && !editingTeam.logoDataUrl
                        ? 'bg-orange-500 text-slate-950 border-orange-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-white/10'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Optional Player Adder */}
              <div className="space-y-2.5 pt-3 border-t border-white/10">
                <div className="text-xs font-semibold text-amber-400 uppercase">
                  Team Players (Optional — you can also type players during match)
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddPlayerToDraft();
                    }}
                    placeholder="Type player name..."
                    className="flex-1 h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                  />
                  <select
                    value={newPlayerRole}
                    onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}
                    className="w-20 h-10 px-2 rounded-lg bg-slate-900 border border-white/15 text-xs font-mono text-slate-200"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPlayerToDraft}
                    className="h-10 px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0"
                  >
                    + Add
                  </button>
                </div>

                {editingTeam.players.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {editingTeam.players.map((p, idx) => (
                      <div key={p.id} className="flex items-center gap-2">
                        <span className="w-6 text-right font-mono text-xs text-slate-500">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => {
                            const nextPlayers = editingTeam.players.map((pl) =>
                              pl.id === p.id ? { ...pl, name: e.target.value } : pl
                            );
                            setEditingTeam({ ...editingTeam, players: nextPlayers });
                          }}
                          className="flex-1 h-9 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePlayerFromDraft(p.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-400"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 bg-slate-950/80 border-t border-white/10 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-sm font-bold text-slate-950 flex items-center gap-1.5"
              >
                <Save size={15} />
                <span>Save Team Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
