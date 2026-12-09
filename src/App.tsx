import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, PlayCircle, Radio, Trophy, Tv, Users } from 'lucide-react';
import { MatchState, Team, Tournament, TournamentFixture } from './types/cricket';
import {
  loadActiveMatch,
  loadOrCreateRoomCode,
  loadSavedTeams,
  loadTournaments,
  saveActiveMatch,
  saveRoomCode,
  saveTeams,
  saveTournaments,
} from './utils/storage';
import { publishToPrismOverlay } from './utils/prismSync';
import { formatOvers } from './engine/cricketEngine';
import { LiveScorerView } from './components/LiveScorerView';
import { ScorecardView } from './components/ScorecardView';
import { TeamsManagerView } from './components/TeamsManagerView';
import { TournamentsView } from './components/TournamentsView';
import { PrismOverlayStudioView } from './components/PrismOverlayStudioView';
import { PrismOverlayPage } from './components/PrismOverlayPage';
import { QuickMatchModal } from './components/QuickMatchModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type AppTab = 'scorer' | 'scorecard' | 'teams' | 'tournaments' | 'prism';

function parseOverlayParams(): { isOverlay: boolean; roomCode: string | null } {
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash;
  const isOverlay = params.get('overlay') === '1' || hash.includes('overlay');
  const roomParam = params.get('room');
  return {
    isOverlay,
    roomCode: roomParam ? roomParam.trim().toUpperCase() : null,
  };
}

export default function App() {
  const overlayInfo = useMemo(() => parseOverlayParams(), []);

  if (overlayInfo.isOverlay) {
    const room = overlayInfo.roomCode || loadOrCreateRoomCode();
    return <PrismOverlayPage roomCode={room} />;
  }

  return <ScorerApplication />;
}

