import {
  BallEvent,
  BattingStat,
  BowlingStat,
  InningsState,
  MatchBannerEvent,
  MatchSnapshot,
  MatchState,
  PlayerRole,
  Team,
  WicketType,
} from '../types/cricket';

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completed}.${rem}`;
}

export function calcRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return '0.00';
  return ((runs / legalBalls) * 6).toFixed(2);
}

export function calcStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return '0.00';
  return ((runs / balls) * 100).toFixed(1);
}

export function calcEconomy(runsConceded: number, legalBalls: number): string {
  if (legalBalls <= 0) return '0.00';
  return ((runsConceded / legalBalls) * 6).toFixed(2);
}

export function getTeamById(match: MatchState, teamId: string): Team {
  return match.teamA.id === teamId ? match.teamA : match.teamB;
}

export function getPlayerName(team: Team, playerId: string | null): string {
  if (!playerId) return 'Not Selected';
  return team.players.find((p) => p.id === playerId)?.name ?? 'Unknown';
}

export function getTotalExtras(innings: InningsState): number {
  const { wides, noBalls, byes, legByes } = innings.extras;
  return wides + noBalls + byes + legByes;
}

export function getMaxWickets(match: MatchState, battingTeam: Team): number {
  const squadSize = Math.max(match.playersPerTeam ?? 11, battingTeam.players.length);
  return Math.max(1, squadSize - 1);
}

function addOrFindPlayerInTeam(team: Team, rawName: string, defaultRole: PlayerRole): string | null {
  const name = rawName.trim();
  if (!name) return null;
  const existing = team.players.find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
  if (existing) return existing.id;

  const id = `${team.id}_p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  team.players.push({
    id,
    name,
    role: defaultRole,
  });
  return id;
}

export function createEmptyInnings(
  inningsNumber: 1 | 2,
  battingTeamId: string,
  bowlingTeamId: string,
  battingTeam: Team,
  bowlingTeam: Team
): InningsState {
  const battingStats: Record<string, BattingStat> = {};
  battingTeam.players.forEach((p, idx) => {
    battingStats[p.id] = {
      playerId: p.id,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissalText: '',
      battingOrder: idx,
    };
  });

  const bowlingStats: Record<string, BowlingStat> = {};
  bowlingTeam.players.forEach((p) => {
    bowlingStats[p.id] = {
      playerId: p.id,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      dots: 0,
    };
  });

  const defaultStriker = battingTeam.players[0]?.id ?? null;
  const defaultNonStriker = battingTeam.players[1]?.id ?? null;
  const defaultBowler =
    [...bowlingTeam.players].reverse().find((p) => p.role === 'BOWL' || p.role === 'AR')?.id ??
    bowlingTeam.players[bowlingTeam.players.length - 1]?.id ??
    bowlingTeam.players[0]?.id ??
    null;

  return {
    inningsNumber,
    battingTeamId,
    bowlingTeamId,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    battingStats,
    bowlingStats,
    battingOrderIds: [defaultStriker, defaultNonStriker].filter(Boolean) as string[],
    bowlingOrderIds: defaultBowler ? [defaultBowler] : [],
    fallOfWickets: [],
    strikerId: defaultStriker,
    nonStrikerId: defaultNonStriker,
    bowlerId: defaultBowler,
    lastBowlerId: null,
    currentOverBalls: [],
    currentOverBowlerRuns: 0,
    allBalls: [],
    isFreeHit: false,
    isCompleted: false,
    partnershipRuns: 0,
    partnershipBalls: 0,
    needsNewBatter: false,
    needsNewBowler: false,
  };
}

