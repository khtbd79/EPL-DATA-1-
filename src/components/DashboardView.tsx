import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { EPL_TEAMS, type EplTeam } from '../constants/teams';
import { buildTeamProfile } from '../engine/aggregator';
import type {
  MatchRecord,
  NavSection,
  SavedAnalysis,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';

interface DashboardViewProps {
  records: MatchRecord[];
  analyses: SavedAnalysis[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  onNavigate: (section: NavSection) => void;
  onQuickAnalyze: (homeTeam: EplTeam, awayTeam: EplTeam, matchDate: string) => void;
  onOpenAnalysis: (analysis: SavedAnalysis) => void;
}

function fmt(val: number | null): string {
  if (val === null || val === undefined || Number.isNaN(val)) return 'N/A';
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  records,
  analyses,
  standings,
  weeklyMatches,
  onNavigate,
  onQuickAnalyze,
  onOpenAnalysis,
}) => {
  const [homeTeam, setHomeTeam] = useState<EplTeam | ''>('');
  const [awayTeam, setAwayTeam] = useState<EplTeam | ''>('');
  const [matchDate, setMatchDate] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const upcomingWeekInfo = useMemo(() => {
    const countsByWeek = new Map<number, number>();
    let maxWeek = 0;

    for (const wm of weeklyMatches) {
      if (wm.week > maxWeek) maxWeek = wm.week;
      countsByWeek.set(wm.week, (countsByWeek.get(wm.week) ?? 0) + 1);
    }

    if (maxWeek === 0) {
      let maxPlayed = 0;
      for (const st of standings) {
        if (typeof st.played === 'number' && st.played > maxPlayed) {
          maxPlayed = st.played;
        }
      }
      const nextWeek = Math.min(38, maxPlayed + 1);
      return { week: nextWeek, matches: maxPlayed >= 38 ? 0 : 10 };
    }

    const savedInMaxWeek = countsByWeek.get(maxWeek) ?? 0;
    if (savedInMaxWeek < 10) {
      return { week: maxWeek, matches: Math.max(0, 10 - savedInMaxWeek) };
    }
    if (maxWeek >= 38) {
      return { week: 38, matches: 0 };
    }
    return { week: maxWeek + 1, matches: 10 };
  }, [weeklyMatches, standings]);

  const totalSavedMatches = weeklyMatches.length;

  const teamOverviewRows = useMemo(() => {
    const activeTeams = EPL_TEAMS.filter(
      (team) =>
        records.some((r) => r.team === team) ||
        weeklyMatches.some((w) => w.team === team || w.opponent === team) ||
        standings.some(
          (s) =>
            s.team === team &&
            (s.played !== null || s.points !== null || s.goalsFor !== null || s.goalsAgainst !== null)
        )
    );
    if (activeTeams.length === 0) return [];
    return activeTeams
      .map((team) => buildTeamProfile(team, 'Home', '', team, records, standings, weeklyMatches))
      .sort((a, b) => {
        if (a.leaguePosition !== null && b.leaguePosition !== null) {
          return a.leaguePosition - b.leaguePosition;
        }
        if (a.leaguePosition !== null) return -1;
        if (b.leaguePosition !== null) return 1;
        return 0;
      });
  }, [records, standings, weeklyMatches]);

  const recentAnalyses = useMemo(() => analyses.slice(0, 6), [analyses]);

  const handleStartQuickAnalysis = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!homeTeam || !awayTeam) {
      setFormError('Select both Home Team and Away Team.');
      return;
    }
    if (homeTeam === awayTeam) {
      setFormError('Home Team and Away Team must be different.');
      return;
    }
    onQuickAnalyze(homeTeam, awayTeam, matchDate);
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip (Warm Cream Cards matching screenshot top cards) */}
      <section aria-label="Overview Metrics" className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[#E6D5C0] bg-[#FBF3E8] p-4 text-center sm:p-5">
          <div className="font-mono-num text-2xl font-bold text-[#181A1F] tabular-nums sm:text-3xl">
            {analyses.length}
          </div>
          <div className="mt-1 text-xs font-medium text-[#5E564D] sm:text-sm">
            Total Matches Analyzed
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6D5C0] bg-[#FBF3E8] p-4 text-center sm:p-5">
          <div className="font-mono-num text-2xl font-bold text-[#181A1F] tabular-nums sm:text-3xl">
            {upcomingWeekInfo.matches}
          </div>
          <div className="mt-1 text-xs font-medium text-[#5E564D] sm:text-sm">
            Upcoming Matches (Week {upcomingWeekInfo.week})
          </div>
        </div>
        <div className="rounded-2xl border border-[#E6D5C0] bg-[#FBF3E8] p-4 text-center sm:p-5">
          <div className="font-mono-num text-2xl font-bold text-[#181A1F] tabular-nums sm:text-3xl">
            {totalSavedMatches}
          </div>
          <div className="mt-1 text-xs font-medium text-[#5E564D] sm:text-sm">
            Total Saved Matches
          </div>
        </div>
      </section>

      {/* Quick Access to Match Analysis (Warm Peach-Cream Hero Card with Golden Headline) */}
      <section className="rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2CBB2] px-5 py-3.5 sm:px-6">
          <h2 className="text-base font-bold text-[#EAB308] sm:text-lg">
            Quick Access to Match Analysis
          </h2>
        </div>

        <div className="p-5 sm:p-6">
          <form onSubmit={handleStartQuickAnalysis} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="quick-home" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
                Home Team
              </label>
              <select
                id="quick-home"
                value={homeTeam}
                onChange={(e) => setHomeTeam(e.target.value as EplTeam | '')}
                className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
              >
                <option value="">Select Home Team</option>
                {EPL_TEAMS.map((team) => (
                  <option key={team} value={team}>
                    {team}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-away" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
                Away Team
              </label>
              <select
                id="quick-away"
                value={awayTeam}
                onChange={(e) => setAwayTeam(e.target.value as EplTeam | '')}
                className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
              >
                <option value="">Select Away Team</option>
                {EPL_TEAMS.map((team) => (
                  <option key={team} value={team}>
                    {team}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-date" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
                Match Date
              </label>
              <input
                id="quick-date"
                type="date"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none font-mono-num"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#F6C945] px-5 py-2 text-sm font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] focus-visible:outline-2 focus-visible:outline-[#181A1F]"
              >
                <span>Analyze Match</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          {formError && (
            <p className="mt-3 text-xs font-semibold text-[#B91C1C]" role="alert">
              {formError}
            </p>
          )}
        </div>
      </section>

      {/* Main Content Grid: Team Analysis Overview + Recent Analyses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Team Analysis Overview */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F] lg:col-span-2">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
            <h2 className="text-base font-bold text-[#EAB308]">Team Analysis Overview</h2>
            <button
              type="button"
              onClick={() => onNavigate('data-entry')}
              className="min-h-[34px] rounded-full bg-[#F6C945] px-3.5 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
            >
              Add Match Data
            </button>
          </div>

          <div className="p-5 sm:p-6">
            {teamOverviewRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center">
                <p className="text-sm font-medium text-[#5E564D]">No team statistics entered yet.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('data-entry')}
                  className="mt-4 min-h-[40px] rounded-full bg-[#F6C945] px-5 py-2 text-sm font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
                >
                  Enter Team Data
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2D0BA] text-xs font-semibold text-[#5E564D]">
                      <th className="py-2.5 pr-3">Team</th>
                      <th className="px-2 py-2.5 text-right">Records</th>
                      <th className="px-2 py-2.5 text-right">GF/M</th>
                      <th className="px-2 py-2.5 text-right">GA/M</th>
                      <th className="px-2 py-2.5 text-right">xG/M</th>
                      <th className="px-2 py-2.5 text-right">xGA/M</th>
                      <th className="px-2 py-2.5 text-right">PPG</th>
                      <th className="pl-2 py-2.5 text-right">Pos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8D8C5]">
                    {teamOverviewRows.map((row) => (
                      <tr key={row.team} className="transition-colors hover:bg-[#F4E6D4]">
                        <td className="py-2.5 pr-3 font-semibold text-[#181A1F]">{row.team}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#4A433B]">{row.sampleSize}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#181A1F]">{fmt(row.goalsScored)}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#181A1F]">{fmt(row.goalsConceded)}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num font-semibold text-[#15803D]">{fmt(row.xg)}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#181A1F]">{fmt(row.xga)}</td>
                        <td className="px-2 py-2.5 text-right font-mono-num text-[#181A1F]">{fmt(row.pointsPerGame)}</td>
                        <td className="pl-2 py-2.5 text-right font-mono-num text-[#4A433B]">
                          {row.leaguePosition !== null ? row.leaguePosition : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Recent Analyses */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
            <h2 className="text-base font-bold text-[#EAB308]">Recent Analyses</h2>
            {analyses.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('match-analysis')}
                className="min-h-[34px] text-xs font-semibold text-[#EAB308] transition-colors hover:text-[#181A1F]"
              >
                View All
              </button>
            )}
          </div>

          <div className="p-5 sm:p-6">
            {recentAnalyses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center">
                <p className="text-sm font-medium text-[#5E564D]">No saved match analyses yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#E8D8C5]">
                {recentAnalyses.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenAnalysis(item)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-[#F4E6D4] focus-visible:outline-2 focus-visible:outline-[#D9A418]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#181A1F]">
                        {item.homeTeam} vs {item.awayTeam}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[#5E564D]">
                        <span className="font-mono-num">{item.matchDate || 'No date'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.prediction.predictedResult}</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`text-xs font-bold ${
                          item.prediction.confidence === 'High'
                            ? 'text-[#15803D]'
                            : item.prediction.confidence === 'Moderate'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {item.prediction.confidence}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
