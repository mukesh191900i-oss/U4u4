import React, { useEffect, useState } from 'react';
import { MatchState } from '../types/cricket';
import {
  calcRunRate,
  formatOvers,
  getPlayerName,
  getTeamById,
} from '../engine/cricketEngine';
import { TeamLogo } from './TeamLogo';

interface PrismBroadcastBarProps {
  match: Omit<MatchState, 'undoStack'>;
}

export const PrismBroadcastBar: React.FC<PrismBroadcastBarProps> = ({ match }) => {
  const [activeStingerId, setActiveStingerId] = useState<string | null>(null);

  useEffect(() => {
    const b = match.lastBanner;
    if (!b) return;
    if (Date.now() - b.timestamp > 4500) return;
    setActiveStingerId(b.id);
    const timer = window.setTimeout(() => {
      setActiveStingerId((cur) => (cur === b.id ? null : cur));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [match.lastBanner?.id]);

  const inn = match.innings[match.currentInningsIndex] ?? match.innings[0];
  const batTeam = getTeamById(match as MatchState, inn.battingTeamId);
  const bowlTeam = getTeamById(match as MatchState, inn.bowlingTeamId);

  const strikerStat = inn.strikerId ? inn.battingStats[inn.strikerId] : undefined;
  const nonStrikerStat = inn.nonStrikerId ? inn.battingStats[inn.nonStrikerId] : undefined;
  const bowlerStat = inn.bowlerId ? inn.bowlingStats[inn.bowlerId] : undefined;

  const crr = calcRunRate(inn.runs, inn.legalBalls);
  const isSecond = match.currentInningsIndex === 1;
  const target = match.target ?? (match.innings[0] ? match.innings[0].runs + 1 : null);
  const maxBalls = match.oversLimit * 6;
  const ballsRem = Math.max(0, maxBalls - inn.legalBalls);
  const runsNeeded = target !== null ? Math.max(0, target - inn.runs) : null;
  const rrr =
    isSecond && runsNeeded !== null && ballsRem > 0
      ? ((runsNeeded / ballsRem) * 6).toFixed(2)
      : isSecond && runsNeeded === 0
      ? '0.00'
      : null;

  const showStinger = match.lastBanner && activeStingerId === match.lastBanner.id;

  return (
    <div className="w-full max-w-[1160px] mx-auto select-none pointer-events-none">
      {/* Transient Broadcast Event Stinger (4 / 6 / WICKET / FREE HIT) */}
      {showStinger && match.lastBanner && (
        <div className="mb-2 flex justify-center">
          <div
            className={`px-6 py-1.5 rounded-t-lg border-t-2 shadow-2xl flex items-center gap-3 text-sm font-display font-extrabold tracking-widest uppercase ${
              match.lastBanner.type === 'WICKET'
                ? 'bg-red-700/95 border-red-300 text-white'
                : match.lastBanner.type === 'SIX' || match.lastBanner.type === 'HUNDRED'
                ? 'bg-amber-500/95 border-white text-slate-950'
                : match.lastBanner.type === 'FOUR' || match.lastBanner.type === 'FIFTY'
                ? 'bg-emerald-500/95 border-white text-slate-950'
                : 'bg-orange-500/95 border-amber-200 text-slate-950'
            }`}
          >
            <span>{match.lastBanner.title}</span>
            {match.lastBanner.subtitle && (
              <span className="font-sans text-xs font-bold opacity-90 normal-case tracking-normal">
                {match.lastBanner.subtitle}
              </span>
            )}
          </div>
        </div>
      )}

      {/* International TV Lower-Third Graphic */}
      <div className="rounded-xl overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.65)] border border-white/15 bg-[#060a14]/95">
        {/* Top Accent Gold/Orange Hairline */}
        <div
          className="h-1 w-full"
          style={{
            background: `linear-gradient(90deg, ${batTeam.color} 0%, #f97316 45%, #f59e0b 75%, ${bowlTeam.color} 100%)`,
          }}
        />

        {/* Main Scorebug Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch divide-y md:divide-y-0 md:divide-x divide-white/10">
          {/* Block 1: Team + Score + Overs + CRR/RRR (4 cols) */}
          <div className="md:col-span-4 px-4 py-2.5 bg-gradient-to-r from-[#0d172b] to-[#080e1c] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamLogo team={batTeam} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-lg font-extrabold tracking-wider uppercase text-white">
                    {batTeam.shortName}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    v {bowlTeam.shortName}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300 tabular-nums">
                  <span>CRR {crr}</span>
                  {rrr && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="text-amber-400 font-semibold">RRR {rrr}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-2xl font-extrabold text-white leading-none tabular-nums">
                {inn.runs}/{inn.wickets}
              </div>
              <div className="font-mono text-xs font-semibold text-amber-400 mt-1 tabular-nums">
                {formatOvers(inn.legalBalls)} <span className="text-slate-400">/ {match.oversLimit}</span>
              </div>
            </div>
          </div>

          {/* Block 2: Striker & Non-Striker (4 cols) */}
          <div className="md:col-span-4 px-4 py-2 bg-[#091121] flex flex-col justify-center gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                <span className="font-semibold text-white truncate">
                  {getPlayerName(batTeam, inn.strikerId)}
                </span>
                <span className="text-orange-400 font-bold">*</span>
              </div>
              <div className="font-mono font-bold text-white tabular-nums shrink-0">
                {strikerStat?.runs ?? 0}
                <span className="text-slate-400 font-normal text-[11px] ml-1">
                  ({strikerStat?.balls ?? 0})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0 pl-3">
                <span className="font-medium text-slate-300 truncate">
                  {getPlayerName(batTeam, inn.nonStrikerId)}
                </span>
              </div>
              <div className="font-mono font-semibold text-slate-300 tabular-nums shrink-0">
                {nonStrikerStat?.runs ?? 0}
                <span className="text-slate-400 font-normal text-[11px] ml-1">
                  ({nonStrikerStat?.balls ?? 0})
                </span>
              </div>
            </div>
          </div>

          {/* Block 3: Bowler + Current Over Balls (4 cols) */}
          <div className="md:col-span-4 px-4 py-2 bg-[#070d1a] flex flex-col justify-center gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-display font-bold uppercase tracking-wider text-amber-400">
                  BOWL
                </span>
                <span className="font-semibold text-white truncate">
                  {getPlayerName(bowlTeam, inn.bowlerId)}
                </span>
              </div>
              <div className="font-mono font-semibold text-slate-200 tabular-nums shrink-0">
                {bowlerStat?.wickets ?? 0}-{bowlerStat?.runsConceded ?? 0}{' '}
                <span className="text-slate-400 text-[11px]">
                  ({formatOvers(bowlerStat?.legalBalls ?? 0)})
                </span>
              </div>
            </div>

            {/* Current Over Balls */}
            <div className="flex items-center gap-1.5 overflow-hidden">
              {inn.currentOverBalls.length === 0 ? (
                <span className="text-[11px] text-slate-500">New Over</span>
              ) : (
                inn.currentOverBalls.slice(-8).map((b) => (
                  <span
                    key={b.id}
                    className={`min-w-[22px] h-5 px-1 rounded text-[10px] font-mono font-bold flex items-center justify-center tabular-nums ${
                      b.isWicket
                        ? 'bg-red-600 text-white'
                        : b.isBoundarySix
                        ? 'bg-amber-500 text-slate-950'
                        : b.isBoundaryFour
                        ? 'bg-emerald-500 text-slate-950'
                        : b.extraType
                        ? 'bg-orange-500/30 text-orange-300'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {b.label}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Bottom Broadcast Status Strip (Target / Chase / Free Hit / Result) */}
        {(match.status === 'completed' && match.resultText) ||
        match.status === 'innings_break' ||
        (isSecond && target !== null) ||
        inn.isFreeHit ? (
          <div className="px-4 py-1 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-transparent border-t border-white/10 flex items-center justify-between text-[11px] font-semibold">
            {match.status === 'completed' && match.resultText ? (
              <span className="text-amber-300 uppercase tracking-wider">{match.resultText}</span>
            ) : match.status === 'innings_break' ? (
              <span className="text-amber-300 uppercase tracking-wider">
                Innings Break · Target {target}
              </span>
            ) : isSecond && target !== null ? (
              <span className="text-slate-200">
                Target <span className="font-mono text-amber-400">{target}</span> ·{' '}
                <span className="text-amber-400">{batTeam.shortName}</span> need{' '}
                <span className="font-mono text-white">{runsNeeded}</span> off{' '}
                <span className="font-mono text-white">{ballsRem}</span> balls
              </span>
            ) : (
              <span className="text-slate-300">
                {match.title} · {match.oversLimit} Overs
              </span>
            )}
            {inn.isFreeHit && (
              <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-display font-extrabold tracking-wider uppercase">
                FREE HIT
              </span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