export function createMatch(params: {
  id?: string;
  title?: string;
  venue?: string;
  oversLimit: number;
  playersPerTeam?: number;
  teamA: Team;
  teamB: Team;
  tossWinnerId: string;
  tossDecision: 'bat' | 'bowl';
  strikerId?: string;
  nonStrikerId?: string;
  bowlerId?: string;
  strikerName?: string;
  nonStrikerName?: string;
  bowlerName?: string;
  tournamentId?: string;
  tournamentFixtureId?: string;
}): MatchState {
  const teamA: Team = JSON.parse(JSON.stringify(params.teamA));
  const teamB: Team = JSON.parse(JSON.stringify(params.teamB));
  const { tossWinnerId, tossDecision, oversLimit } = params;

  const battingFirstId =
    tossDecision === 'bat'
      ? tossWinnerId
      : tossWinnerId === teamA.id
      ? teamB.id
      : teamA.id;
  const bowlingFirstId = battingFirstId === teamA.id ? teamB.id : teamA.id;

  const batTeam = battingFirstId === teamA.id ? teamA : teamB;
  const bowlTeam = bowlingFirstId === teamA.id ? teamA : teamB;

  const resolvedStrikerId = params.strikerName
    ? addOrFindPlayerInTeam(batTeam, params.strikerName, 'BAT')
    : params.strikerId;
  const resolvedNonStrikerId = params.nonStrikerName
    ? addOrFindPlayerInTeam(batTeam, params.nonStrikerName, 'BAT')
    : params.nonStrikerId;
  const resolvedBowlerId = params.bowlerName
    ? addOrFindPlayerInTeam(bowlTeam, params.bowlerName, 'BOWL')
    : params.bowlerId;

  const innings1 = createEmptyInnings(1, battingFirstId, bowlingFirstId, batTeam, bowlTeam);
  if (resolvedStrikerId && batTeam.players.some((p) => p.id === resolvedStrikerId)) {
    innings1.strikerId = resolvedStrikerId;
  }
  if (resolvedNonStrikerId && batTeam.players.some((p) => p.id === resolvedNonStrikerId)) {
    innings1.nonStrikerId = resolvedNonStrikerId;
  }
  if (resolvedBowlerId && bowlTeam.players.some((p) => p.id === resolvedBowlerId)) {
    innings1.bowlerId = resolvedBowlerId;
  }
  innings1.battingOrderIds = [innings1.strikerId, innings1.nonStrikerId].filter(Boolean) as string[];
  innings1.bowlingOrderIds = innings1.bowlerId ? [innings1.bowlerId] : [];

  return {
    id: params.id ?? `match_${Date.now()}`,
    title: params.title ?? `${teamA.shortName} vs ${teamB.shortName}`,
    venue: params.venue ?? 'International Cricket Ground',
    oversLimit,
    playersPerTeam: params.playersPerTeam ?? 11,
    tossWinnerId,
    tossDecision,
    teamA,
    teamB,
    status: 'live',
    currentInningsIndex: 0,
    innings: [innings1, null],
    target: null,
    resultText: null,
    winnerTeamId: null,
    lastBanner: null,
    tournamentId: params.tournamentId,
    tournamentFixtureId: params.tournamentFixtureId,
    updatedAt: Date.now(),
    undoStack: [],
  };
}

function cloneSnapshot(match: MatchState): MatchSnapshot {
  return JSON.parse(
    JSON.stringify({
      status: match.status,
      currentInningsIndex: match.currentInningsIndex,
      innings: match.innings,
      target: match.target,
      resultText: match.resultText,
      winnerTeamId: match.winnerTeamId,
      lastBanner: match.lastBanner,
    })
  );
}

function pushUndo(match: MatchState): MatchState {
  const snap = cloneSnapshot(match);
  const stack = [...match.undoStack, snap].slice(-60);
  return { ...match, undoStack: stack };
}

export function undoLastBall(match: MatchState): MatchState {
  if (match.undoStack.length === 0) return match;
  const nextStack = [...match.undoStack];
  const prev = nextStack.pop()!;
  return {
    ...match,
    ...prev,
    undoStack: nextStack,
    updatedAt: Date.now(),
  };
}

export function ensureBatterStat(innings: InningsState, playerId: string) {
  if (!innings.battingStats[playerId]) {
    innings.battingStats[playerId] = {
      playerId,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissalText: '',
      battingOrder: Object.keys(innings.battingStats).length,
    };
  }
  if (!innings.battingOrderIds.includes(playerId)) {
    innings.battingOrderIds.push(playerId);
  }
}

