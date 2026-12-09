import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Edit3,
  Flag,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BallEvent,
  LogoStyle,
  MatchState,
  Player,
  Team,
  WicketType,
} from '../types/cricket';
import {
  calcEconomy,
  calcRunRate,
  calcStrikeRate,
  endFirstInningsManually,
  formatOvers,
  getPlayerName,
  getTeamById,
  getTotalExtras,
  scoreDelivery,
  scoreWicket,
  selectActivePlayers,
  startSecondInnings,
  swapStrike,
  undoLastBall,
  updateOversLimitInMatch,
  updatePlayerNameInMatch,
  updateTeamDetailsInMatch,
} from '../engine/cricketEngine';
import { TeamLogo } from './TeamLogo';

interface LiveScorerViewProps {
  match: MatchState;
  onUpdateMatch: (next: MatchState) => void;
  onOpenQuickMatch: () => void;
  onOpenScorecard: () => void;
}

type ExtraPopover = 'wide' | 'noball' | 'bye' | 'legbye' | null;

const WICKET_TYPES: WicketType[] = [
  'Bowled',
  'Caught',
  'LBW',
  'Run Out',
  'Stumped',
  'Hit Wicket',
  'Retired Hurt',
  'Retired Out',
];

const LOGO_STYLES: LogoStyle[] = ['shield', 'crown', 'star', 'flame', 'bolt', 'lion'];
const TEAM_COLORS = ['#2563EB', '#EAB308', '#DC2626', '#16A34A', '#F97316', '#0891B2', '#7C3AED', '#EC4899'];

function getBallStyle(ball: BallEvent): string {
  if (ball.isWicket) return 'bg-red-600 text-white border-red-400/50';
  if (ball.isBoundarySix) return 'bg-amber-500 text-slate-950 border-amber-300 font-bold';
  if (ball.isBoundaryFour) return 'bg-emerald-500 text-slate-950 border-emerald-300 font-bold';
  if (ball.extraType) return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
  if (ball.runsTotal === 0) return 'bg-slate-800/90 text-slate-400 border-white/10';
  return 'bg-slate-800 text-white border-white/15';
}

