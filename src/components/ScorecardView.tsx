import React, { useState } from 'react';
import { MatchState } from '../types/cricket';
import {
  calcEconomy,
  calcRunRate,
  calcStrikeRate,
  formatOvers,
  getPlayerName,
  getTeamById,
  getTotalExtras,
} from '../engine/cricketEngine';
import { TeamLogo } from './TeamLogo';

interface ScorecardViewProps {
  match: MatchState;
}

export const ScorecardView: React.FC<ScorecardViewProps> = ({ match }) => {
  const [selectedInnings, setSelectedInnings] = useState<0 | 1>(match.currentInningsIndex);
  const inn = match.innings[selectedInnings] ?? match.innings[0];

  const batTeam = getTeamById(match, inn.battingTeamId);
  const bowlTeam = getTeamById(match, inn.bowlingTeamId);

  const battedIds = inn.battingOrderIds;
  const didNotBat = batTeam.players.filter((p) => !battedIds.includes(p.id));
  const bowlersUsed = inn.bowlingOrderIds
    .map((id) => ({
      player: bowlTeam.players.find((p) => p.id === id),
      stat: inn.bowlingStats[id],
    }))
    .filter((x) => x.player && x.stat);

  return (
    <div className="space-y-4 pb-20 md:pb-6">
      {/* Match Summary Header */}
      <div className="broadcast-panel rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-amber-400 uppercase tracking-wider">
            Official Match Scorecard
          </div>
          <h2 className="font-display text-2xl font-extrabold uppercase text-white mt-0.5">
            {match.teamA.name} vs {match.teamB.name}
          </h2>
          <div className="text-xs text-slate-400 mt-1">
            {match.venue} · {match.oversLimit} Overs Match
            {match.target ? ` · Target ${match.target}` : ''}
          </div>
          {match.resultText && (
            <div className="mt-2 text-sm font-semibold text-amber-400">{match.resultText}</div>
          )}
        </div>

        {/* Innings Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => setSelectedInnings(0)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              selectedInnings === 0
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            1st Innings ({getTeamById(match, match.innings[0].battingTeamId).shortName})
          </button>
          <button
            type="button"
            disabled={!match.innings[1]}
            onClick={() => setSelectedInnings(1)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-40 ${
              selectedInnings === 1
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            2nd Innings{' '}
            {match.innings[1]
              ? `(${getTeamById(match, match.innings[1].battingTeamId).shortName})`
              : ''}
          </button>
        </div>
      </div>

      {/* Batting Scorecard Table */}
      <div className="broadcast-panel rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-950/70 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <TeamLogo team={batTeam} size="sm" />
            <span className="font-display text-lg font-bold uppercase text-white">
              {batTeam.name} Innings
            </span>
          </div>
          <div className="font-mono text-lg font-bold text-white tabular-nums">
            {inn.runs}/{inn.wickets}{' '}
            <span className="text-sm font-normal text-amber-400">
              ({formatOvers(inn.legalBalls)} ov · RR {calcRunRate(inn.runs, inn.legalBalls)})
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-900/40">
                <th className="py-2.5 px-4 font-semibold">Batter</th>
                <th className="py-2.5 px-3 font-semibold text-right">R</th>
                <th className="py-2.5 px-3 font-semibold text-right">B</th>
                <th className="py-2.5 px-3 font-semibold text-right">4s</th>
                <th className="py-2.5 px-3 font-semibold text-right">6s</th>
                <th className="py-2.5 px-4 font-semibold text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {battedIds.map((id) => {
                const stat = inn.battingStats[id];
                if (!stat) return null;
                const isStriker = inn.strikerId === id && !inn.isCompleted;
                const isNonStriker = inn.nonStrikerId === id && !inn.isCompleted;
                const isActive = isStriker || isNonStriker;
                return (
                  <tr key={id} className={isActive ? 'bg-orange-500/[0.06]' : 'hover:bg-white/[0.02]'}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-white">
                        {getPlayerName(batTeam, id)}
                        {isStriker && <span className="text-orange-400 ml-1">*</span>}
                      </div>
                      <div className="text-xs text-slate-400">
                        {stat.isOut
                          ? stat.dismissalText
                          : stat.isRetiredHurt
                          ? 'retired hurt'
                          : isActive
                          ? 'batting'
                          : 'not out'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-white tabular-nums">
                      {stat.runs}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {stat.balls}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {stat.fours}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {stat.sixes}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-300 tabular-nums">
                      {calcStrikeRate(stat.runs, stat.balls)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Extras, Total, Did Not Bat, Fall of Wickets */}
        <div className="px-4 py-3 border-t border-white/10 space-y-2 text-xs bg-slate-950/40">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-semibold">Extras</span>
            <span className="font-mono tabular-nums">
              <strong className="text-white">{getTotalExtras(inn)}</strong> (b {inn.extras.byes}, lb{' '}
              {inn.extras.legByes}, w {inn.extras.wides}, nb {inn.extras.noBalls})
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-200 pt-1 border-t border-white/5">
            <span className="font-semibold">Total</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {inn.runs}/{inn.wickets} ({formatOvers(inn.legalBalls)} Overs, RR{' '}
              {calcRunRate(inn.runs, inn.legalBalls)})
            </span>
          </div>
          {didNotBat.length > 0 && (
            <div className="pt-1 border-t border-white/5 text-slate-400">
              <span className="font-semibold text-slate-300">Did not bat: </span>
              {didNotBat.map((p) => p.name).join(', ')}
            </div>
          )}
          {inn.fallOfWickets.length > 0 && (
            <div className="pt-1 border-t border-white/5 text-slate-400 leading-relaxed">
              <span className="font-semibold text-slate-300">Fall of wickets: </span>
              {inn.fallOfWickets
                .map((f) => `${f.wicketNumber}-${f.score} (${f.playerName}, ${f.overs} ov)`)
                .join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Bowling Scorecard Table */}
      <div className="broadcast-panel rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-950/70 border-b border-white/10 flex items-center gap-3">
          <TeamLogo team={bowlTeam} size="sm" />
          <span className="font-display text-lg font-bold uppercase text-white">
            {bowlTeam.name} Bowling
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-slate-900/40">
                <th className="py-2.5 px-4 font-semibold">Bowler</th>
                <th className="py-2.5 px-3 font-semibold text-right">O</th>
                <th className="py-2.5 px-3 font-semibold text-right">M</th>
                <th className="py-2.5 px-3 font-semibold text-right">R</th>
                <th className="py-2.5 px-3 font-semibold text-right">W</th>
                <th className="py-2.5 px-3 font-semibold text-right">Econ</th>
                <th className="py-2.5 px-3 font-semibold text-right hidden sm:table-cell">WD</th>
                <th className="py-2.5 px-4 font-semibold text-right hidden sm:table-cell">NB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {bowlersUsed.map(({ player, stat }) => {
                if (!player || !stat) return null;
                const isActive = inn.bowlerId === player.id && !inn.isCompleted;
                return (
                  <tr key={player.id} className={isActive ? 'bg-orange-500/[0.06]' : 'hover:bg-white/[0.02]'}>
                    <td className="py-2.5 px-4 font-medium text-white">
                      {player.name}
                      {isActive && <span className="text-orange-400 ml-1">*</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200 tabular-nums">
                      {formatOvers(stat.legalBalls)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {stat.maidens}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-200 tabular-nums">
                      {stat.runsConceded}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-400 tabular-nums">
                      {stat.wickets}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {calcEconomy(stat.runsConceded, stat.legalBalls)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-400 tabular-nums hidden sm:table-cell">
                      {stat.wides}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-400 tabular-nums hidden sm:table-cell">
                      {stat.noBalls}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