export function ensureBowlerStat(innings: InningsState, playerId: string) {
  if (!innings.bowlingStats[playerId]) {
    innings.bowlingStats[playerId] = {
      playerId,
      legalBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      dots: 0,
    };
  }
  if (!innings.bowlingOrderIds.includes(playerId)) {
    innings.bowlingOrderIds.push(playerId);
  }
}

function evaluateMatchProgress(match: MatchState): MatchState {
  const cloned: MatchState = JSON.parse(JSON.stringify(match));
  const inn = cloned.innings[cloned.currentInningsIndex];
  if (!inn) return cloned;

  const battingTeam = getTeamById(cloned, inn.battingTeamId);
  const bowlingTeam = getTeamById(cloned, inn.bowlingTeamId);
  const maxWickets = getMaxWickets(cloned, battingTeam);
  const maxBalls = cloned.oversLimit * 6;

  if (cloned.currentInningsIndex === 0) {
    if (inn.wickets >= maxWickets || inn.legalBalls >= maxBalls) {
      inn.isCompleted = true;
      inn.needsNewBatter = false;
      inn.needsNewBowler = false;
      cloned.status = 'innings_break';
      cloned.target = inn.runs + 1;
    }
  } else {
    const target = cloned.target ?? (cloned.innings[0]?.runs ?? 0) + 1;
    cloned.target = target;

    if (inn.runs >= target) {
      inn.isCompleted = true;
      inn.needsNewBatter = false;
      inn.needsNewBowler = false;
      cloned.status = 'completed';
      cloned.winnerTeamId = battingTeam.id;
      const wicketsRemaining = Math.max(1, maxWickets - inn.wickets);
      cloned.resultText = `${battingTeam.name} won by ${wicketsRemaining} wicket${
        wicketsRemaining === 1 ? '' : 's'
      }`;
    } else if (inn.wickets >= maxWickets || inn.legalBalls >= maxBalls) {
      inn.isCompleted = true;
      inn.needsNewBatter = false;
      inn.needsNewBowler = false;
      cloned.status = 'completed';
      if (inn.runs === target - 1) {
        cloned.winnerTeamId = null;
        cloned.resultText = 'Match Tied';
      } else {
        const margin = target - 1 - inn.runs;
        cloned.winnerTeamId = bowlingTeam.id;
        cloned.resultText = `${bowlingTeam.name} won by ${margin} run${margin === 1 ? '' : 's'}`;
      }
    }
  }

  return cloned;
}

export interface ScoreDeliveryInput {
  kind: 'runs' | 'wide' | 'noball' | 'bye' | 'legbye';
  runs: number;
  noBallRunsOffBat?: boolean;
}