function ScorerApplication() {
  const [teams, setTeams] = useState<Team[]>(() => loadSavedTeams());
  const [match, setMatch] = useState<MatchState>(() => loadActiveMatch(loadSavedTeams()));
  const [tournaments, setTournaments] = useState<Tournament[]>(() => loadTournaments());
  const [roomCode, setRoomCode] = useState<string>(() => loadOrCreateRoomCode());
  const [activeTab, setActiveTab] = useState<AppTab>('scorer');

  // Quick Match modal state
  const [quickMatchOpen, setQuickMatchOpen] = useState(false);
  const [qmPrefill, setQmPrefill] = useState<{
    teamAId?: string;
    teamBId?: string;
    overs?: number;
    title?: string;
    tournamentId?: string;
    tournamentFixtureId?: string;
  }>({});

  // Sync active match to localStorage & PRISM Overlay whenever match or roomCode changes
  useEffect(() => {
    saveActiveMatch(match);
    publishToPrismOverlay(roomCode, match);
  }, [match, roomCode]);

  // Sync tournament fixture completion automatically when a tournament match completes
  useEffect(() => {
    if (!match.tournamentId || !match.tournamentFixtureId) return;
    const inn1 = match.innings[0];
    const inn2 = match.innings[1];
    const maxOversBalls = match.oversLimit * 6;

    setTournaments((prev) => {
      let changed = false;
      const updated = prev.map((tour) => {
        if (tour.id !== match.tournamentId) return tour;
        const nextFixtures = tour.fixtures.map((fix) => {
          if (fix.id !== match.tournamentFixtureId) return fix;
          const nextStatus: TournamentFixture['status'] =
            match.status === 'completed' ? 'completed' : 'live';

          const getTeamScoreSummary = (teamId: string) => {
            if (inn1.battingTeamId === teamId) {
              return `${inn1.runs}/${inn1.wickets} (${formatOvers(inn1.legalBalls)})`;
            }
            if (inn2 && inn2.battingTeamId === teamId) {
              return `${inn2.runs}/${inn2.wickets} (${formatOvers(inn2.legalBalls)})`;
            }
            return undefined;
          };

          const getTeamNrrStats = (teamId: string) => {
            const inn =
              inn1.battingTeamId === teamId
                ? inn1
                : inn2 && inn2.battingTeamId === teamId
                ? inn2
                : null;
            if (!inn) return { runs: undefined, balls: undefined };
            const teamObj = match.teamA.id === teamId ? match.teamA : match.teamB;
            const maxWickets = Math.max(1, teamObj.players.length - 1);
            // ICC rule: if all out, overs faced equals full quota
            const balls = inn.wickets >= maxWickets ? maxOversBalls : inn.legalBalls;
            return { runs: inn.runs, balls };
          };

          const statsA = getTeamNrrStats(fix.teamAId);
          const statsB = getTeamNrrStats(fix.teamBId);

          if (
            fix.status === nextStatus &&
            fix.resultText === (match.resultText ?? undefined) &&
            fix.teamAScoreSummary === getTeamScoreSummary(fix.teamAId) &&
            fix.teamBScoreSummary === getTeamScoreSummary(fix.teamBId)
          ) {
            return fix;
          }

          changed = true;
          return {
            ...fix,
            status: nextStatus,
            matchId: match.id,
            resultText: match.resultText ?? undefined,
            winnerTeamId: match.winnerTeamId,
            teamAScoreSummary: getTeamScoreSummary(fix.teamAId),
            teamBScoreSummary: getTeamScoreSummary(fix.teamBId),
            teamARuns: statsA.runs,
            teamABallsFaced: statsA.balls,
            teamBRuns: statsB.runs,
            teamBBallsFaced: statsB.balls,
          };
        });
        return { ...tour, fixtures: nextFixtures };
      });

      if (changed) {
        saveTournaments(updated);
        return updated;
      }
      return prev;
    });
  }, [
    match.status,
    match.resultText,
    match.winnerTeamId,
    match.updatedAt,
    match.tournamentId,
    match.tournamentFixtureId,
  ]);

  const handleSaveTeams = (next: Team[]) => {
    setTeams(next);
    saveTeams(next);
  };

  const handleSaveTournaments = (next: Tournament[]) => {
    setTournaments(next);
    saveTournaments(next);
  };

  const handleChangeRoomCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    setRoomCode(clean);
    saveRoomCode(clean);
    publishToPrismOverlay(clean, match);
  };

  const openQuickMatch = (prefill: typeof qmPrefill = {}) => {
    setQmPrefill(prefill);
    setQuickMatchOpen(true);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'scorer', label: 'Scorer', icon: <Radio size={18} /> },
    { id: 'scorecard', label: 'Scorecard', icon: <ClipboardList size={18} /> },
    { id: 'teams', label: 'Teams', icon: <Users size={18} /> },
    { id: 'tournaments', label: 'Tournaments', icon: <Trophy size={18} /> },
    { id: 'prism', label: 'PRISM Overlay', icon: <Tv size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#070c17]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('scorer')}
            className="font-display text-xl font-extrabold tracking-wider uppercase text-white whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <span>CricScorer</span>
            <span className="text-orange-500">PRISM</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop & Tablet) */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'text-white border-orange-500'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openQuickMatch()}
              className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-slate-950 font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors"
            >
              <PlayCircle size={15} />
              <span>Quick Match</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3">
        <div className="mb-3 flex items-center justify-between gap-3 text-xs text-slate-400">
          <span className="truncate">
            {match.title} · {match.oversLimit} Overs
          </span>
          <PWAInstallButton />
        </div>

        {activeTab === 'scorer' && (
          <LiveScorerView
            match={match}
            onUpdateMatch={setMatch}
            onOpenQuickMatch={() => openQuickMatch()}
            onOpenScorecard={() => setActiveTab('scorecard')}
          />
        )}

        {activeTab === 'scorecard' && <ScorecardView match={match} />}

        {activeTab === 'teams' && (
          <TeamsManagerView
            teams={teams}
            onSaveTeams={handleSaveTeams}
            onLoadTeamInMatch={(teamId) => openQuickMatch({ teamAId: teamId })}
          />
        )}

        {activeTab === 'tournaments' && (
          <TournamentsView
            teams={teams}
            tournaments={tournaments}
            onSaveTournaments={handleSaveTournaments}
            onSaveNewTeam={(newTeam) => handleSaveTeams([...teams, newTeam])}
            onStartFixtureMatch={(tour, fix) =>
              openQuickMatch({
                teamAId: fix.teamAId,
                teamBId: fix.teamBId,
                overs: tour.oversLimit,
                title: `${tour.name} · ${fix.scheduledLabel}`,
                tournamentId: tour.id,
                tournamentFixtureId: fix.id,
              })
            }
          />
        )}

        {activeTab === 'prism' && (
          <PrismOverlayStudioView
            match={match}
            roomCode={roomCode}
            onChangeRoomCode={handleChangeRoomCode}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone, Compact <= 56px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#070c17]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-orange-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Match Setup Modal */}
      <QuickMatchModal
        open={quickMatchOpen}
        teams={teams}
        tournaments={tournaments}
        initialTeamAId={qmPrefill.teamAId}
        initialTeamBId={qmPrefill.teamBId}
        initialOvers={qmPrefill.overs}
        initialTitle={qmPrefill.title}
        tournamentId={qmPrefill.tournamentId}
        tournamentFixtureId={qmPrefill.tournamentFixtureId}
        onClose={() => setQuickMatchOpen(false)}
        onSaveNewTeam={(newTeam) => handleSaveTeams([...teams, newTeam])}
        onCreateOrLinkTournamentFixture={({
          existingTournamentId,
          newTournamentName,
          oversLimit,
          teamA,
          teamB,
          matchId,
        }) => {
          const fixtureId = `fix_${Date.now()}`;
          if (existingTournamentId) {
            const targetTour = tournaments.find((t) => t.id === existingTournamentId);
            const matchNum = (targetTour?.fixtures.length ?? 0) + 1;
            const newFix: TournamentFixture = {
              id: fixtureId,
              teamAId: teamA.id,
              teamBId: teamB.id,
              scheduledLabel: `Match ${matchNum}`,
              status: 'live',
              matchId,
            };
            const updatedTours = tournaments.map((t) => {
              if (t.id !== existingTournamentId) return t;
              const nextTeamIds = Array.from(new Set([...t.teamIds, teamA.id, teamB.id]));
              return { ...t, teamIds: nextTeamIds, fixtures: [...t.fixtures, newFix] };
            });
            handleSaveTournaments(updatedTours);
            return {
              tournamentId: existingTournamentId,
              fixtureId,
              title: `${targetTour?.name ?? 'Tournament'} · Match ${matchNum}`,
            };
          }

          const newTourId = `tour_${Date.now()}`;
          const tourName = newTournamentName || 'Champions League';
          const createdTour: Tournament = {
            id: newTourId,
            name: tourName,
            formatLabel:
              oversLimit === 20 ? 'T20' : oversLimit === 50 ? 'ODI' : `${oversLimit} Overs`,
            oversLimit,
            teamIds: [teamA.id, teamB.id],
            fixtures: [
              {
                id: fixtureId,
                teamAId: teamA.id,
                teamBId: teamB.id,
                scheduledLabel: 'Match 1',
                status: 'live',
                matchId,
              },
            ],
            createdAt: Date.now(),
          };
          handleSaveTournaments([createdTour, ...tournaments]);
          return {
            tournamentId: newTourId,
            fixtureId,
            title: `${tourName} · Match 1`,
          };
        }}
        onStartMatch={(newMatch) => {
          setMatch(newMatch);
          setActiveTab('scorer');
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
