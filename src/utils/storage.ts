import { MatchState, StandingsRow, Team, Tournament } from '../types/cricket';
import { createMatch } from '../engine/cricketEngine';

const KEYS = {
  TEAMS: 'cricscorer_saved_teams_v2',
  ACTIVE_MATCH: 'cricscorer_active_match_v2',
  TOURNAMENTS: 'cricscorer_tournaments_v2',
  ROOM_CODE: 'cricscorer_prism_room_v2',
};

export const DEFAULT_TEAMS: Team[] = [
  {
    id: 'team_alpha',
    name: 'Team A',
    shortName: 'TMA',
    color: '#2563EB',
    logoStyle: 'shield',
    players: [],
  },
  {
    id: 'team_beta',
    name: 'Team B',
    shortName: 'TMB',
    color: '#F97316',
    logoStyle: 'crown',
    players: [],
  },
];

export function loadSavedTeams(): Team[] {
  try {
    const raw = localStorage.getItem(KEYS.TEAMS);
    if (!raw) {
      localStorage.setItem(KEYS.TEAMS, JSON.stringify(DEFAULT_TEAMS));
      return DEFAULT_TEAMS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_TEAMS;
  } catch {
    return DEFAULT_TEAMS;
  }
}

export function saveTeams(teams: Team[]): void {
  try {
    localStorage.setItem(KEYS.TEAMS, JSON.stringify(teams));
  } catch {
    // ignore quota errors gracefully
  }
}

export function loadActiveMatch(teams: Team[]): MatchState {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_MATCH);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.innings && parsed.teamA && parsed.teamB) {
        return parsed;
      }
    }
  } catch {
    // fallback to default
  }
  const t1 = teams[0] ?? DEFAULT_TEAMS[0];
  const t2 = teams[1] ?? DEFAULT_TEAMS[1];
  const fresh = createMatch({
    oversLimit: 20,
    teamA: JSON.parse(JSON.stringify(t1)),
    teamB: JSON.parse(JSON.stringify(t2)),
    tossWinnerId: t1.id,
    tossDecision: 'bat',
  });
  saveActiveMatch(fresh);
  return fresh;
}

export function saveActiveMatch(match: MatchState): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_MATCH, JSON.stringify(match));
  } catch {
    // ignore storage quota errors
  }
}

export function loadTournaments(): Tournament[] {
  try {
    const raw = localStorage.getItem(KEYS.TOURNAMENTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTournaments(tournaments: Tournament[]): void {
  try {
    localStorage.setItem(KEYS.TOURNAMENTS, JSON.stringify(tournaments));
  } catch {
    // ignore
  }
}

export function loadOrCreateRoomCode(): string {
  try {
    const existing = localStorage.getItem(KEYS.ROOM_CODE);
    if (existing && existing.trim().length >= 4) return existing;
    const code = `PRISM-${Math.floor(1000 + Math.random() * 9000)}`;
    localStorage.setItem(KEYS.ROOM_CODE, code);
    return code;
  } catch {
    return 'PRISM-2026';
  }
}

export function saveRoomCode(code: string): void {
  try {
    localStorage.setItem(KEYS.ROOM_CODE, code.trim().toUpperCase());
  } catch {
    // ignore
  }
}

export function computeTournamentStandings(
  tournament: Tournament,
  teamsMap: Record<string, Team>
): StandingsRow[] {
  const rows: Record<string, StandingsRow> = {};

  tournament.teamIds.forEach((id) => {
    const team = teamsMap[id];
    if (!team) return;
    rows[id] = {
      teamId: id,
      team,
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      nrr: 0,
      runsFor: 0,
      oversFor: 0,
      runsAgainst: 0,
      oversAgainst: 0,
    };
  });

  tournament.fixtures.forEach((fix) => {
    if (fix.status !== 'completed') return;
    const rA = rows[fix.teamAId];
    const rB = rows[fix.teamBId];
    if (!rA || !rB) return;

    rA.played += 1;
    rB.played += 1;

    if (fix.winnerTeamId === fix.teamAId) {
      rA.won += 1;
      rA.points += 2;
      rB.lost += 1;
    } else if (fix.winnerTeamId === fix.teamBId) {
      rB.won += 1;
      rB.points += 2;
      rA.lost += 1;
    } else {
      rA.tied += 1;
      rB.tied += 1;
      rA.points += 1;
      rB.points += 1;
    }

    if (
      typeof fix.teamARuns === 'number' &&
      typeof fix.teamABallsFaced === 'number' &&
      typeof fix.teamBRuns === 'number' &&
      typeof fix.teamBBallsFaced === 'number'
    ) {
      const ovA = fix.teamABallsFaced / 6;
      const ovB = fix.teamBBallsFaced / 6;
      rA.runsFor += fix.teamARuns;
      rA.oversFor += ovA;
      rA.runsAgainst += fix.teamBRuns;
      rA.oversAgainst += ovB;

      rB.runsFor += fix.teamBRuns;
      rB.oversFor += ovB;
      rB.runsAgainst += fix.teamARuns;
      rB.oversAgainst += ovA;
    }
  });

  return Object.values(rows)
    .map((row) => {
      const forRate = row.oversFor > 0 ? row.runsFor / row.oversFor : 0;
      const againstRate = row.oversAgainst > 0 ? row.runsAgainst / row.oversAgainst : 0;
      return {
        ...row,
        nrr: row.oversFor > 0 && row.oversAgainst > 0 ? forRate - againstRate : 0,
      };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.nrr !== a.nrr) return b.nrr - a.nrr;
      return b.won - a.won;
    });
}