export function scoreDelivery(match: MatchState, input: ScoreDeliveryInput): MatchState {
  if (match.status !== 'live') return match;
  const activeInn = match.innings[match.currentInningsIndex];
  if (!activeInn || activeInn.isCompleted) return match;
  if (!activeInn.strikerId || !activeInn.nonStrikerId || !activeInn.bowlerId) return match;

  const base = pushUndo(match);
  const next: MatchState = JSON.parse(JSON.stringify(base));
  const inn = next.innings[next.currentInningsIndex]!;
  const batTeam = getTeamById(next, inn.battingTeamId);

  const strikerId = inn.strikerId!;
  const bowlerId = inn.bowlerId!;
  ensureBatterStat(inn, strikerId);
  ensureBowlerStat(inn, bowlerId);

  const batter = inn.battingStats[strikerId];
  const bowler = inn.bowlingStats[bowlerId];

  if (inn.legalBalls % 6 === 0 && inn.currentOverBalls.filter((b) => b.isLegal).length >= 6) {
    inn.currentOverBalls = [];
    inn.currentOverBowlerRuns = 0;
  }

  let isLegal = true;
  let totalAdded = 0;
  let bowlerRunsAdded = 0;
  let runningRunsForStrikeSwap = 0;
  let label = '';
  let isFour = false;
  let isSix = false;
  let banner: MatchBannerEvent | null = null;
  let nextFreeHit = false;

  const prevRuns = batter.runs;

  if (input.kind === 'runs') {
    isLegal = true;
    totalAdded = input.runs;
    bowlerRunsAdded = input.runs;
    runningRunsForStrikeSwap = input.runs;

    batter.runs += input.runs;
    batter.balls += 1;
    if (input.runs === 4) {
      batter.fours += 1;
      isFour = true;
      banner = {
        id: `b_${Date.now()}`,
        type: 'FOUR',
        title: 'BOUNDARY · 4',
        subtitle: `${getPlayerName(batTeam, strikerId)}`,
        timestamp: Date.now(),
      };
    } else if (input.runs === 6) {
      batter.sixes += 1;
      isSix = true;
      banner = {
        id: `b_${Date.now()}`,
        type: 'SIX',
        title: 'MAXIMUM · 6',
        subtitle: `${getPlayerName(batTeam, strikerId)}`,
        timestamp: Date.now(),
      };
    }

    bowler.legalBalls += 1;
    bowler.runsConceded += input.runs;
    if (input.runs === 0) bowler.dots += 1;
    label = input.runs === 0 ? '•' : `${input.runs}`;
  } else if (input.kind === 'wide') {
    isLegal = false;
    totalAdded = 1 + input.runs;
    bowlerRunsAdded = 1 + input.runs;
    runningRunsForStrikeSwap = input.runs;

    inn.extras.wides += 1 + input.runs;
    bowler.runsConceded += 1 + input.runs;
    bowler.wides += 1;
    nextFreeHit = inn.isFreeHit;
    label = input.runs > 0 ? `WD+${input.runs}` : 'WD';
  } else if (input.kind === 'noball') {
    isLegal = false;
    const offBat = input.noBallRunsOffBat !== false;
    totalAdded = 1 + input.runs;
    bowlerRunsAdded = offBat ? 1 + input.runs : 1;
    runningRunsForStrikeSwap = input.runs;

    inn.extras.noBalls += 1;
    batter.balls += 1;
    if (offBat && input.runs > 0) {
      batter.runs += input.runs;
      if (input.runs === 4) {
        batter.fours += 1;
        isFour = true;
      } else if (input.runs === 6) {
        batter.sixes += 1;
        isSix = true;
      }
    } else if (!offBat && input.runs > 0) {
      inn.extras.byes += input.runs;
    }

    bowler.runsConceded += bowlerRunsAdded;
    bowler.noBalls += 1;
    nextFreeHit = true;
    label = input.runs > 0 ? `NB+${input.runs}` : 'NB';
    banner = {
      id: `b_${Date.now()}`,
      type: 'FREE_HIT',
      title: 'NO BALL · FREE HIT',
      subtitle: 'Next legal delivery is a Free Hit',
      timestamp: Date.now(),
    };
  } else if (input.kind === 'bye') {
    isLegal = true;
    totalAdded = input.runs;
    bowlerRunsAdded = 0;
    runningRunsForStrikeSwap = input.runs;

    inn.extras.byes += input.runs;
    batter.balls += 1;
    bowler.legalBalls += 1;
    label = `B${input.runs}`;
  } else if (input.kind === 'legbye') {
    isLegal = true;
    totalAdded = input.runs;
    bowlerRunsAdded = 0;
    runningRunsForStrikeSwap = input.runs;

    inn.extras.legByes += input.runs;
    batter.balls += 1;
    bowler.legalBalls += 1;
    label = `LB${input.runs}`;
  }

  if (prevRuns < 50 && batter.runs >= 50) {
    banner = {
      id: `b_${Date.now()}`,
      type: 'FIFTY',
      title: 'HALF CENTURY · 50*',
      subtitle: `${getPlayerName(batTeam, strikerId)} (${batter.balls}b)`,
      timestamp: Date.now(),
    };
  } else if (prevRuns < 100 && batter.runs >= 100) {
    banner = {
      id: `b_${Date.now()}`,
      type: 'HUNDRED',
      title: 'CENTURY · 100*',
      subtitle: `${getPlayerName(batTeam, strikerId)} (${batter.balls}b)`,
      timestamp: Date.now(),
    };
  }

  inn.runs += totalAdded;
  inn.partnershipRuns += totalAdded;
  inn.currentOverBowlerRuns += bowlerRunsAdded;
  if (isLegal) {
    inn.legalBalls += 1;
    inn.partnershipBalls += 1;
    inn.isFreeHit = false;
  } else {
    inn.isFreeHit = nextFreeHit;
  }

  const event: BallEvent = {
    id: `ball_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    overNumber: Math.floor((isLegal ? inn.legalBalls - 1 : inn.legalBalls) / 6),
    ballInOver: isLegal ? ((inn.legalBalls - 1) % 6) + 1 : 0,
    label,
    runsTotal: totalAdded,
    isLegal,
    isBoundaryFour: isFour,
    isBoundarySix: isSix,
    isWicket: false,
    extraType: input.kind === 'runs' ? undefined : input.kind,
    strikerId,
    bowlerId,
  };

  inn.currentOverBalls.push(event);
  inn.allBalls.push(event);

  if (runningRunsForStrikeSwap % 2 === 1) {
    const tmp = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = tmp;
  }

  const overJustCompleted = isLegal && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  if (overJustCompleted) {
    if (inn.currentOverBowlerRuns === 0 && inn.currentOverBalls.filter((b) => b.isLegal).length === 6) {
      bowler.maidens += 1;
    }
    const tmp = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = tmp;

    inn.lastBowlerId = bowlerId;
    inn.needsNewBowler = true;
    if (!banner) {
      banner = {
        id: `b_${Date.now()}`,
        type: 'OVER',
        title: `END OF OVER ${inn.legalBalls / 6}`,
        subtitle: `${batTeam.shortName} ${inn.runs}/${inn.wickets}`,
        timestamp: Date.now(),
      };
    }
  } else {
    inn.needsNewBowler = false;
  }

  next.lastBanner = banner;
  next.updatedAt = Date.now();
  return evaluateMatchProgress(next);
}

export interface ScoreWicketInput {
  wicketType: WicketType;
  fielderId?: string;
  fielderName?: string;
  outBatterRole?: 'striker' | 'nonStriker';
  completedRuns?: number;
  extraKind?: 'none' | 'wide' | 'noball';
  nextBatterId?: string;
  nextBatterName?: string;
  nextBatterTakesStrike?: boolean;
}

export function scoreWicket(match: MatchState, input: ScoreWicketInput): MatchState {
  if (match.status !== 'live') return match;
  const activeInn = match.innings[match.currentInningsIndex];
  if (!activeInn || activeInn.isCompleted) return match;
  if (!activeInn.strikerId || !activeInn.nonStrikerId || !activeInn.bowlerId) return match;

  const base = pushUndo(match);
  const next: MatchState = JSON.parse(JSON.stringify(base));
  const inn = next.innings[next.currentInningsIndex]!;
  const batTeam = getTeamById(next, inn.battingTeamId);
  const bowlTeam = getTeamById(next, inn.bowlingTeamId);

  if (inn.legalBalls % 6 === 0 && inn.currentOverBalls.filter((b) => b.isLegal).length >= 6) {
    inn.currentOverBalls = [];
    inn.currentOverBowlerRuns = 0;
  }

  const strikerId = inn.strikerId!;
  const nonStrikerId = inn.nonStrikerId!;
  const bowlerId = inn.bowlerId!;
  ensureBatterStat(inn, strikerId);
  ensureBatterStat(inn, nonStrikerId);
  ensureBowlerStat(inn, bowlerId);

  const bowler = inn.bowlingStats[bowlerId];
  const bowlerName = getPlayerName(bowlTeam, bowlerId);
  const fielderName = input.fielderName?.trim()
    ? input.fielderName.trim()
    : input.fielderId
    ? getPlayerName(bowlTeam, input.fielderId)
    : '';

  const isWide = input.extraKind === 'wide';
  const isNoBall = input.extraKind === 'noball';
  const isLegal = !isWide && !isNoBall;
  const completedRuns = input.completedRuns ?? 0;

  const runsAdded = completedRuns + (isWide || isNoBall ? 1 : 0);
  const bowlerRunsAdded = runsAdded;

  if (isWide) {
    inn.extras.wides += 1 + completedRuns;
    bowler.wides += 1;
  } else if (isNoBall) {
    inn.extras.noBalls += 1;
    bowler.noBalls += 1;
  }

  if (completedRuns > 0 && !isWide) {
    inn.battingStats[strikerId].runs += completedRuns;
  }

  if (!isWide) {
    inn.battingStats[strikerId].balls += 1;
  }

  const outBatterId =
    input.wicketType === 'Run Out' && input.outBatterRole === 'nonStriker' ? nonStrikerId : strikerId;
  const survivingBatterId = outBatterId === strikerId ? nonStrikerId : strikerId;

  const outStat = inn.battingStats[outBatterId];
  let dismissalText = '';
  let creditBowler = false;
  let countsAsTeamWicket = true;

  switch (input.wicketType) {
    case 'Bowled':
      dismissalText = `b ${bowlerName}`;
      creditBowler = true;
      break;
    case 'Caught':
      dismissalText = fielderName ? `c ${fielderName} b ${bowlerName}` : `c & b ${bowlerName}`;
      creditBowler = true;
      break;
    case 'LBW':
      dismissalText = `lbw b ${bowlerName}`;
      creditBowler = true;
      break;
    case 'Stumped':
      dismissalText = fielderName ? `st ${fielderName} b ${bowlerName}` : `st b ${bowlerName}`;
      creditBowler = true;
      break;
    case 'Hit Wicket':
      dismissalText = `hit wicket b ${bowlerName}`;
      creditBowler = true;
      break;
    case 'Run Out':
      dismissalText = fielderName ? `run out (${fielderName})` : 'run out';
      creditBowler = false;
      break;
    case 'Retired Hurt':
      dismissalText = 'retired hurt';
      creditBowler = false;
      countsAsTeamWicket = false;
      outStat.isRetiredHurt = true;
      break;
    case 'Retired Out':
      dismissalText = 'retired out';
      creditBowler = false;
      break;
  }

  if (countsAsTeamWicket) {
    outStat.isOut = true;
  }
  outStat.dismissalText = dismissalText;

  inn.runs += runsAdded;
  inn.currentOverBowlerRuns += bowlerRunsAdded;
  bowler.runsConceded += bowlerRunsAdded;
  if (isLegal) {
    inn.legalBalls += 1;
    bowler.legalBalls += 1;
    if (runsAdded === 0) bowler.dots += 1;
    inn.isFreeHit = false;
  } else if (isNoBall) {
    inn.isFreeHit = true;
  }

  if (countsAsTeamWicket) {
    inn.wickets += 1;
    if (creditBowler) {
      bowler.wickets += 1;
    }
    inn.fallOfWickets.push({
      wicketNumber: inn.wickets,
      score: inn.runs,
      overs: formatOvers(inn.legalBalls),
      playerId: outBatterId,
      playerName: getPlayerName(batTeam, outBatterId),
      dismissalText,
    });
  }

  inn.partnershipRuns = 0;
  inn.partnershipBalls = 0;

  const event: BallEvent = {
    id: `ball_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    overNumber: Math.floor((isLegal ? inn.legalBalls - 1 : inn.legalBalls) / 6),
    ballInOver: isLegal ? ((inn.legalBalls - 1) % 6) + 1 : 0,
    label: countsAsTeamWicket ? (completedRuns > 0 ? `W+${completedRuns}` : 'W') : 'RH',
    runsTotal: runsAdded,
    isLegal,
    isBoundaryFour: false,
    isBoundarySix: false,
    isWicket: countsAsTeamWicket,
    extraType: isWide ? 'wide' : isNoBall ? 'noball' : undefined,
    strikerId,
    bowlerId,
  };

  inn.currentOverBalls.push(event);
  inn.allBalls.push(event);

  const maxWickets = getMaxWickets(next, batTeam);
  const inningsWillEnd = inn.wickets >= maxWickets;

  if (!inningsWillEnd) {
    const resolvedNextId = input.nextBatterName?.trim()
      ? addOrFindPlayerInTeam(batTeam, input.nextBatterName, 'BAT')
      : input.nextBatterId;

    if (resolvedNextId) {
      ensureBatterStat(inn, resolvedNextId);
      const takesStrike = input.nextBatterTakesStrike !== false;
      if (takesStrike) {
        inn.strikerId = resolvedNextId;
        inn.nonStrikerId = survivingBatterId;
      } else {
        inn.strikerId = survivingBatterId;
        inn.nonStrikerId = resolvedNextId;
      }
      inn.needsNewBatter = false;
    } else {
      if (outBatterId === strikerId) {
        inn.strikerId = null;
      } else {
        inn.nonStrikerId = null;
      }
      inn.needsNewBatter = true;
    }
  }

  const overJustCompleted = isLegal && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  if (overJustCompleted) {
    if (inn.currentOverBowlerRuns === 0 && inn.currentOverBalls.filter((b) => b.isLegal).length === 6) {
      bowler.maidens += 1;
    }
    const tmp = inn.strikerId;
    inn.strikerId = inn.nonStrikerId;
    inn.nonStrikerId = tmp;
    inn.lastBowlerId = bowlerId;
    inn.needsNewBowler = true;
  }

  next.lastBanner = {
    id: `b_${Date.now()}`,
    type: 'WICKET',
    title: countsAsTeamWicket ? 'WICKET!' : 'RETIRED HURT',
    subtitle: `${getPlayerName(batTeam, outBatterId)} · ${dismissalText}`,
    timestamp: Date.now(),
  };
  next.updatedAt = Date.now();
  return evaluateMatchProgress(next);
}