export const LiveScorerView: React.FC<LiveScorerViewProps> = ({
  match,
  onUpdateMatch,
  onOpenQuickMatch,
  onOpenScorecard,
}) => {
  const [extraPopover, setExtraPopover] = useState<ExtraPopover>(null);
  const [nbOffBat, setNbOffBat] = useState(true);

  // Wicket modal state
  const [wicketOpen, setWicketOpen] = useState(false);
  const [wicketType, setWicketType] = useState<WicketType>('Caught');
  const [fielderNameInput, setFielderNameInput] = useState<string>('');
  const [outBatterRole, setOutBatterRole] = useState<'striker' | 'nonStriker'>('striker');
  const [runOutRuns, setRunOutRuns] = useState<number>(0);
  const [wicketExtra, setWicketExtra] = useState<'none' | 'wide' | 'noball'>('none');
  const [nextBatterName, setNextBatterName] = useState<string>('');
  const [nextTakesStrike, setNextTakesStrike] = useState<boolean>(true);

  // Automatic End-of-Over New Bowler Popup
  const [newBowlerPopupOpen, setNewBowlerPopupOpen] = useState(false);
  const [newBowlerInput, setNewBowlerInput] = useState('');

  // Player selector / inline edit modal
  const [playerModalMode, setPlayerModalMode] = useState<'striker' | 'nonStriker' | 'bowler' | 'squad' | null>(null);
  const [typedPlayerName, setTypedPlayerName] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingPlayerName, setEditingPlayerName] = useState('');

  // Team edit modal
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamDraft, setTeamDraft] = useState<{
    name: string;
    shortName: string;
    color: string;
    logoStyle: LogoStyle;
    logoDataUrl?: string;
  } | null>(null);

  // 2nd innings opener popup
  const [inn2Open, setInn2Open] = useState(false);
  const [inn2StrikerName, setInn2StrikerName] = useState('');
  const [inn2NonStrikerName, setInn2NonStrikerName] = useState('');
  const [inn2BowlerName, setInn2BowlerName] = useState('');
  const [inn2Error, setInn2Error] = useState('');

  // Inline opener setup when active match has blank players
  const [quickStriker, setQuickStriker] = useState('');
  const [quickNonStriker, setQuickNonStriker] = useState('');
  const [quickBowler, setQuickBowler] = useState('');

  // Inline overs edit
  const [editingOvers, setEditingOvers] = useState(false);
  const [oversDraft, setOversDraft] = useState(String(match.oversLimit));

  const inn = match.innings[match.currentInningsIndex]!;
  const batTeam = getTeamById(match, inn.battingTeamId);
  const bowlTeam = getTeamById(match, inn.bowlingTeamId);

  // Automatically open New Bowler Popup whenever an over completes!
  useEffect(() => {
    if (match.status === 'live' && inn.needsNewBowler && !inn.needsNewBatter && !wicketOpen) {
      setNewBowlerInput('');
      setNewBowlerPopupOpen(true);
    } else if (!inn.needsNewBowler) {
      setNewBowlerPopupOpen(false);
    }
  }, [match.status, inn.needsNewBowler, inn.needsNewBatter, inn.legalBalls, wicketOpen]);

  const strikerStat = inn.strikerId ? inn.battingStats[inn.strikerId] : undefined;
  const nonStrikerStat = inn.nonStrikerId ? inn.battingStats[inn.nonStrikerId] : undefined;
  const bowlerStat = inn.bowlerId ? inn.bowlingStats[inn.bowlerId] : undefined;

  const maxBalls = match.oversLimit * 6;
  const ballsRemaining = Math.max(0, maxBalls - inn.legalBalls);
  const crr = calcRunRate(inn.runs, inn.legalBalls);

  const isSecondInnings = match.currentInningsIndex === 1;
  const target = match.target ?? (match.innings[0] ? match.innings[0].runs + 1 : null);
  const runsNeeded = target !== null ? Math.max(0, target - inn.runs) : null;
  const rrr =
    isSecondInnings && runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(2)
      : isSecondInnings && runsNeeded === 0
      ? '0.00'
      : '—';

  const availableNextBatters = useMemo(() => {
    return batTeam.players.filter((p) => {
      if (p.id === inn.strikerId || p.id === inn.nonStrikerId) return false;
      const st = inn.battingStats[p.id];
      return !st || !st.isOut;
    });
  }, [batTeam.players, inn.strikerId, inn.nonStrikerId, inn.battingStats]);

  const openWicketModal = () => {
    setWicketType('Caught');
    setFielderNameInput('');
    setOutBatterRole('striker');
    setRunOutRuns(0);
    setWicketExtra('none');
    setNextBatterName('');
    setNextTakesStrike(true);
    setWicketOpen(true);
  };

  const handleConfirmWicket = () => {
    const next = scoreWicket(match, {
      wicketType,
      fielderName: fielderNameInput.trim() || undefined,
      outBatterRole,
      completedRuns: wicketType === 'Run Out' ? runOutRuns : 0,
      extraKind: wicketType === 'Run Out' || wicketType === 'Stumped' ? wicketExtra : 'none',
      nextBatterName: nextBatterName.trim() || undefined,
      nextBatterTakesStrike: nextTakesStrike,
    });
    onUpdateMatch(next);
    setWicketOpen(false);
  };

  const handleConfirmEndOverBowler = (nameToUse?: string) => {
    const clean = (nameToUse ?? newBowlerInput).trim();
    if (!clean) return;
    onUpdateMatch(selectActivePlayers(match, { bowlerName: clean }));
    setNewBowlerInput('');
    setNewBowlerPopupOpen(false);
  };

  const handleApplyTypedPlayerModal = () => {
    const clean = typedPlayerName.trim();
    if (!clean || !playerModalMode) return;
    if (playerModalMode === 'striker') {
      onUpdateMatch(selectActivePlayers(match, { strikerName: clean }));
    } else if (playerModalMode === 'nonStriker') {
      onUpdateMatch(selectActivePlayers(match, { nonStrikerName: clean }));
    } else if (playerModalMode === 'bowler') {
      onUpdateMatch(selectActivePlayers(match, { bowlerName: clean }));
    }
    setTypedPlayerName('');
    setPlayerModalMode(null);
  };

  const handleApplyQuickOpeners = () => {
    const s = quickStriker.trim();
    const ns = quickNonStriker.trim();
    const b = quickBowler.trim();
    if (!s || !ns || !b) return;
    onUpdateMatch(
      selectActivePlayers(match, {
        strikerName: s,
        nonStrikerName: ns,
        bowlerName: b,
      })
    );
    setQuickStriker('');
    setQuickNonStriker('');
    setQuickBowler('');
  };

  const handleStartEditPlayer = (p: Player) => {
    setEditingPlayerId(p.id);
    setEditingPlayerName(p.name);
  };

  const handleSavePlayerName = (teamId: string, playerId: string) => {
    if (editingPlayerName.trim()) {
      onUpdateMatch(updatePlayerNameInMatch(match, teamId, playerId, editingPlayerName));
    }
    setEditingPlayerId(null);
  };

  const openEditTeam = (team: Team) => {
    setEditingTeamId(team.id);
    setTeamDraft({
      name: team.name,
      shortName: team.shortName,
      color: team.color,
      logoStyle: team.logoStyle,
      logoDataUrl: team.logoDataUrl,
    });
  };

  const handleTeamLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !teamDraft) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setTeamDraft({ ...teamDraft, logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTeamDraft = () => {
    if (!editingTeamId || !teamDraft) return;
    onUpdateMatch(
      updateTeamDetailsInMatch(match, editingTeamId, {
        name: teamDraft.name.trim() || 'Team',
        shortName: (teamDraft.shortName.trim() || 'TM').toUpperCase().slice(0, 4),
        color: teamDraft.color,
        logoStyle: teamDraft.logoStyle,
        logoDataUrl: teamDraft.logoDataUrl,
      })
    );
    setEditingTeamId(null);
    setTeamDraft(null);
  };

  const handleConfirmSecondInnings = () => {
    const s = inn2StrikerName.trim();
    const ns = inn2NonStrikerName.trim();
    const b = inn2BowlerName.trim();
    if (!s || !ns || !b) {
      setInn2Error('Please enter Striker, Non-Striker, and Bowler names.');
      return;
    }
    if (s.toLowerCase() === ns.toLowerCase()) {
      setInn2Error('Striker and Non-Striker must be different.');
      return;
    }
    onUpdateMatch(
      startSecondInnings(match, {
        strikerName: s,
        nonStrikerName: ns,
        bowlerName: b,
      })
    );
    setInn2Open(false);
    setInn2Error('');
  };

  const missingPlayers = !inn.strikerId || !inn.nonStrikerId || !inn.bowlerId;
  const scoringDisabled = match.status !== 'live' || missingPlayers;
  const tossWinner = getTeamById(match, match.tossWinnerId);
  const completedOversCount = Math.floor(inn.legalBalls / 6);

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      {/* Main TV Broadcast Scorebug Header */}
      <section className="broadcast-panel rounded-xl overflow-hidden shadow-lg">
        <div className="px-4 py-2.5 bg-slate-950/70 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display font-bold tracking-wider uppercase text-amber-400">
              {match.status === 'live'
                ? `${inn.inningsNumber === 1 ? '1st' : '2nd'} Innings`
                : match.status === 'innings_break'
                ? 'Innings Break'
                : 'Match Complete'}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            {editingOvers ? (
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={oversDraft}
                  onChange={(e) => setOversDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      onUpdateMatch(updateOversLimitInMatch(match, Number(oversDraft) || match.oversLimit));
                      setEditingOvers(false);
                    }
                  }}
                  className="w-14 h-6 px-1.5 rounded bg-slate-900 border border-orange-500 font-mono text-xs text-white text-center"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateMatch(updateOversLimitInMatch(match, Number(oversDraft) || match.oversLimit));
                    setEditingOvers(false);
                  }}
                  className="px-1.5 py-0.5 rounded bg-orange-500 text-slate-950 font-semibold text-[11px]"
                >
                  Save
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setOversDraft(String(match.oversLimit));
                  setEditingOvers(true);
                }}
                className="hover:text-amber-400 transition-colors inline-flex items-center gap-1"
                title="Change match overs"
              >
                <span>{match.oversLimit} Overs</span>
                <Edit3 size={11} className="opacity-70" />
              </button>
            )}
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">
              {tossWinner.shortName} won toss, elected to {match.tossDecision}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditTeam(batTeam)}
              className="px-2.5 py-1 rounded text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1"
            >
              <Edit3 size={12} />
              <span>Edit {batTeam.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditTeam(bowlTeam)}
              className="px-2.5 py-1 rounded text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1"
            >
              <Edit3 size={12} />
              <span>Edit {bowlTeam.shortName}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTypedPlayerName('');
                setPlayerModalMode('squad');
              }}
              className="px-2.5 py-1 rounded text-xs font-medium text-orange-400 hover:bg-orange-500/15 transition-colors flex items-center gap-1"
            >
              <Users size={12} />
              <span>Players</span>
            </button>
          </div>
        </div>

        {/* Scorebug Core */}
        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <TeamLogo team={batTeam} size="xl" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white uppercase truncate">
                    {batTeam.name}
                  </h1>
                  <span className="text-xs font-mono text-slate-400 uppercase">vs {bowlTeam.shortName}</span>
                </div>
                <div className="flex items-baseline gap-3 mt-0.5">
                  <span className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-white tabular-nums">
                    {inn.runs}/{inn.wickets}
                  </span>
                  <span className="font-mono text-lg sm:text-xl font-semibold text-amber-400 tabular-nums">
                    ({formatOvers(inn.legalBalls)} / {match.oversLimit})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Broadcast Metrics Grid */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-white/10 lg:pl-5">
            <div>
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Current RR</div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">{crr}</div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Extras</div>
              <div className="font-mono text-xl font-bold text-slate-200 tabular-nums">
                {getTotalExtras(inn)}
              </div>
            </div>
            {isSecondInnings && target !== null ? (
              <>
                <div>
                  <div className="text-[11px] font-medium text-amber-400 uppercase tracking-wider">Target</div>
                  <div className="font-mono text-xl font-bold text-amber-400 tabular-nums">{target}</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-orange-400 uppercase tracking-wider">Required RR</div>
                  <div className="font-mono text-xl font-bold text-orange-400 tabular-nums">{rrr}</div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Projected</div>
                  <div className="font-mono text-xl font-bold text-slate-200 tabular-nums">
                    {inn.legalBalls > 0
                      ? Math.round((inn.runs / inn.legalBalls) * maxBalls)
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">Partnership</div>
                  <div className="font-mono text-xl font-bold text-slate-200 tabular-nums">
                    {inn.partnershipRuns}
                    <span className="text-xs text-slate-400 font-normal ml-1">({inn.partnershipBalls})</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Chase Equation / Free Hit / Result Ribbon */}
        {(isSecondInnings && target !== null && match.status === 'live') ||
        inn.isFreeHit ||
        match.status === 'innings_break' ||
        match.status === 'completed' ? (
          <div className="px-4 py-2.5 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent border-t border-orange-500/25 flex flex-wrap items-center justify-between gap-3">
            {match.status === 'completed' && match.resultText ? (
              <div className="flex items-center justify-between w-full flex-wrap gap-3">
                <span className="font-display text-lg font-bold tracking-wide text-amber-400 uppercase">
                  {match.resultText}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenScorecard}
                    className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
                  >
                    Full Scorecard
                  </button>
                  <button
                    type="button"
                    onClick={onOpenQuickMatch}
                    className="px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-slate-950 transition-colors"
                  >
                    New Match
                  </button>
                </div>
              </div>
            ) : match.status === 'innings_break' ? (
              <div className="flex items-center justify-between w-full flex-wrap gap-3">
                <span className="text-sm font-semibold text-amber-300">
                  1st Innings Complete ({batTeam.shortName} {inn.runs}/{inn.wickets}) · Target {target}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setInn2StrikerName('');
                    setInn2NonStrikerName('');
                    setInn2BowlerName('');
                    setInn2Error('');
                    setInn2Open(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs uppercase tracking-wider transition-colors"
                >
                  Start 2nd Innings
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between w-full flex-wrap gap-2 text-sm">
                {isSecondInnings && target !== null && (
                  <span className="font-semibold text-white">
                    <span className="text-amber-400">{batTeam.shortName}</span> need{' '}
                    <span className="font-mono text-amber-400 tabular-nums">{runsNeeded}</span> runs from{' '}
                    <span className="font-mono text-amber-400 tabular-nums">{ballsRemaining}</span> balls
                  </span>
                )}
                {inn.isFreeHit && (
                  <span className="px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 font-display font-extrabold text-xs tracking-wider uppercase">
                    FREE HIT ACTIVE
                  </span>
                )}
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Inline Setup Card when match starts with no pre-filled player names */}
      {match.status === 'live' && missingPlayers && !inn.needsNewBatter && (
        <section className="broadcast-panel rounded-xl p-4 sm:p-5 border-orange-500/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-amber-400">
                Enter Opening Batsmen & Bowler Names
              </h2>
              <p className="text-xs text-slate-400">
                Type the player names below or start a new Quick Match to begin scoring.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuickMatch}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
            >
              Open Quick Match
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={quickStriker}
              onChange={(e) => setQuickStriker(e.target.value)}
              placeholder={`Striker (${batTeam.shortName})`}
              className="h-11 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
            />
            <input
              type="text"
              value={quickNonStriker}
              onChange={(e) => setQuickNonStriker(e.target.value)}
              placeholder={`Non-Striker (${batTeam.shortName})`}
              className="h-11 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
            />
            <input
              type="text"
              value={quickBowler}
              onChange={(e) => setQuickBowler(e.target.value)}
              placeholder={`Bowler (${bowlTeam.shortName})`}
              className="h-11 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
            />
            <button
              type="button"
              disabled={!quickStriker.trim() || !quickNonStriker.trim() || !quickBowler.trim()}
              onClick={handleApplyQuickOpeners}
              className="h-11 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <Play size={15} fill="currentColor" />
              <span>Start Scoring</span>
            </button>
          </div>
        </section>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column (7 cols): Crease & Bowler & Ball-by-Ball */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active Batters */}
          <div className="broadcast-panel rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="font-display text-sm font-bold tracking-wider uppercase text-slate-300">
                Batters at the Crease
              </span>
              <button
                type="button"
                onClick={() => onUpdateMatch(swapStrike(match))}
                disabled={match.status !== 'live'}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-amber-400 flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeftRight size={14} />
                <span>Swap Strike</span>
              </button>
            </div>

            {inn.needsNewBatter && match.status === 'live' && (
              <div className="px-4 py-2.5 bg-red-500/15 border-b border-red-500/30 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-red-300">Enter incoming batsman name to resume</span>
                <button
                  type="button"
                  onClick={() => {
                    setTypedPlayerName('');
                    setPlayerModalMode(!inn.strikerId ? 'striker' : 'nonStriker');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
                >
                  Enter Batsman
                </button>
              </div>
            )}

            <div className="divide-y divide-white/10">
              {/* Striker */}
              <div className="px-4 py-3 flex items-center justify-between gap-3 bg-orange-500/[0.06]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" title="On Strike" />
                  <button
                    type="button"
                    onClick={() => {
                      setTypedPlayerName('');
                      setPlayerModalMode('striker');
                    }}
                    className="text-left min-w-0 group"
                  >
                    <div className="font-semibold text-white group-hover:text-orange-400 transition-colors truncate flex items-center gap-1.5">
                      <span>{getPlayerName(batTeam, inn.strikerId)}</span>
                      {inn.strikerId && <span className="text-orange-400 font-bold">*</span>}
                    </div>
                    <div className="text-[11px] text-slate-400">Striker · Tap to change or enter name</div>
                  </button>
                </div>
                <div className="flex items-center gap-4 sm:gap-6 font-mono text-sm tabular-nums shrink-0">
                  <div className="text-right">
                    <span className="text-lg font-bold text-white">{strikerStat?.runs ?? 0}</span>
                    <span className="text-xs text-slate-400 ml-1">({strikerStat?.balls ?? 0})</span>
                  </div>
                  <div className="hidden sm:block text-xs text-slate-400">
                    4s: <span className="text-slate-200">{strikerStat?.fours ?? 0}</span>
                  </div>
                  <div className="hidden sm:block text-xs text-slate-400">
                    6s: <span className="text-slate-200">{strikerStat?.sixes ?? 0}</span>
                  </div>
                  <div className="text-xs text-slate-300 w-12 text-right">
                    {calcStrikeRate(strikerStat?.runs ?? 0, strikerStat?.balls ?? 0)}
                  </div>
                </div>
              </div>

              {/* Non-Striker */}
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-slate-600 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      setTypedPlayerName('');
                      setPlayerModalMode('nonStriker');
                    }}
                    className="text-left min-w-0 group"
                  >
                    <div className="font-semibold text-slate-200 group-hover:text-orange-400 transition-colors truncate">
                      {getPlayerName(batTeam, inn.nonStrikerId)}
                    </div>
                    <div className="text-[11px] text-slate-400">Non-Striker · Tap to change or enter name</div>
                  </button>
                </div>
                <div className="flex items-center gap-4 sm:gap-6 font-mono text-sm tabular-nums shrink-0">
                  <div className="text-right">
                    <span className="text-lg font-bold text-slate-200">{nonStrikerStat?.runs ?? 0}</span>
                    <span className="text-xs text-slate-400 ml-1">({nonStrikerStat?.balls ?? 0})</span>
                  </div>
                  <div className="hidden sm:block text-xs text-slate-400">
                    4s: <span className="text-slate-200">{nonStrikerStat?.fours ?? 0}</span>
                  </div>
                  <div className="hidden sm:block text-xs text-slate-400">
                    6s: <span className="text-slate-200">{nonStrikerStat?.sixes ?? 0}</span>
                  </div>
                  <div className="text-xs text-slate-300 w-12 text-right">
                    {calcStrikeRate(nonStrikerStat?.runs ?? 0, nonStrikerStat?.balls ?? 0)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Current Bowler & This Over */}
          <div className="broadcast-panel rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="font-display text-sm font-bold tracking-wider uppercase text-slate-300">
                Current Bowler
              </span>
              <button
                type="button"
                onClick={() => {
                  if (inn.needsNewBowler) {
                    setNewBowlerInput('');
                    setNewBowlerPopupOpen(true);
                  } else {
                    setTypedPlayerName('');
                    setPlayerModalMode('bowler');
                  }
                }}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  inn.needsNewBowler
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <UserPlus size={14} />
                <span>{inn.needsNewBowler ? 'Enter Next Bowler' : 'Change Bowler'}</span>
              </button>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold text-white truncate">
                  {getPlayerName(bowlTeam, inn.bowlerId)}
                </div>
                <div className="text-[11px] text-slate-400">
                  {inn.needsNewBowler ? 'Over complete — enter next bowler' : `${bowlTeam.shortName} Attack`}
                </div>
              </div>
              <div className="flex items-center gap-4 font-mono text-sm tabular-nums shrink-0">
                <div className="text-right">
                  <span className="text-white font-bold">
                    {bowlerStat?.wickets ?? 0}-{bowlerStat?.runsConceded ?? 0}
                  </span>
                  <span className="text-xs text-slate-400 ml-1.5">
                    ({formatOvers(bowlerStat?.legalBalls ?? 0)})
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  M: <span className="text-slate-200">{bowlerStat?.maidens ?? 0}</span>
                </div>
                <div className="text-xs text-amber-400">
                  Econ {calcEconomy(bowlerStat?.runsConceded ?? 0, bowlerStat?.legalBalls ?? 0)}
                </div>
              </div>
            </div>

            {/* This Over Ball-by-Ball */}
            <div className="px-4 py-3 bg-slate-950/60 border-t border-white/10 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mr-1">
                This Over:
              </span>
              {inn.currentOverBalls.length === 0 ? (
                <span className="text-xs text-slate-500">No deliveries bowled yet</span>
              ) : (
                inn.currentOverBalls.map((b) => (
                  <span
                    key={b.id}
                    className={`min-w-[32px] h-8 px-2 rounded-md border font-mono text-xs flex items-center justify-center tabular-nums ${getBallStyle(
                      b
                    )}`}
                  >
                    {b.label}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Touch Scoring Console */}
        <div className="lg:col-span-5 broadcast-panel rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold tracking-wider uppercase text-white">
              Ball Scoring Controls
            </h2>
            <button
              type="button"
              onClick={() => onUpdateMatch(undoLastBall(match))}
              disabled={match.undoStack.length === 0}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw size={14} />
              <span>Undo Last Ball</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((r) => (
              <button
                key={r}
                type="button"
                disabled={scoringDisabled}
                onClick={() => {
                  setExtraPopover(null);
                  onUpdateMatch(scoreDelivery(match, { kind: 'runs', runs: r }));
                }}
                className="min-h-[58px] rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-[0.97] disabled:opacity-40 border border-white/10 font-mono text-2xl font-bold text-white transition-all flex flex-col items-center justify-center"
              >
                <span>{r}</span>
                <span className="text-[10px] font-sans font-normal text-slate-400">
                  {r === 0 ? 'Dot' : r === 1 ? 'Run' : 'Runs'}
                </span>
              </button>
            ))}

            <button
              type="button"
              disabled={scoringDisabled}
              onClick={() => {
                setExtraPopover(null);
                onUpdateMatch(scoreDelivery(match, { kind: 'runs', runs: 4 }));
              }}
              className="min-h-[58px] rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 active:scale-[0.97] disabled:opacity-40 border border-emerald-500/40 font-mono text-2xl font-bold text-emerald-300 transition-all flex flex-col items-center justify-center"
            >
              <span>4</span>
              <span className="text-[10px] font-sans font-semibold text-emerald-400">FOUR</span>
            </button>

            <button
              type="button"
              disabled={scoringDisabled}
              onClick={() => {
                setExtraPopover(null);
                onUpdateMatch(scoreDelivery(match, { kind: 'runs', runs: 5 }));
              }}
              className="min-h-[58px] rounded-xl bg-slate-800/95 hover:bg-slate-700 active:scale-[0.97] disabled:opacity-40 border border-white/10 font-mono text-2xl font-bold text-white transition-all flex flex-col items-center justify-center"
            >
              <span>5</span>
              <span className="text-[10px] font-sans font-normal text-slate-400">Runs</span>
            </button>

            <button
              type="button"
              disabled={scoringDisabled}
              onClick={() => {
                setExtraPopover(null);
                onUpdateMatch(scoreDelivery(match, { kind: 'runs', runs: 6 }));
              }}
              className="min-h-[58px] col-span-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 active:scale-[0.97] disabled:opacity-40 border border-amber-500/50 font-mono text-2xl font-bold text-amber-300 transition-all flex flex-col items-center justify-center"
            >
              <span>6</span>
              <span className="text-[10px] font-sans font-semibold text-amber-400">MAXIMUM SIX</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Extras</div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ['wide', 'Wide'],
                  ['noball', 'No Ball'],
                  ['bye', 'Bye'],
                  ['legbye', 'Leg Bye'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  disabled={scoringDisabled}
                  onClick={() => setExtraPopover(extraPopover === key ? null : key)}
                  className={`min-h-[48px] rounded-lg border text-xs font-semibold transition-all active:scale-[0.97] disabled:opacity-40 ${
                    extraPopover === key
                      ? 'bg-orange-500 text-slate-950 border-orange-400'
                      : 'bg-slate-800/80 hover:bg-slate-700 text-orange-300 border-orange-500/25'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {extraPopover && (
              <div className="p-3 rounded-xl bg-slate-950/90 border border-orange-500/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-orange-400 uppercase">
                    {extraPopover === 'wide'
                      ? 'Wide + Additional Runs'
                      : extraPopover === 'noball'
                      ? 'No Ball + Runs Scored'
                      : extraPopover === 'bye'
                      ? 'Byes Scored'
                      : 'Leg Byes Scored'}
                  </span>
                  {extraPopover === 'noball' && (
                    <button
                      type="button"
                      onClick={() => setNbOffBat(!nbOffBat)}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-white/10"
                    >
                      {nbOffBat ? 'Off Bat' : 'As Byes'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {(extraPopover === 'wide'
                    ? [0, 1, 2, 3, 4]
                    : extraPopover === 'noball'
                    ? [0, 1, 2, 4, 6]
                    : [1, 2, 3, 4]
                  ).map((runs) => (
                    <button
                      key={runs}
                      type="button"
                      onClick={() => {
                        onUpdateMatch(
                          scoreDelivery(match, {
                            kind: extraPopover,
                            runs,
                            noBallRunsOffBat: nbOffBat,
                          })
                        );
                        setExtraPopover(null);
                      }}
                      className="min-h-[44px] rounded-lg bg-slate-800 hover:bg-orange-500 hover:text-slate-950 font-mono text-sm font-bold text-white border border-white/10 transition-colors"
                    >
                      {extraPopover === 'wide'
                        ? `WD${runs > 0 ? `+${runs}` : ''}`
                        : extraPopover === 'noball'
                        ? `NB${runs > 0 ? `+${runs}` : ''}`
                        : `${runs}`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={scoringDisabled}
              onClick={openWicketModal}
              className="min-h-[54px] rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] disabled:opacity-40 text-white font-display text-lg font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 shadow-lg shadow-red-950/50 transition-all"
            >
              <ShieldAlert size={18} />
              <span>Wicket</span>
            </button>

            {match.currentInningsIndex === 0 && match.status === 'live' ? (
              <button
                type="button"
                onClick={() => onUpdateMatch(endFirstInningsManually(match))}
                className="min-h-[54px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Flag size={16} />
                <span>End Innings</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenScorecard}
                className="min-h-[54px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>View Scorecard</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Automatic End-of-Over New Bowler Popup */}
      {newBowlerPopupOpen && match.status === 'live' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#0d1526] border border-amber-500/40 rounded-t-2xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-display font-bold uppercase tracking-wider text-amber-400">
                  Over {completedOversCount} Complete · {batTeam.shortName} {inn.runs}/{inn.wickets}
                </div>
                <h3 className="font-display text-xl font-extrabold uppercase text-white mt-0.5">
                  Enter New Bowler Name
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewBowlerPopupOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300 uppercase">
                New Bowler ({bowlTeam.name})
              </label>
              <input
                type="text"
                autoFocus
                value={newBowlerInput}
                onChange={(e) => setNewBowlerInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newBowlerInput.trim()) {
                    handleConfirmEndOverBowler();
                  }
                }}
                placeholder="Type bowler name..."
                className="w-full h-11 px-3 rounded-lg bg-slate-950 border border-orange-500/50 text-sm text-white outline-none"
              />
            </div>

            {bowlTeam.players.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400 uppercase">
                  Or Tap Previous / Squad Bowler
                </div>
                <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                  {bowlTeam.players.map((p) => {
                    const isLastBowler = p.id === inn.lastBowlerId;
                    const st = inn.bowlingStats[p.id];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleConfirmEndOverBowler(p.name)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          isLastBowler
                            ? 'bg-slate-900 text-slate-500 border-white/10'
                            : 'bg-slate-800 hover:bg-orange-500 hover:text-slate-950 text-white border-white/15'
                        }`}
                      >
                        {p.name}
                        {st && st.legalBalls > 0 ? ` (${formatOvers(st.legalBalls)})` : ''}
                        {isLastBowler ? ' · Last Over' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewBowlerPopupOpen(false)}
                className="px-4 py-2.5 rounded-lg bg-slate-800 text-sm text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!newBowlerInput.trim()}
                onClick={() => handleConfirmEndOverBowler()}
                className="px-5 py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-sm font-bold text-slate-950"
              >
                Start Over {completedOversCount + 1}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wicket Modal (with typed New Batsman & Fielder) */}
      {wicketOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                Record Dismissal
              </h3>
              <button
                type="button"
                onClick={() => setWicketOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">
                Wicket Type
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WICKET_TYPES.map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => setWicketType(wt)}
                    className={`min-h-[42px] px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      wicketType === wt
                        ? 'bg-red-600 text-white border-red-400'
                        : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {wt}
                  </button>
                ))}
              </div>
            </div>

            {(wicketType === 'Caught' || wicketType === 'Stumped' || wicketType === 'Run Out') && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-400 uppercase">
                  {wicketType === 'Stumped' ? 'Wicketkeeper Name (optional)' : 'Fielder Name (optional)'}
                </label>
                <input
                  type="text"
                  value={fielderNameInput}
                  onChange={(e) => setFielderNameInput(e.target.value)}
                  placeholder="Type fielder name..."
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/15 text-sm text-white"
                />
                {bowlTeam.players.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {bowlTeam.players.slice(0, 8).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFielderNameInput(p.name)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300"
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {wicketType === 'Run Out' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                    Batter Dismissed
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOutBatterRole('striker')}
                      className={`h-10 rounded-lg text-xs font-semibold border ${
                        outBatterRole === 'striker'
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      Striker
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutBatterRole('nonStriker')}
                      className={`h-10 rounded-lg text-xs font-semibold border ${
                        outBatterRole === 'nonStriker'
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      Non-Striker
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                    Runs Completed
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRunOutRuns(r)}
                        className={`h-10 rounded-lg font-mono text-sm font-bold border ${
                          runOutRuns === r
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-white border-white/10'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {(wicketType === 'Run Out' || wicketType === 'Stumped') && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase mb-1.5">
                  Delivery Type
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['none', 'Legal Ball'],
                      ['wide', 'Wide (+1)'],
                      ['noball', 'No Ball (+1)'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setWicketExtra(val)}
                      className={`h-10 rounded-lg text-xs font-semibold border ${
                        wicketExtra === val
                          ? 'bg-orange-500 text-slate-950 border-orange-400'
                          : 'bg-slate-900 text-slate-300 border-white/10'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1 border-t border-white/10">
              <label className="block text-xs font-semibold text-amber-400 uppercase">
                Next Incoming Batsman Name
              </label>
              <input
                type="text"
                value={nextBatterName}
                onChange={(e) => setNextBatterName(e.target.value)}
                placeholder="Type next batsman name..."
                className="w-full h-11 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
              />
              {availableNextBatters.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {availableNextBatters.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setNextBatterName(p.name)}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
              {nextBatterName.trim() && (
                <label className="flex items-center gap-2 text-xs text-slate-300 pt-1">
                  <input
                    type="checkbox"
                    checked={nextTakesStrike}
                    onChange={(e) => setNextTakesStrike(e.target.checked)}
                    className="rounded accent-orange-500"
                  />
                  <span>New batsman takes strike for next ball</span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setWicketOpen(false)}
                className="px-4 py-2.5 rounded-lg bg-slate-800 text-sm font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmWicket}
                className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold text-white"
              >
                Confirm Wicket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2nd Innings Openers Modal */}
      {inn2Open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#0d1526] border border-amber-500/40 rounded-t-2xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase text-amber-400">
                  Target: {target} Runs
                </div>
                <h3 className="font-display text-xl font-extrabold uppercase text-white">
                  2nd Innings Opening Players
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInn2Open(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Striker ({bowlTeam.name})
                </label>
                <input
                  type="text"
                  autoFocus
                  value={inn2StrikerName}
                  onChange={(e) => {
                    setInn2StrikerName(e.target.value);
                    setInn2Error('');
                  }}
                  placeholder="Type Striker name"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Non-Striker ({bowlTeam.name})
                </label>
                <input
                  type="text"
                  value={inn2NonStrikerName}
                  onChange={(e) => {
                    setInn2NonStrikerName(e.target.value);
                    setInn2Error('');
                  }}
                  placeholder="Type Non-Striker name"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Opening Bowler ({batTeam.name})
                </label>
                <input
                  type="text"
                  value={inn2BowlerName}
                  onChange={(e) => {
                    setInn2BowlerName(e.target.value);
                    setInn2Error('');
                  }}
                  placeholder="Type Bowler name"
                  className="w-full h-10 px-3 rounded-lg bg-slate-950 border border-white/20 text-sm text-white"
                />
              </div>
              {inn2Error && <div className="text-xs text-red-400 font-semibold">{inn2Error}</div>}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInn2Open(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSecondInnings}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-sm font-bold text-slate-950"
              >
                Start 2nd Innings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Selection & Typed Entry / Inline Rename Modal */}
      {playerModalMode && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 space-y-4 max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between shrink-0">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                {playerModalMode === 'striker'
                  ? `Striker (${batTeam.shortName})`
                  : playerModalMode === 'nonStriker'
                  ? `Non-Striker (${batTeam.shortName})`
                  : playerModalMode === 'bowler'
                  ? `Bowler (${bowlTeam.shortName})`
                  : 'Match Players'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPlayerModalMode(null);
                  setEditingPlayerId(null);
                }}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            {/* Direct Type-to-Set Input */}
            {playerModalMode !== 'squad' && (
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  autoFocus
                  value={typedPlayerName}
                  onChange={(e) => setTypedPlayerName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && typedPlayerName.trim()) {
                      handleApplyTypedPlayerModal();
                    }
                  }}
                  placeholder={
                    playerModalMode === 'bowler'
                      ? 'Type new bowler name...'
                      : 'Type new batsman name...'
                  }
                  className="flex-1 h-10 px-3 rounded-lg bg-slate-950 border border-orange-500/40 text-sm text-white"
                />
                <button
                  type="button"
                  disabled={!typedPlayerName.trim()}
                  onClick={handleApplyTypedPlayerModal}
                  className="h-10 px-4 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 text-xs font-bold text-slate-950 flex items-center gap-1"
                >
                  <Plus size={14} />
                  <span>Set</span>
                </button>
              </div>
            )}

            <div className="overflow-y-auto space-y-2 pr-1">
              {(playerModalMode === 'bowler'
                ? [{ team: bowlTeam, players: bowlTeam.players }]
                : playerModalMode === 'squad'
                ? [
                    { team: batTeam, players: batTeam.players },
                    { team: bowlTeam, players: bowlTeam.players },
                  ]
                : [{ team: batTeam, players: batTeam.players }]
              ).map(({ team, players }) => (
                <div key={team.id} className="space-y-1.5">
                  {playerModalMode === 'squad' && (
                    <div className="text-xs font-display font-bold uppercase tracking-wider text-amber-400 pt-2">
                      {team.name}
                    </div>
                  )}
                  {players.length === 0 ? (
                    <div className="p-3 rounded-lg bg-slate-900/60 border border-white/10 text-xs text-slate-400">
                      No players added yet for {team.name}. Type a player name above to add them.
                    </div>
                  ) : (
                    players.map((p) => {
                      const bStat = inn.battingStats[p.id];
                      const isOut = playerModalMode !== 'bowler' && bStat?.isOut;
                      const isSelected =
                        (playerModalMode === 'striker' && inn.strikerId === p.id) ||
                        (playerModalMode === 'nonStriker' && inn.nonStrikerId === p.id) ||
                        (playerModalMode === 'bowler' && inn.bowlerId === p.id);
                      const isPrevBowler =
                        playerModalMode === 'bowler' && inn.lastBowlerId === p.id && inn.needsNewBowler;

                      return (
                        <div
                          key={p.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-orange-500/15 border-orange-500/50'
                              : 'bg-slate-900/90 border-white/10'
                          }`}
                        >
                          {editingPlayerId === p.id ? (
                            <div className="flex items-center gap-2 flex-1">
                              <input
                                type="text"
                                value={editingPlayerName}
                                onChange={(e) => setEditingPlayerName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSavePlayerName(team.id, p.id);
                                }}
                                autoFocus
                                className="flex-1 h-9 px-2.5 rounded bg-slate-950 border border-orange-500/50 text-sm text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleSavePlayerName(team.id, p.id)}
                                className="p-2 rounded-lg bg-emerald-600 text-white"
                              >
                                <Check size={14} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={playerModalMode === 'squad' || isOut}
                                onClick={() => {
                                  if (playerModalMode === 'striker') {
                                    onUpdateMatch(selectActivePlayers(match, { strikerId: p.id }));
                                  } else if (playerModalMode === 'nonStriker') {
                                    onUpdateMatch(selectActivePlayers(match, { nonStrikerId: p.id }));
                                  } else if (playerModalMode === 'bowler') {
                                    onUpdateMatch(selectActivePlayers(match, { bowlerId: p.id }));
                                  }
                                  setPlayerModalMode(null);
                                }}
                                className="flex-1 text-left flex items-center justify-between gap-2 disabled:opacity-50"
                              >
                                <div>
                                  <div className="text-sm font-medium text-white">
                                    {p.name}
                                    {isOut && (
                                      <span className="ml-2 text-xs text-red-400">
                                        ({bStat.dismissalText})
                                      </span>
                                    )}
                                    {isPrevBowler && (
                                      <span className="ml-2 text-xs text-amber-400">
                                        (Bowled last over)
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400">{p.role}</div>
                                </div>
                                {isSelected && (
                                  <span className="text-xs font-semibold text-orange-400">Active</span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditPlayer(p)}
                                title="Edit player name"
                                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                              >
                                <Edit3 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Team Name & Logo Modal */}
      {editingTeamId && teamDraft && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#0d1526] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold uppercase text-white">Edit Team Identity</h3>
              <button
                type="button"
                onClick={() => setEditingTeamId(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <TeamLogo
                team={{
                  name: teamDraft.name,
                  shortName: teamDraft.shortName,
                  color: teamDraft.color,
                  logoStyle: teamDraft.logoStyle,
                  logoDataUrl: teamDraft.logoDataUrl,
                }}
                size="xl"
              />
              <div className="space-y-1.5">
                <label className="inline-block px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer">
                  Upload Logo Image
                  <input type="file" accept="image/*" onChange={handleTeamLogoUpload} className="hidden" />
                </label>
                {teamDraft.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setTeamDraft({ ...teamDraft, logoDataUrl: undefined })}
                    className="block text-xs text-red-400 hover:underline"
                  >
                    Remove custom image
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Team Name</label>
                <input
                  type="text"
                  value={teamDraft.name}
                  onChange={(e) => setTeamDraft({ ...teamDraft, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Code</label>
                <input
                  type="text"
                  maxLength={4}
                  value={teamDraft.shortName}
                  onChange={(e) => setTeamDraft({ ...teamDraft, shortName: e.target.value.toUpperCase() })}
                  className="w-full h-10 px-3 rounded-lg bg-slate-900 border border-white/15 text-sm font-mono text-white uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Team Color</label>
              <div className="flex flex-wrap gap-2">
                {TEAM_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTeamDraft({ ...teamDraft, color: c })}
                    className={`w-8 h-8 rounded-lg border-2 ${
                      teamDraft.color === c ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Crest Icon</label>
              <div className="grid grid-cols-6 gap-2">
                {LOGO_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTeamDraft({ ...teamDraft, logoStyle: st, logoDataUrl: undefined })}
                    className={`h-9 rounded-lg text-xs capitalize border ${
                      teamDraft.logoStyle === st && !teamDraft.logoDataUrl
                        ? 'bg-orange-500 text-slate-950 border-orange-400 font-semibold'
                        : 'bg-slate-900 text-slate-300 border-white/10'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTeamId(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTeamDraft}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-sm font-semibold text-slate-950"
              >
                Save Team
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
