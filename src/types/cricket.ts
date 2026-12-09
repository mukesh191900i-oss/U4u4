export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK';

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
  isCaptain?: boolean;
  isKeeper?: boolean;
}

export type LogoStyle = 'shield' | 'crown' | 'star' | 'flame' | 'bolt' | 'lion';

export interface Team {
  id: string;
  name: string;
  shortName: string; // e.g., IND, AUS
  color: string; // hex accent color
  secondaryColor?: string;
  logoStyle: LogoStyle;
  logoDataUrl?: string; // optional uploaded custom logo
  players: Player[];
}

export type WicketType =
  | 'Bowled'
  | 'Caught'
  | 'LBW'
  | 'Run Out'
  | 'Stumped'
  | 'Hit Wicket'
  | 'Retired Hurt'
  | 'Retired Out';

export interface BattingStat {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  isRetiredHurt?: boolean;
  dismissalText: string;
  battingOrder: number;
}

export interface BowlingStat {
  playerId: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  dots: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  playerId: string;
  playerName: string;
  dismissalText: string;
}

export interface BallEvent {
  id: string;
  overNumber: number; // 0-indexed over
  ballInOver: number; // 1-6 for legal balls, or 0 if extra
  label: string; // "0", "1", "4", "6", "WD", "NB", "B1", "LB2", "W"
  runsTotal: number;
  isLegal: boolean;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWicket: boolean;
  extraType?: 'wide' | 'noball' | 'bye' | 'legbye';
  strikerId: string;
  bowlerId: string;
  commentary?: string;
}

export interface InningsState {
  inningsNumber: 1 | 2;
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  battingStats: Record<string, BattingStat>;
  bowlingStats: Record<string, BowlingStat>;
  battingOrderIds: string[];
  bowlingOrderIds: string[];
  fallOfWickets: FallOfWicket[];
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  lastBowlerId: string | null;
  currentOverBalls: BallEvent[];
  currentOverBowlerRuns: number; // runs charged to bowler in current over for maiden calculation
  allBalls: BallEvent[];
  isFreeHit: boolean;
  isCompleted: boolean;
  partnershipRuns: number;
  partnershipBalls: number;
  needsNewBatter: boolean;
  needsNewBowler: boolean;
}

export type MatchStatus = 'setup' | 'live' | 'innings_break' | 'completed';

export interface MatchBannerEvent {
  id: string;
  type: 'FOUR' | 'SIX' | 'WICKET' | 'FREE_HIT' | 'FIFTY' | 'HUNDRED' | 'OVER';
  title: string;
  subtitle?: string;
  timestamp: number;
}

export interface MatchSnapshot {
  status: MatchStatus;
  currentInningsIndex: 0 | 1;
  innings: [InningsState, InningsState | null];
  target: number | null;
  resultText: string | null;
  winnerTeamId: string | null;
  lastBanner: MatchBannerEvent | null;
}

export interface MatchState {
  id: string;
  title: string;
  venue: string;
  oversLimit: number;
  playersPerTeam?: number;
  tossWinnerId: string;
  tossDecision: 'bat' | 'bowl';
  teamA: Team;
  teamB: Team;
  status: MatchStatus;
  currentInningsIndex: 0 | 1;
  innings: [InningsState, InningsState | null];
  target: number | null;
  resultText: string | null;
  winnerTeamId: string | null;
  lastBanner: MatchBannerEvent | null;
  tournamentId?: string;
  tournamentFixtureId?: string;
  updatedAt: number;
  undoStack: MatchSnapshot[];
}

export interface TournamentFixture {
  id: string;
  teamAId: string;
  teamBId: string;
  scheduledLabel: string;
  status: 'scheduled' | 'live' | 'completed';
  matchId?: string;
  resultText?: string;
  winnerTeamId?: string | null;
  teamAScoreSummary?: string;
  teamBScoreSummary?: string;
  teamARuns?: number;
  teamABallsFaced?: number; // full quota if all out
  teamBRuns?: number;
  teamBBallsFaced?: number; // full quota if all out
}

export interface Tournament {
  id: string;
  name: string;
  formatLabel: string; // e.g., "T20", "ODI", "10 Overs"
  oversLimit: number;
  teamIds: string[];
  fixtures: TournamentFixture[];
  createdAt: number;
}

export interface StandingsRow {
  teamId: string;
  team: Team;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  nrr: number;
  runsFor: number;
  oversFor: number;
  runsAgainst: number;
  oversAgainst: number;
}