export function swapStrike(match: MatchState): MatchState {
  const inn = match.innings[match.currentInningsIndex];
  if (!inn) return match;
  const next: MatchState = JSON.parse(JSON.stringify(match));
  const targetInn = next.innings[next.currentInningsIndex]!;
  const tmp = targetInn.strikerId;
  targetInn.strikerId = targetInn.nonStrikerId;
  targetInn.nonStrikerId = tmp;
  next.updatedAt = Date.now();
  return next;
}

export function selectActivePlayers(
  match: MatchState,
  updates: {
    strikerId?: string;
    nonStrikerId?: string;
    bowlerId?: string;
    strikerName?: string;
    nonStrikerName?: string;
    bowlerName?: string;
  }
): MatchState {
  const next: MatchState = JSON.parse(JSON.stringify(match));
  const inn = next.innings[next.currentInningsIndex];
  if (!inn) return match;

  const batTeam = getTeamById(next, inn.battingTeamId);
  const bowlTeam = getTeamById(next, inn.bowlingTeamId);

  const sId = updates.strikerName?.trim()
    ? addOrFindPlayerInTeam(batTeam, updates.strikerName, 'BAT')
    : updates.strikerId;
  const nsId = updates.nonStrikerName?.trim()
    ? addOrFindPlayerInTeam(batTeam, updates.nonStrikerName, 'BAT')
    : updates.nonStrikerId;
  const bId = updates.bowlerName?.trim()
    ? addOrFindPlayerInTeam(bowlTeam, updates.bowlerName, 'BOWL')
    : updates.bowlerId;

  if (sId) {
    ensureBatterStat(inn, sId);
    inn.strikerId = sId;
  }
  if (nsId) {
    ensureBatterStat(inn, nsId);
    inn.nonStrikerId = nsId;
  }
  if (bId) {
    ensureBowlerStat(inn, bId);
    inn.bowlerId = bId;
    inn.needsNewBowler = false;
    if (inn.legalBalls % 6 === 0 && inn.currentOverBalls.filter((b) => b.isLegal).length >= 6) {
      inn.currentOverBalls = [];
      inn.currentOverBowlerRuns = 0;
    }
  }
  if (inn.strikerId && inn.nonStrikerId) {
    inn.needsNewBatter = false;
  }
  next.updatedAt = Date.now();
  return next;
}

