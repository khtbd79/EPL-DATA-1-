import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type {
  MatchRecord,
  NavSection,
  SavedAnalysis,
  TeamPointsEntry,
  UpcomingFixtureEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import { getWeekDataEntryReadiness } from '../constants/sheetStatus';
import {
  getAutoUpcomingFixtures,
  PRELOADED_WEEK_FIXTURES,
} from '../constants/upcomingFixtures';
import {
  evaluateMarketAccuracy,
  loadPreMatchAiSnapshots,
  syncPreMatchAiSnapshots,
  type PreMatchAiSnapshot,
} from '../engine/accuracy';
import { detectUpcomingTargetWeek, getTopFiveAiMatches } from './AiTeamView';

interface DashboardViewProps {
  records: MatchRecord[];
  analyses: SavedAnalysis[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  customFixturesByWeek?: Record<number, UpcomingFixtureEntry[]>;
  onNavigate: (section: NavSection) => void;
  onOpenAnalysis: (analysis: SavedAnalysis) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  records,
  analyses,
  standings,
  weeklyMatches,
  customFixturesByWeek,
  onNavigate,
  onOpenAnalysis,
}) => {
  const upcomingWeekInfo = useMemo(() => {
    const countsByWeek = new Map<number, number>();
    let maxWeek = 0;

    for (const wm of weeklyMatches) {
      if (wm.week > maxWeek) maxWeek = wm.week;
      countsByWeek.set(wm.week, (countsByWeek.get(wm.week) ?? 0) + 1);
    }

    let nextWeek = 1;
    if (maxWeek === 0) {
      let maxPlayed = 0;
      for (const st of standings) {
        if (typeof st.played === 'number' && st.played > maxPlayed) {
          maxPlayed = st.played;
        }
      }
      if (maxPlayed >= 38) {
        return { week: 38, matches: 0 };
      }
      nextWeek = Math.min(38, maxPlayed + 1);
    } else {
      const savedInMaxWeek = countsByWeek.get(maxWeek) ?? 0;
      if (savedInMaxWeek < 10) {
        nextWeek = maxWeek;
      } else if (maxWeek >= 38) {
        return { week: 38, matches: 0 };
      } else {
        nextWeek = maxWeek + 1;
      }
    }

    const weekFixtures = getAutoUpcomingFixtures(nextWeek, weeklyMatches, customFixturesByWeek);
    const playedPairs = new Set<string>();
    for (const wm of weeklyMatches) {
      if (wm.week !== nextWeek) continue;
      const h = wm.homeAway === 'Home' ? wm.team : wm.opponent;
      const a = wm.homeAway === 'Home' ? wm.opponent : wm.team;
      playedPairs.add(`${h}|${a}`);
    }
    const remaining =
      weekFixtures.length > 0
        ? weekFixtures.filter((f) => !playedPairs.has(`${f.homeTeam}|${f.awayTeam}`)).length
        : Math.max(0, 10 - (countsByWeek.get(nextWeek) ?? 0));

    return { week: nextWeek, matches: remaining };
  }, [weeklyMatches, standings, customFixturesByWeek]);

  const targetWeek = useMemo(
    () => detectUpcomingTargetWeek(weeklyMatches, standings),
    [weeklyMatches, standings]
  );

  const dataEntryStatus = useMemo(
    () => getWeekDataEntryReadiness(targetWeek, weeklyMatches, records),
    [targetWeek, weeklyMatches, records]
  );

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
  );

  const [aiSnapshots, setAiSnapshots] = useState<PreMatchAiSnapshot[]>(() =>
    loadPreMatchAiSnapshots()
  );
  const [selectedAccuracyWeek, setSelectedAccuracyWeek] = useState<number | 'all'>('all');

  useEffect(() => {
    const updated = syncPreMatchAiSnapshots(targetWeek, topFiveMatches, weeklyMatches);
    setAiSnapshots((prev) =>
      JSON.stringify(prev) === JSON.stringify(updated) ? prev : updated
    );
  }, [targetWeek, topFiveMatches, weeklyMatches]);

  const accuracyReport = useMemo(
    () => evaluateMarketAccuracy(analyses, weeklyMatches, aiSnapshots, selectedAccuracyWeek),
    [analyses, weeklyMatches, aiSnapshots, selectedAccuracyWeek]
  );

  const totalSavedMatches = weeklyMatches.length;
  const recentAnalyses = useMemo(() => {
    return [...analyses]
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 5)
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  }, [analyses]);

  const fixtureKickoffLookup = useMemo(() => {
    const byExact = new Map<string, string>();
    const byPair = new Map<string, string>();
    const registerList = (list: UpcomingFixtureEntry[]) => {
      for (const f of list) {
        if (!f.kickoffNote) continue;
        byExact.set(`${f.homeTeam}|${f.awayTeam}|${f.matchDate}`, f.kickoffNote);
        if (!byPair.has(`${f.homeTeam}|${f.awayTeam}`)) {
          byPair.set(`${f.homeTeam}|${f.awayTeam}`, f.kickoffNote);
        }
      }
    };

    registerList(getAutoUpcomingFixtures(targetWeek, weeklyMatches, customFixturesByWeek));
    if (customFixturesByWeek) {
      for (const list of Object.values(customFixturesByWeek)) {
        registerList(list);
      }
    }
    for (const list of Object.values(PRELOADED_WEEK_FIXTURES)) {
      registerList(list);
    }

    return { byExact, byPair };
  }, [targetWeek, weeklyMatches, customFixturesByWeek]);

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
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

      {/* Market & Overall Accuracy Progress Graph */}
      <section className="overflow-hidden rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D0BA] px-5 py-3 sm:px-6">
          <h2 className="text-base font-extrabold text-[#181A1F] sm:text-lg">
            Market Accuracy Progress
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            {accuracyReport.overallPct !== null ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono-num text-xs font-extrabold ${
                  accuracyReport.overallPct >= 65
                    ? 'border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]'
                    : accuracyReport.overallPct >= 50
                      ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]'
                      : 'border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C]'
                }`}
              >
                Overall: {accuracyReport.overallPct}% · {accuracyReport.evaluatedMatchCount}{' '}
                {accuracyReport.evaluatedMatchCount === 1 ? 'Match' : 'Matches'}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#DECBB5] bg-white px-3 py-1 text-xs font-bold text-[#5E564D]">
                Waiting for Week {targetWeek} Results
              </span>
            )}

            {accuracyReport.availableWeeks.length > 0 && (
              <select
                aria-label="Filter accuracy by week"
                value={String(selectedAccuracyWeek)}
                onChange={(e) =>
                  setSelectedAccuracyWeek(
                    e.target.value === 'all' ? 'all' : Number(e.target.value)
                  )
                }
                className="h-8 rounded-lg border border-[#DECBB5] bg-white px-2.5 text-xs font-bold text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
              >
                <option value="all">All Weeks</option>
                {accuracyReport.availableWeeks.map((wk) => (
                  <option key={wk} value={String(wk)}>
                    Week {wk}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="relative rounded-xl border border-[#2F3744] bg-gradient-to-b from-[#2A333E] to-[#212730] px-4 pt-6 pb-4 text-white sm:px-6 sm:pt-7 sm:pb-5">
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[640px] gap-3 sm:gap-4">
                {/* Y-Axis Scale (0% - 100%) */}
                <div className="flex h-56 w-10 shrink-0 flex-col justify-between pb-10 text-right font-mono-num text-[11px] font-semibold text-slate-300">
                  <span>100%</span>
                  <span>80%</span>
                  <span>60%</span>
                  <span>40%</span>
                  <span>20%</span>
                  <span>0%</span>
                </div>

                {/* Bars Grid Area */}
                <div className="relative flex-1">
                  {/* Plot Box with Y/X Axis Lines + Horizontal Dashed Grid */}
                  <div className="relative grid h-[184px] grid-cols-8 items-end gap-3 border-b-2 border-l-2 border-white/60 px-3 pt-6 sm:gap-5 sm:px-5">
                    {[20, 40, 60, 80, 100].map((tick) => (
                      <div
                        key={tick}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-white/15"
                        style={{ bottom: `${tick}%` }}
                      />
                    ))}

                    {accuracyReport.bars.map((bar) => {
                      const hasData = bar.pct !== null && bar.total > 0;
                      const heightPct = hasData ? Math.max(4, bar.pct!) : 0;
                      return (
                        <div
                          key={bar.key}
                          title={
                            hasData
                              ? `${bar.label}: ${bar.pct}% (${bar.hits}/${bar.total})`
                              : `${bar.label}: No finished matches yet`
                          }
                          className="relative z-10 flex h-full flex-col items-center justify-end"
                        >
                          <span className="mb-1.5 font-mono-num text-xs font-extrabold tracking-tight text-white sm:text-sm">
                            {hasData ? `${bar.pct}%` : '--'}
                          </span>
                          {hasData ? (
                            <div
                              className="w-full max-w-[44px] rounded-t-md shadow-[0_4px_12px_rgba(0,0,0,0.35)] transition-all duration-500"
                              style={{
                                height: `${heightPct}%`,
                                background: `linear-gradient(180deg, ${bar.barTopColor} 0%, ${bar.barColor} 100%)`,
                              }}
                            />
                          ) : (
                            <div className="h-2 w-full max-w-[44px] rounded-t border border-dashed border-white/25 bg-white/5" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* X-Axis Market Labels */}
                  <div className="grid grid-cols-8 gap-3 px-3 pt-2.5 sm:gap-5 sm:px-5">
                    {accuracyReport.bars.map((bar) => (
                      <div key={bar.key} className="text-center">
                        <div className="truncate text-[11px] font-bold text-slate-100 sm:text-xs">
                          {bar.label}
                        </div>
                        {bar.total > 0 && (
                          <div className="mt-0.5 font-mono-num text-[10px] font-medium text-slate-300">
                            {bar.hits}/{bar.total}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Grid: AI Team (Top 5 Matches Preview) + Recent Analyses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="overflow-hidden rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F] lg:col-span-2">
          <div className="flex min-h-[60px] items-center justify-between gap-4 border-b border-[#E2D0BA] px-5 py-3 sm:px-6">
            <h2 className="text-base font-extrabold text-[#181A1F] sm:text-lg">
              AI Team — Week {targetWeek}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('ai-team')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#F6C945] px-3.5 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
            >
              <span>AI Team</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="p-4 sm:p-5">
            {topFiveMatches.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center text-sm font-medium text-[#5E564D]">
                <p>
                  {!dataEntryStatus.isReady
                    ? `Week ${dataEntryStatus.requiredWeek}-এর ডাটা এন্ট্রি এখনও সম্পূর্ণ হয়নি (${dataEntryStatus.updatedCount}/${dataEntryStatus.totalRequired} কলাম আপডেটেড)। সবগুলো কলামের ডাটা এন্ট্রি শেষ হওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।`
                    : 'পর্যাপ্ত ডাটা এন্ট্রি দেওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।'}
                </p>
                {!dataEntryStatus.isReady && (
                  <button
                    type="button"
                    onClick={() => onNavigate('data-entry')}
                    className="inline-flex min-h-[34px] items-center rounded-lg bg-[#F6C945] px-4 py-1.5 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
                  >
                    Data Entry সম্পন্ন করুন
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {topFiveMatches.map((fs, idx) => (
                  <button
                    key={fs.fixture.id}
                    type="button"
                    onClick={() => onNavigate('ai-team')}
                    className="group flex w-full items-center justify-between gap-4 rounded-xl border border-[#DFCBB3] bg-gradient-to-r from-[#FFFDF9] via-[#FDF7EE] to-[#F7EAD8] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(24,26,31,0.04)] transition-all hover:border-[#D9A418] hover:from-[#FFFDF9] hover:to-[#F4E3CB] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#D9A418] sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#181A1F] font-mono-num text-sm font-extrabold text-[#F6C945] shadow-xs">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-base font-extrabold text-[#181A1F] sm:text-[17px]">
                          {fs.fixture.homeTeam} vs {fs.fixture.awayTeam}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-[#6B6156] sm:text-sm">
                          {fs.fixture.kickoffNote ?? fs.fixture.matchDate}
                        </div>
                      </div>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2CFB8] bg-white/85 text-[#6B6156] transition-colors group-hover:border-[#D9A418] group-hover:bg-[#F6C945] group-hover:text-[#181A1F]">
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Analyses */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex min-h-[60px] items-center justify-between gap-4 border-b border-[#E2D0BA] px-5 py-3 sm:px-6">
            <h2 className="text-base font-extrabold text-[#181A1F] sm:text-lg">Recent Analyses</h2>
            {analyses.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('match-analysis')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#DFCBB3] bg-white px-3.5 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:border-[#D9A418] hover:bg-[#F6C945]"
              >
                <span>View All</span>
              </button>
            )}
          </div>

          <div className="flex-1 p-4 sm:p-5">
            {recentAnalyses.length === 0 ? (
              <div className="flex h-full min-h-[220px] items-center justify-center rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center">
                <p className="text-sm font-medium text-[#5E564D]">No saved match analyses yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentAnalyses.map((item, idx) => {
                  const dateTimeLabel =
                    fixtureKickoffLookup.byExact.get(
                      `${item.homeTeam}|${item.awayTeam}|${item.matchDate}`
                    ) ??
                    fixtureKickoffLookup.byPair.get(`${item.homeTeam}|${item.awayTeam}`) ??
                    (item.matchDate || 'No date');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenAnalysis(item)}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-[#DFCBB3] bg-gradient-to-r from-[#FFFDF9] via-[#FDF7EE] to-[#F7EAD8] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(24,26,31,0.04)] transition-all hover:border-[#D9A418] hover:from-[#FFFDF9] hover:to-[#F4E3CB] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-[#D9A418]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#181A1F] font-mono-num text-sm font-extrabold text-[#F6C945] shadow-xs">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-extrabold text-[#181A1F] sm:text-[15px]">
                            {item.homeTeam} vs {item.awayTeam}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-[#6B6156]">
                            {dateTimeLabel}
                          </div>
                        </div>
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2CFB8] bg-white/85 text-[#6B6156] transition-colors group-hover:border-[#D9A418] group-hover:bg-[#F6C945] group-hover:text-[#181A1F]">
                        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
