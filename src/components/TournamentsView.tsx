import React, { useMemo, useState } from 'react';
import { Calendar, Play, Plus, Trash2, Trophy, Users, X } from 'lucide-react';
import { Team, Tournament, TournamentFixture } from '../types/cricket';
import { computeTournamentStandings } from '../utils/storage';
import { TeamLogo } from './TeamLogo';

interface TournamentsViewProps {
  teams: Team[];
  tournaments: Tournament[];
  onSaveTournaments: (next: Tournament[]) => void;
  onSaveNewTeam: (team: Team) => void;
  onStartFixtureMatch: (tournament: Tournament, fixture: TournamentFixture) => void;
}

const TEAM_COLORS = ['#2563EB', '#F97316', '#16A34A', '#DC2626', '#EAB308', '#7C3AED'];

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  teams,
  tournaments,
  onSaveTournaments,
  onSaveNewTeam,
  onStartFixtureMatch,
}) => {
  const [selectedId, setSelectedId] = useState<string>(tournaments[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);

  // Create tournament draft
  const [nameDraft, setNameDraft] = useState('');
  const [oversInput, setOversInput] = useState('10');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>(
    teams.slice(0, Math.min(4, teams.length)).map((t) => t.id)
  );
  const [autoRoundRobin, setAutoRoundRobin] = useState(true);

  // Quick add permanent team inside Tournament modal / active view
  const [inlineTeamOpen, setInlineTeamOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [newTeamColor, setNewTeamColor] = useState('#F97316');

  // Add fixture draft
  const [addFixTeamA, setAddFixTeamA] = useState('');
  const [addFixTeamB, setAddFixTeamB] = useState('');

  // Add existing saved team into active tournament
  const [teamToAddId, setTeamToAddId] = useState('');

  const teamsMap = useMemo(() => {
    const map: Record<string, Team> = {};
    teams.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teams]);

  const activeTournament =
    tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null;

  const standings = useMemo(() => {
    if (!activeTournament) return [];
    return computeTournamentStandings(activeTournament, teamsMap);
  }, [activeTournament, teamsMap]);

  const teamsNotInActiveTournament = useMemo(() => {
    if (!activeTournament) return [];
    return teams.filter((t) => !activeTournament.teamIds.includes(t.id));
  }, [activeTournament, teams]);

  const handleToggleTeam = (id: string) => {
    setSelectedTeamIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddPermanentTeamInsideTournament = (addToActiveTournament: boolean) => {
    const cleanName = newTeamName.trim();
    if (!cleanName) return;
    const cleanShort =
      newTeamShort.trim().toUpperCase().slice(0, 4) ||
      cleanName
        .replace(/[^a-zA-Z0-9]/g, '')
        .slice(0, 3)
        .toUpperCase() ||
      'TM';
    const created: Team = {
      id: `team_${Date.now()}`,
      name: cleanName,
      shortName: cleanShort,
      color: newTeamColor,
      logoStyle: 'shield',
      players: [],
    };
    onSaveNewTeam(created);
    setSelectedTeamIds((prev) => [...prev, created.id]);

    if (addToActiveTournament && activeTournament) {
      const next = tournaments.map((t) =>
        t.id === activeTournament.id ? { ...t, teamIds: [...t.teamIds, created.id] } : t
      );
      onSaveTournaments(next);
    }

    setNewTeamName('');
    setNewTeamShort('');
    setInlineTeamOpen(false);
  };

  const handleAddSavedTeamToActive = (teamId: string) => {
    if (!activeTournament || !teamId) return;
    if (activeTournament.teamIds.includes(teamId)) return;
    const next = tournaments.map((t) =>
      t.id === activeTournament.id ? { ...t, teamIds: [...t.teamIds, teamId] } : t
    );
    onSaveTournaments(next);
    setTeamToAddId('');
  };

  const handleCreateTournament = () => {
    if (selectedTeamIds.length < 2) return;
    const parsedOvers = Math.max(1, Math.min(99, parseInt(oversInput, 10) || 10));
    const fixtures: TournamentFixture[] = [];
    if (autoRoundRobin) {
      let matchNum = 1;
      for (let i = 0; i < selectedTeamIds.length; i++) {
        for (let j = i + 1; j < selectedTeamIds.length; j++) {
          fixtures.push({
            id: `fix_${Date.now()}_${matchNum}`,
            teamAId: selectedTeamIds[i],
            teamBId: selectedTeamIds[j],
            scheduledLabel: `Match ${matchNum}`,
            status: 'scheduled',
          });
          matchNum += 1;
        }
      }
    }

    const created: Tournament = {
      id: `tour_${Date.now()}`,
      name: nameDraft.trim() || 'Champions Trophy',
      formatLabel:
        parsedOvers === 20 ? 'T20' : parsedOvers === 50 ? 'ODI' : `${parsedOvers} Overs`,
      oversLimit: parsedOvers,
      teamIds: selectedTeamIds,
      fixtures,
      createdAt: Date.now(),
    };

    const next = [created, ...tournaments];
    onSaveTournaments(next);
    setSelectedId(created.id);
    setCreateOpen(false);
  };

  const handleDeleteTournament = (id: string) => {
    const next = tournaments.filter((t) => t.id !== id);
    onSaveTournaments(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? '');
    }
  };

  const handleAddCustomFixture = () => {
    if (!activeTournament) return;
    const tA = addFixTeamA || activeTournament.teamIds[0];
    const tB =
      addFixTeamB ||
      activeTournament.teamIds.find((x) => x !== tA) ||
      activeTournament.teamIds[1];
    if (!tA || !tB || tA === tB) return;

    const newFix: TournamentFixture = {
      id: `fix_${Date.now()}`,
      teamAId: tA,
      teamBId: tB,
      scheduledLabel: `Match ${activeTournament.fixtures.length + 1}`,
      status: 'scheduled',
    };

    const next = tournaments.map((t) =>
      t.id === activeTournament.id ? { ...t, fixtures: [...t.fixtures, newFix] } : t
    );
    onSaveTournaments(next);
  };

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      <div className="broadcast-panel rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase text-white">
            Tournament Center
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Create tournaments with custom overs, add permanent teams, schedule matches, and track standings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setNameDraft('');
            setOversInput('10');
            setSelectedTeamIds(teams.slice(0, Math.min(4, teams.length)).map((t) => t.id));
            setInlineTeamOpen(false);
            setCreateOpen(true);
          }}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-colors"
        >
          <Plus size={16} />
          <span>Create Tournament</span>
        </button>
      </div>

      {tournaments.length === 0 ? (
        <div className="broadcast-panel rounded-xl p-10 text-center space-y-3">
          <Trophy size={36} className="mx-auto text-amber-400 opacity-80" />
          <h3 className="font-display text-xl font-bold uppercase text-white">No Tournaments Yet</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Create a tournament with custom overs, add teams, and track matches & points table automatically.
          </p>
          <button
            type="button"
            onClick={() => {
              setNameDraft('');
              setOversInput('10');
              setSelectedTeamIds(teams.map((t) => t.id));
              setCreateOpen(true);
            }}
            className="px-4 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-sm"
          >
            Create First Tournament
          </button>
        </div>
      ) : (
        <>
          {/* Tournament Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {tournaments.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  activeTournament?.id === t.id
                    ? 'bg-orange-500 text-slate-950 border-orange-400'
                    : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
                }`}
              >
                {t.name} · {t.oversLimit} Overs
              </button>
            ))}
          </div>

          {activeTournament && (
            <div className="space-y-4">
              {/* Quick Add Team to Active Tournament Bar */}
              <div className="broadcast-panel rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Users size={15} className="text-amber-400" />
                  <span>
                    <strong className="text-white">{activeTournament.teamIds.length}</strong> Teams in{' '}
                    <strong className="text-amber-400">{activeTournament.name}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {teamsNotInActiveTournament.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={teamToAddId || teamsNotInActiveTournament[0]?.id || ''}
                        onChange={(e) => setTeamToAddId(e.target.value)}
                        className="h-9 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                      >
                        {teamsNotInActiveTournament.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddSavedTeamToActive(
                            teamToAddId || teamsNotInActiveTournament[0]?.id || ''
                          )
                        }
                        className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                      >
                        + Add Saved Team
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setInlineTeamOpen(!inlineTeamOpen)}
                    className="h-9 px-3 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 border border-orange-500/40 text-xs font-semibold text-orange-300 flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>New Team</span>
                  </button>
                </div>
              </div>

              {inlineTeamOpen && !createOpen && (
                <div className="broadcast-panel rounded-xl p-4 border-orange-500/40 space-y-3">
                  <div className="text-xs font-bold uppercase text-orange-400">
                    Add New Permanent Team & Join {activeTournament.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="Team Name"
                      className="flex-1 min-w-[160px] h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white"
                    />
                    <input
                      type="text"
                      maxLength={4}
                      value={newTeamShort}
                      onChange={(e) => setNewTeamShort(e.target.value.toUpperCase())}
                      placeholder="Code"
                      className="w-24 h-10 px-3 rounded-lg bg-slate-950 border border-white/15 font-mono text-sm text-white uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddPermanentTeamInsideTournament(true)}
                      className="h-10 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-bold text-slate-950"
                    >
                      Save & Add Team
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Standings Table (6 cols) */}
                <div className="lg:col-span-6 broadcast-panel rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-950/70 border-b border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Trophy size={16} className="text-amber-400" />
                      <span className="font-display text-lg font-bold uppercase text-white">
                        Standings · {activeTournament.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTournament(activeTournament.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-400 hover:bg-white/5"
                      title="Delete tournament"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase text-slate-400 bg-slate-900/40">
                          <th className="py-2.5 px-4 font-semibold">#</th>
                          <th className="py-2.5 px-2 font-semibold">Team</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">P</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">W</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">L</th>
                          <th className="py-2.5 px-2.5 font-semibold text-right">Pts</th>
                          <th className="py-2.5 px-4 font-semibold text-right">NRR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-sm">
                        {standings.map((row, idx) => (
                          <tr key={row.teamId} className="hover:bg-white/[0.02]">
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-400">{idx + 1}</td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-2">
                                <TeamLogo team={row.team} size="sm" />
                                <span className="font-medium text-white">{row.team.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-300">
                              {row.played}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-emerald-400">
                              {row.won}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-400">
                              {row.lost}
                            </td>
                            <td className="py-2.5 px-2.5 text-right font-mono font-bold tabular-nums text-amber-400">
                              {row.points}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-300">
                              {row.nrr >= 0 ? `+${row.nrr.toFixed(3)}` : row.nrr.toFixed(3)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Fixtures & Results (6 cols) */}
                <div className="lg:col-span-6 broadcast-panel rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-950/70 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-orange-400" />
                      <span className="font-display text-lg font-bold uppercase text-white">
                        Matches & Schedule
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{activeTournament.oversLimit} Overs</span>
                  </div>

                  {/* Add fixture bar */}
                  <div className="px-4 py-3 bg-slate-900/50 border-b border-white/10 flex flex-wrap items-center gap-2">
                    <select
                      value={addFixTeamA || activeTournament.teamIds[0] || ''}
                      onChange={(e) => setAddFixTeamA(e.target.value)}
                      className="flex-1 min-w-[110px] h-9 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                    >
                      {activeTournament.teamIds.map((id) => (
                        <option key={id} value={id}>
                          {teamsMap[id]?.name ?? id}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-slate-500 font-bold">vs</span>
                    <select
                      value={
                        addFixTeamB ||
                        activeTournament.teamIds.find(
                          (x) => x !== (addFixTeamA || activeTournament.teamIds[0])
                        ) ||
                        ''
                      }
                      onChange={(e) => setAddFixTeamB(e.target.value)}
                      className="flex-1 min-w-[110px] h-9 px-2.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
                    >
                      {activeTournament.teamIds.map((id) => (
                        <option key={id} value={id}>
                          {teamsMap[id]?.name ?? id}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddCustomFixture}
                      className="h-9 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0"
                    >
                      + Add Match
                    </button>
                  </div>

                  <div className="divide-y divide-white/10 max-h-[480px] overflow-y-auto">
                    {activeTournament.fixtures.map((fix) => {
                      const tA = teamsMap[fix.teamAId];
                      const tB = teamsMap[fix.teamBId];
                      if (!tA || !tB) return null;
                      return (
                        <div key={fix.id} className="p-4 flex items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="text-[11px] font-medium text-slate-400">
                              {fix.scheduledLabel} ·{' '}
                              <span
                                className={
                                  fix.status === 'completed'
                                    ? 'text-emerald-400'
                                    : fix.status === 'live'
                                    ? 'text-orange-400'
                                    : 'text-slate-400'
                                }
                              >
                                {fix.status === 'completed'
                                  ? 'Result'
                                  : fix.status === 'live'
                                  ? 'In Progress'
                                  : 'Scheduled'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-white">
                              <span>{tA.shortName}</span>
                              {fix.teamAScoreSummary && (
                                <span className="font-mono text-xs text-amber-400">
                                  ({fix.teamAScoreSummary})
                                </span>
                              )}
                              <span className="text-slate-500">vs</span>
                              <span>{tB.shortName}</span>
                              {fix.teamBScoreSummary && (
                                <span className="font-mono text-xs text-amber-400">
                                  ({fix.teamBScoreSummary})
                                </span>
                              )}
                            </div>
                            {fix.resultText && (
                              <div className="text-xs text-amber-300 font-medium">{fix.resultText}</div>
                            )}
                          </div>

                          {fix.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => onStartFixtureMatch(activeTournament, fix)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shrink-0"
                            >
                              <Play size={13} fill="currentColor" />
                              <span>Score Match</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Tournament Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase text-white">
                Create Tournament
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Tournament Name</label>
                <input
                  type="text"
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Enter Tournament Name..."
                  className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Match Overs</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={oversInput}
                  onChange={(e) => setOversInput(e.target.value)}
                  placeholder="Overs"
                  className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-orange-500/50 font-mono text-sm font-bold text-white text-center"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-slate-400">
                  Participating Teams (select at least 2)
                </label>
                <button
                  type="button"
                  onClick={() => setInlineTeamOpen(!inlineTeamOpen)}
                  className="text-xs font-semibold text-orange-400 hover:text-orange-300 flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add New Team</span>
                </button>
              </div>

              {inlineTeamOpen && (
                <div className="p-3 rounded-xl bg-slate-950 border border-orange-500/40 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="New Team Name"
                      className="flex-1 h-9 px-2.5 rounded bg-slate-900 border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      maxLength={4}
                      value={newTeamShort}
                      onChange={(e) => setNewTeamShort(e.target.value.toUpperCase())}
                      placeholder="Code"
                      className="w-20 h-9 px-2.5 rounded bg-slate-900 border border-white/15 font-mono text-xs text-white uppercase"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      {TEAM_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewTeamColor(c)}
                          className={`w-5 h-5 rounded border ${
                            newTeamColor === c ? 'border-white' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddPermanentTeamInsideTournament(false)}
                      className="px-3 py-1.5 rounded bg-orange-500 text-slate-950 font-bold text-xs"
                    >
                      Save & Select Team
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                {teams.map((t) => {
                  const active = selectedTeamIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleToggleTeam(t.id)}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-orange-500/15 border-orange-500/60 text-white'
                          : 'bg-slate-900 border-white/10 text-slate-400'
                      }`}
                    >
                      <TeamLogo team={t} size="sm" />
                      <span className="text-xs font-semibold truncate">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={autoRoundRobin}
                onChange={(e) => setAutoRoundRobin(e.target.checked)}
                className="accent-orange-500"
              />
              <span>Automatically generate Round-Robin fixtures</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectedTeamIds.length < 2}
                onClick={handleCreateTournament}
                className="px-5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-sm font-bold text-slate-950"
              >
                Create Tournament
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