export function endFirstInningsManually(match: MatchState): MatchState {
  if (match.currentInningsIndex !== 0) return match;
  const base = pushUndo(match);
  const next: MatchState = JSON.parse(JSON.stringify(base));
  const inn = next.innings[0];
  inn.isCompleted = true;
  inn.needsNewBatter = false;
  inn.needsNewBowler = false;
  next.status = 'innings_break';
  next.target = inn.runs + 1;
  next.updatedAt = Date.now();
  return next;
}

export function startSecondInnings(
  match: MatchState,
  openers?: {
    strikerId?: string;
    nonStrikerId?: string;
    bowlerId?: string;
    strikerName?: string;
    nonStrikerName?: string;
    bowlerName?: string;
  }
): MatchState {
  const inn1 = match.innings[0];
  const next: MatchState = JSON.parse(JSON.stringify(match));
  const batTeamId = inn1.bowlingTeamId;
  const bowlTeamId = inn1.battingTeamId;
  const batTeam = getTeamById(next, batTeamId);
  const bowlTeam = getTeamById(next, bowlTeamId);

  const sId = openers?.strikerName?.trim()
    ? addOrFindPlayerInTeam(batTeam, openers.strikerName, 'BAT')
    : openers?.strikerId;
  const nsId = openers?.nonStrikerName?.trim()
    ? addOrFindPlayerInTeam(batTeam, openers.nonStrikerName, 'BAT')
    : openers?.nonStrikerId;
  const bId = openers?.bowlerName?.trim()
    ? addOrFindPlayerInTeam(bowlTeam, openers.bowlerName, 'BOWL')
    : openers?.bowlerId;

  const inn2 = createEmptyInnings(2, batTeamId, bowlTeamId, batTeam, bowlTeam);
  if (sId) inn2.strikerId = sId;
  if (nsId) inn2.nonStrikerId = nsId;
  if (bId) inn2.bowlerId = bId;
  inn2.battingOrderIds = [inn2.strikerId, inn2.nonStrikerId].filter(Boolean) as string[];
  inn2.bowlingOrderIds = inn2.bowlerId ? [inn2.bowlerId] : [];

  next.currentInningsIndex = 1;
  next.innings[1] = inn2;
  next.target = inn1.runs + 1;
  next.status = 'live';
  next.lastBanner = null;
  next.updatedAt = Date.now();
  return next;
}

