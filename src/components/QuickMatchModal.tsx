import React, { useEffect, useState } from 'react';
import { Play, Plus, Trophy, X } from 'lucide-react';
import { MatchState, Team, Tournament } from '../types/cricket';
import { createMatch } from '../engine/cricketEngine';
import { TeamLogo } from './TeamLogo';

interface QuickMatchModalProps {
  open: boolean;
  teams: Team[];
  tournaments: Tournament[];
  initialTeamAId?: string;
  initialTeamBId?: string;
  initialOvers?: number;
  initialTitle?: string;
  tournamentId?: string;
  tournamentFixtureId?: string;
  onClose: () => void;
  onStartMatch: (match: MatchState) => void;
  onSaveNewTeam: (team: Team) => void;
  onCreateOrLinkTournamentFixture: (params: {
    existingTournamentId?: string;
    newTournamentName?: string;
    oversLimit: number;
    teamA: Team;
    teamB: Team;
    matchId: string;
  }) => { tournamentId: string; fixtureId: string; title: string };
}

const OVER_PRESETS = [4, 6, 8, 10, 12, 15, 20, 50];
const TEAM_COLORS = ['#2563EB', '#F97316', '#16A34A', '#DC2626', '#EAB308', '#7C3AED'];

export const QuickMatchModal: React.FC<QuickMatchModalProps> = ({
  open,
  teams,
  tournaments,
  initialTeamAId,
  initialTeamBId,
  initialOvers,
  initialTitle,
  tournamentId,
  tournamentFixtureId,
  onClose,
  onStartMatch,
  onSaveNewTeam,
  onCreateOrLinkTournamentFixture,
}) => {
  const [teamAId, setTeamAId] = useState<string>(initialTeamAId ?? teams[0]?.id ?? '');
  const [teamBId, setTeamBId] = useState<string>(initialTeamBId ?? teams[1]?.id ?? teams[0]?.id ?? '');
  const [teamADraft, setTeamADraft] = useState<Team | null>(null);
  const [teamBDraft, setTeamBDraft] = useState<Team | null>(null);
  const [oversInput, setOversInput] = useState<string>(String(initialOvers ?? 20));
  const [venue, setVenue] = useState<string>('Cricket Ground');
  const [tossWinner, setTossWinner] = useState<'A' | 'B'>('A');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');

  // Optional tournament linking inside Quick Match
  const [matchMode, setMatchMode] = useState<'friendly' | 'tournament'>('friendly');
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('new');
  const [newTournamentName, setNewTournamentName] = useState<string>('');

  // Typed opening Batsman 1, Batsman 2 & Bowler names
  const [strikerName, setStrikerName] = useState<string>('');
  const [nonStrikerName, setNonStrikerName] = useState<string>('');
  const [bowlerName, setBowlerName] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Inline quick add permanent team
  const [addingTeamFor, setAddingTeamFor] = useState<'A' | 'B' | null>(null);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [newTeamColor, setNewTeamColor] = useState('#2563EB');

  useEffect(() => {
    if (!open) return;
    const aId = initialTeamAId ?? teams[0]?.id ?? '';
    const bId =
      initialTeamBId ?? (teams.find((t) => t.id !== aId)?.id ?? teams[0]?.id ?? '');
    setTeamAId(aId);
    setTeamBId(bId);
    setOversInput(String(initialOvers ?? 20));
    const tA = teams.find((t) => t.id === aId);
    const tB = teams.find((t) => t.id === bId);
    setTeamADraft(tA ? JSON.parse(JSON.stringify(tA)) : null);
    setTeamBDraft(tB ? JSON.parse(JSON.stringify(tB)) : null);
    setStrikerName('');
    setNonStrikerName('');
    setBowlerName('');
    setFormError('');
    setAddingTeamFor(null);
    setMatchMode(tournamentId ? 'tournament' : 'friendly');
    setSelectedTournamentId(tournaments[0]?.id ?? 'new');
    setNewTournamentName('');
  }, [open, initialTeamAId, initialTeamBId, initialOvers, tournamentId, teams, tournaments]);

  useEffect(() => {
    const tA = teams.find((t) => t.id === teamAId);
    if (tA) setTeamADraft(JSON.parse(JSON.stringify(tA)));
  }, [teamAId, teams]);

  useEffect(() => {
    const tB = teams.find((t) => t.id === teamBId);
    if (tB) setTeamBDraft(JSON.parse(JSON.stringify(tB)));
  }, [teamBId, teams]);

  const battingFirstDraft =
    (tossWinner === 'A' && tossDecision === 'bat') ||
    (tossWinner === 'B' && tossDecision === 'bowl')
      ? teamADraft
      : teamBDraft;
  const bowlingFirstDraft = battingFirstDraft === teamADraft ? teamBDraft : teamADraft;

  if (!open || !teamADraft || !teamBDraft) return null;

  const parsedOvers = Math.max(1, Math.min(99, parseInt(oversInput, 10) || 1));

  const handleCreatePermanentTeam = () => {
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
    if (addingTeamFor === 'A') {
      setTeamAId(created.id);
      setTeamADraft(JSON.parse(JSON.stringify(created)));
    } else if (addingTeamFor === 'B') {
      setTeamBId(created.id);
      setTeamBDraft(JSON.parse(JSON.stringify(created)));
    }
    setAddingTeamFor(null);
    setNewTeamName('');
    setNewTeamShort('');
  };

  const handleStart = () => {
    const sName = strikerName.trim();
    const nsName = nonStrikerName.trim();
    const bName = bowlerName.trim();

    if (!sName || !nsName || !bName) {
      setFormError('Please enter Striker, Non-Striker, and Opening Bowler names to start.');
      return;
    }
    if (sName.toLowerCase() === nsName.toLowerCase()) {
      setFormError('Striker and Non-Striker must have different names.');
      return;
    }
    if (!oversInput.trim() || Number(oversInput) < 1) {
      setFormError('Please enter valid match overs (at least 1).');
      return;
    }

    const finalTeamA: Team = JSON.parse(JSON.stringify(teamADraft));
    const finalTeamB: Team = JSON.parse(JSON.stringify(teamBDraft));
    if (finalTeamA.id === finalTeamB.id) {
      finalTeamB.id = `${finalTeamB.id}_b`;
      finalTeamB.name = `${finalTeamB.name} B`;
      finalTeamB.shortName = `${finalTeamB.shortName.slice(0, 2)}B`;
    }

    const matchId = `match_${Date.now()}`;
    let linkedTournamentId = tournamentId;
    let linkedFixtureId = tournamentFixtureId;
    let resolvedTitle = initialTitle ?? `${finalTeamA.shortName} vs ${finalTeamB.shortName}`;

    if (!tournamentId && matchMode === 'tournament') {
      const linkResult = onCreateOrLinkTournamentFixture({
        existingTournamentId: selectedTournamentId !== 'new' ? selectedTournamentId : undefined,
        newTournamentName:
          selectedTournamentId === 'new'
            ? newTournamentName.trim() || 'Champions League'
            : undefined,
        oversLimit: parsedOvers,
        teamA: finalTeamA,
        teamB: finalTeamB,
        matchId,
      });
      linkedTournamentId = linkResult.tournamentId;
      linkedFixtureId = linkResult.fixtureId;
      resolvedTitle = linkResult.title;
    }

    const tossWinnerId = tossWinner === 'A' ? finalTeamA.id : finalTeamB.id;
    const match = createMatch({
      id: matchId,
      title: resolvedTitle,
      venue: venue.trim() || 'Cricket Ground',
      oversLimit: parsedOvers,
      playersPerTeam: 11,
      teamA: finalTeamA,
      teamB: finalTeamB,
      tossWinnerId,
      tossDecision,
      strikerName: sName,
      nonStrikerName: nsName,
      bowlerName: bName,
      tournamentId: linkedTournamentId,
      tournamentFixtureId: linkedFixtureId,
    });
    onStartMatch(match);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950/80 border-b border-white/10 flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-white">
              Quick Match Setup
            </h2>
            <p className="text-xs text-slate-400">
              Add/select teams, enter custom overs, link to tournament, and type player names
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Team A & Team B Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase">Team A</span>
                {!tournamentId && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTeamFor(addingTeamFor === 'A' ? null : 'A');
                      setNewTeamName('');
                      setNewTeamShort('');
                    }}
                    className="text-[11px] font-semibold text-orange-400 hover:text-orange-300 flex items-center gap-1"
                  >
                    <Plus size={12} />
                    <span>Add New Team</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <TeamLogo team={teamADraft} size="sm" />
                <select
                  value={teamAId}
                  onChange={(e) => setTeamAId(e.target.value)}
                  disabled={Boolean(tournamentId)}
                  className="flex-1 h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white disabled:opacity-70"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.shortName})
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={teamADraft.name}
                onChange={(e) =>
                  setTeamADraft({
                    ...teamADraft,
                    name: e.target.value,
                    shortName:
                      e.target.value.trim().slice(0, 3).toUpperCase() || teamADraft.shortName,
                  })
                }
                placeholder="Edit Team A Name"
                className="w-full h-9 px-3 rounded-lg bg-slate-950/60 border border-white/10 text-xs text-slate-200"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase">Team B</span>
                {!tournamentId && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTeamFor(addingTeamFor === 'B' ? null : 'B');
                      setNewTeamName('');
                      setNewTeamShort('');
                    }}
                    className="text-[11px] font-semibold text-orange-400 hover:text-orange-300 flex items-center gap-1"
                  >
                    <Plus size={12} />
                    <span>Add New Team</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <TeamLogo team={teamBDraft} size="sm" />
                <select
                  value={teamBId}
                  onChange={(e) => setTeamBId(e.target.value)}
                  disabled={Boolean(tournamentId)}
                  className="flex-1 h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white disabled:opacity-70"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.shortName})
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={teamBDraft.name}
                onChange={(e) =>
                  setTeamBDraft({
                    ...teamBDraft,
                    name: e.target.value,
                    shortName:
                      e.target.value.trim().slice(0, 3).toUpperCase() || teamBDraft.shortName,
                  })
                }
                placeholder="Edit Team B Name"
                className="w-full h-9 px-3 rounded-lg bg-slate-950/60 border border-white/10 text-xs text-slate-200"
              />
            </div>
          </div>

          {/* Inline Permanent Add Team Box */}
          {addingTeamFor && (
            <div className="p-4 rounded-xl bg-slate-950 border border-orange-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-orange-400">
                  Add & Save New Permanent Team
                </span>
                <button
                  type="button"
                  onClick={() => setAddingTeamFor(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Team Name"
                  className="sm:col-span-2 h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={newTeamShort}
                  onChange={(e) => setNewTeamShort(e.target.value.toUpperCase())}
                  placeholder="Code"
                  className="h-10 px-3 rounded-lg bg-slate-900 border border-white/15 font-mono text-sm text-white uppercase"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {TEAM_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewTeamColor(c)}
                      className={`w-6 h-6 rounded border-2 ${
                        newTeamColor === c ? 'border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleCreatePermanentTeam}
                  className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-bold text-slate-950"
                >
                  Save Team Permanently
                </button>
              </div>
            </div>
          )}

          {/* Custom Overs Input + Presets + Venue */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-amber-400 uppercase">
                  Match Overs (Type Any Overs)
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={oversInput}
                  onChange={(e) => setOversInput(e.target.value)}
                  placeholder="Overs"
                  className="w-24 h-10 px-3 rounded-lg bg-slate-950 border border-orange-500/60 font-mono text-base font-bold text-white text-center"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OVER_PRESETS.map((ov) => (
                  <button
                    key={ov}
                    type="button"
                    onClick={() => setOversInput(String(ov))}
                    className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold border transition-colors ${
                      Number(oversInput) === ov
                        ? 'bg-orange-500 text-slate-950 border-orange-400'
                        : 'bg-slate-950 text-slate-300 border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {ov}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                  Venue / Ground
                </label>
                <input
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                />
              </div>

              {!tournamentId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                    Add Match to Tournament?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMatchMode('friendly')}
                      className={`h-9 rounded-lg text-xs font-semibold border ${
                        matchMode === 'friendly'
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      Single Match
                    </button>
                    <button
                      type="button"
                      onClick={() => setMatchMode('tournament')}
                      className={`h-9 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                        matchMode === 'tournament'
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      <Trophy size={13} />
                      <span>Tournament</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tournament Linking Box */}
          {!tournamentId && matchMode === 'tournament' && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
              <div className="text-xs font-bold uppercase text-amber-400">
                Link Match to Tournament
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={selectedTournamentId}
                  onChange={(e) => setSelectedTournamentId(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white"
                >
                  <option value="new">+ Create New Tournament</option>
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.oversLimit} Overs)
                    </option>
                  ))}
                </select>
                {selectedTournamentId === 'new' && (
                  <input
                    type="text"
                    value={newTournamentName}
                    onChange={(e) => setNewTournamentName(e.target.value)}
                    placeholder="Enter Tournament Name..."
                    className="h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white"
                  />
                )}
              </div>
            </div>
          )}

          {/* Toss Winner & Decision */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">
                Toss Winner
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTossWinner('A')}
                  className={`h-10 px-3 rounded-lg text-xs font-semibold border truncate ${
                    tossWinner === 'A'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-300 border-white/10'
                  }`}
                >
                  {teamADraft.name}
                </button>
                <button
                  type="button"
                  onClick={() => setTossWinner('B')}
                  className={`h-10 px-3 rounded-lg text-xs font-semibold border truncate ${
                    tossWinner === 'B'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-300 border-white/10'
                  }`}
                >
                  {teamBDraft.name}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">
                Elected To
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTossDecision('bat')}
                  className={`h-10 rounded-lg text-xs font-semibold border ${
                    tossDecision === 'bat'
                      ? 'bg-orange-500 text-slate-950 border-orange-400'
                      : 'bg-slate-900 text-slate-300 border-white/10'
                  }`}
                >
                  Bat First
                </button>
                <button
                  type="button"
                  onClick={() => setTossDecision('bowl')}
                  className={`h-10 rounded-lg text-xs font-semibold border ${
                    tossDecision === 'bowl'
                      ? 'bg-orange-500 text-slate-950 border-orange-400'
                      : 'bg-slate-900 text-slate-300 border-white/10'
                  }`}
                >
                  Bowl First
                </button>
              </div>
            </div>
          </div>

          {/* Direct Text Inputs for Opening Batsmen & Opening Bowler */}
          {battingFirstDraft && bowlingFirstDraft && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-orange-500/30 space-y-3">
              <div className="text-xs font-display font-bold uppercase tracking-wider text-amber-400">
                Enter Opening Batsmen & Bowler Names
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                    Striker ({battingFirstDraft.shortName})
                  </label>
                  <input
                    type="text"
                    value={strikerName}
                    onChange={(e) => {
                      setStrikerName(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Type Striker name"
                    className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white focus:border-orange-500 outline-none"
                  />
                  {battingFirstDraft.players.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {battingFirstDraft.players.slice(0, 6).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setStrikerName(p.name)}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                    Non-Striker ({battingFirstDraft.shortName})
                  </label>
                  <input
                    type="text"
                    value={nonStrikerName}
                    onChange={(e) => {
                      setNonStrikerName(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Type Non-Striker name"
                    className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white focus:border-orange-500 outline-none"
                  />
                  {battingFirstDraft.players.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {battingFirstDraft.players.slice(0, 6).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setNonStrikerName(p.name)}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-300 uppercase">
                    Opening Bowler ({bowlingFirstDraft.shortName})
                  </label>
                  <input
                    type="text"
                    value={bowlerName}
                    onChange={(e) => {
                      setBowlerName(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Type Bowler name"
                    className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white focus:border-orange-500 outline-none"
                  />
                  {bowlingFirstDraft.players.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {bowlingFirstDraft.players.slice(0, 6).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setBowlerName(p.name)}
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {formError && (
                <div className="text-xs font-semibold text-red-400 pt-1">{formError}</div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 bg-slate-950/80 border-t border-white/10 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleStart}
            className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-sm font-bold text-slate-950 flex items-center gap-2 transition-colors"
          >
            <Play size={16} fill="currentColor" />
            <span>Start {parsedOvers}-Over Match</span>
          </button>
        </div>
      </div>
    </div>
  );
};