export function updatePlayerNameInMatch(
  match: MatchState,
  teamId: string,
  playerId: string,
  newName: string
): MatchState {
  const trimmed = newName.trim();
  if (!trimmed) return match;
  const next: MatchState = JSON.parse(JSON.stringify(match));
  const team = next.teamA.id === teamId ? next.teamA : next.teamB;
  const player = team.players.find((p) => p.id === playerId);
  if (player) {
    player.name = trimmed;
  }
  next.innings.forEach((inn) => {
    if (!inn) return;
    inn.fallOfWickets.forEach((fow) => {
      if (fow.playerId === playerId) {
        fow.playerName = trimmed;
      }
    });
  });
  next.updatedAt = Date.now();
  return next;
}

export function updateTeamDetailsInMatch(
  match: MatchState,
  teamId: string,
  updates: Partial<Pick<Team, 'name' | 'shortName' | 'color' | 'logoStyle' | 'logoDataUrl'>>
): MatchState {
  const next: MatchState = JSON.parse(JSON.stringify(match));
  const team = next.teamA.id === teamId ? next.teamA : next.teamB;
  Object.assign(team, updates);
  next.title = `${next.teamA.shortName} vs ${next.teamB.shortName}`;
  next.updatedAt = Date.now();
  return next;
}

export function updateOversLimitInMatch(match: MatchState, oversLimit: number): MatchState {
  const cleanOvers = Math.max(1, Math.min(99, Math.round(oversLimit) || 1));
  const next: MatchState = JSON.parse(JSON.stringify(match));
  next.oversLimit = cleanOvers;
  next.updatedAt = Date.now();
  return evaluateMatchProgress(next);
}
