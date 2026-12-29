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
import { EPL_TEAMS } from '../constants/teams';
import { buildTeamProfile } from '../engine/aggregator';
import { scanUpcomingWeekForAiTeam } from '../engine/aiTeam';
import { detectUpcomingTargetWeek, getTopFiveAiMatches } from './AiTeamView';
import { HeroFootballGraphic } from './FootballGraphic';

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

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
  );

  const dashboardInsights = useMemo(() => {
    const autoFixtures = getAutoUpcomingFixtures(targetWeek, weeklyMatches, customFixturesByWeek);
    const scanResult = scanUpcomingWeekForAiTeam(
      autoFixtures,
      records,
      standings,
      weeklyMatches
    );
    const teamPowerRanking = scanResult.teamPowerRanking;
    const fatiguedTeams = teamPowerRanking
      .filter((entry) => entry.restDays !== null && entry.restDays <= 3)
      .sort((a, b) => (a.restDays ?? 99) - (b.restDays ?? 99) || b.powerScore - a.powerScore);

    const completenessList = EPL_TEAMS.map((team) => {
      const profile = buildTeamProfile(
        team,
        'Home',
        '',
        team,
        records,
        standings,
        weeklyMatches
      );
      return {
        team,
        completenessPct: profile.completenessPct,
      };
    }).sort((a, b) => a.completenessPct - b.completenessPct || a.team.localeCompare(b.team));

    const lowCompletenessCount = completenessList.filter((t) => t.completenessPct < 70).length;

    return { fatiguedTeams, completenessList, lowCompletenessCount };
  }, [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]);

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
      {/* Hero Banner: Deep Crimson-to-Navy Gradient + Crisp Geometric Football Frame */}
      <section className="overflow-hidden rounded-lg border border-[#24324B] shadow-xl">
        <div
          className="relative overflow-hidden px-6 py-8 sm:px-9 sm:py-12"
          style={{
            background:
              'linear-gradient(125deg, #B91C26 0%, #6A0F1D 52%, #0E1626 100%)',
          }}
        >
          {/* Right-side incoming red hexagonal football watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-[68%] opacity-25 sm:w-[58%] sm:opacity-45 lg:w-[52%] lg:opacity-50"
          >
            <HeroFootballGraphic className="h-full w-full" />
          </div>

          <div className="relative z-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-xl space-y-5">
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                Matchweek {targetWeek} Overview
              </h1>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('ai-team')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-sm bg-[#D9232E] px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#EF2B36] focus-visible:outline-2 focus-visible:outline-white"
                >
                  <span>View AI Team</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('data-entry')}
                  className="inline-flex min-h-[40px] items-center rounded-sm border border-white/30 bg-[#0B111E]/55 px-5 py-2 text-xs font-bold text-white transition-colors hover:border-white/60 hover:bg-[#0B111E]/80 focus-visible:outline-2 focus-visible:outline-white"
                >
                  Data Entry
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Diagonal White Ribbon KPI Bar (Inspired by the Dribbble Club Strip) */}
        <div
          aria-label="Overview Metrics"
          className="flex flex-col border-t border-[#1E2B44] bg-[#0D1524] md:flex-row md:items-stretch"
        >
          <div className="flex items-center justify-between px-6 py-3.5 md:w-56 md:shrink-0 md:justify-center">
            <span className="font-display text-xs font-extrabold tracking-widest text-white uppercase">
              CLUB STATS
            </span>
            <span className="text-xs font-semibold text-[#FF5B64] md:hidden">
              Week {upcomingWeekInfo.week}
            </span>
          </div>

          <div className="relative flex-1 bg-white text-[#0B111E]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 -left-5 hidden w-10 -skew-x-12 bg-white md:block"
            />
            <div className="relative z-10 grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-3.5 text-center">
                <div className="font-mono-num text-2xl font-extrabold text-[#0B111E] tabular-nums">
                  {analyses.length}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-600">
                  Total Matches Analyzed
                </div>
              </div>

              <div className="px-5 py-3.5 text-center">
                <div className="font-mono-num text-2xl font-extrabold text-[#D9232E] tabular-nums">
                  {upcomingWeekInfo.matches}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-700">
                  Upcoming Matches (Week {upcomingWeekInfo.week})
                </div>
              </div>

              <div className="px-5 py-3.5 text-center">
                <div className="font-mono-num text-2xl font-extrabold text-[#0B111E] tabular-nums">
                  {totalSavedMatches}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-600">
                  Total Saved Matches
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Market & Overall Accuracy Progress Graph */}
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B44] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-block rounded-sm border border-[#D9232E]/40 bg-[#D9232E]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FF5B64]">
              Performance
            </span>
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Market Accuracy <span className="text-[#FF4D58]">Progress</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {accuracyReport.overallPct !== null ? (
              <div className="flex items-center gap-2 font-mono-num text-xs font-semibold text-slate-300">
                <span
                  className={
                    accuracyReport.overallPct >= 65
                      ? 'text-emerald-400'
                      : accuracyReport.overallPct >= 50
                        ? 'text-amber-300'
                        : 'text-[#FF5B64]'
                  }
                >
                  Overall: {accuracyReport.overallPct}%
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  {accuracyReport.evaluatedMatchCount}{' '}
                  {accuracyReport.evaluatedMatchCount === 1 ? 'Match' : 'Matches'}
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-400">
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
                className="h-9 rounded-sm border border-[#253552] bg-[#0D1524] px-3 text-xs font-semibold text-slate-100 focus:border-[#D9232E] focus:outline-none"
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
          <div className="relative rounded-md border border-[#1E2B44] bg-[#0B111E] px-4 pt-6 pb-4 text-white sm:px-6 sm:pt-7 sm:pb-5">
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[640px] gap-3 sm:gap-4">
                {/* Y-Axis Scale (0% - 100%) */}
                <div className="flex h-56 w-10 shrink-0 flex-col justify-between pb-10 text-right font-mono-num text-[11px] font-semibold text-slate-400">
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
                  <div className="relative grid h-[184px] grid-cols-8 items-end gap-3 border-b border-l border-[#2A3B5B] px-3 pt-6 sm:gap-5 sm:px-5">
                    {[20, 40, 60, 80, 100].map((tick) => (
                      <div
                        key={tick}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-[#1D2B44]"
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
                          <span className="mb-1.5 font-mono-num text-xs font-bold tracking-tight text-white sm:text-sm">
                            {hasData ? `${bar.pct}%` : '--'}
                          </span>
                          {hasData ? (
                            <div
                              className="w-full max-w-[44px] rounded-t transition-all duration-500"
                              style={{
                                height: `${heightPct}%`,
                                background: `linear-gradient(180deg, ${bar.barTopColor} 0%, ${bar.barColor} 100%)`,
                              }}
                            />
                          ) : (
                            <div className="h-2 w-full max-w-[44px] rounded-t border border-dashed border-[#2C3E5E] bg-[#111A2B]" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* X-Axis Market Labels */}
                  <div className="grid grid-cols-8 gap-3 px-3 pt-2.5 sm:gap-5 sm:px-5">
                    {accuracyReport.bars.map((bar) => (
                      <div key={bar.key} className="text-center">
                        <div className="truncate text-[11px] font-bold text-slate-200 sm:text-xs">
                          {bar.label}
                        </div>
                        {bar.total > 0 && (
                          <div className="mt-0.5 font-mono-num text-[10px] font-medium text-slate-400">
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
        <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100 lg:col-span-2">
          <div
            className="flex min-h-[60px] items-center justify-between gap-4 border-b border-[#253552] px-5 py-3 sm:px-6"
            style={{
              background:
                'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.95) 65%)',
            }}
          >
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              AI Team — <span className="text-[#FF4D58]">Week {targetWeek}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('ai-team')}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-sm bg-[#D9232E] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
            >
              <span>AI Team</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="p-4 sm:p-5">
            {topFiveMatches.length === 0 ? (
              <div className="space-y-3 rounded-md border border-dashed border-[#253552] bg-[#0D1524] px-4 py-10 text-center text-sm font-medium text-slate-400">
                <p>পর্যাপ্ত ডাটা এন্ট্রি দেওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।</p>
                <button
                  type="button"
                  onClick={() => onNavigate('data-entry')}
                  className="inline-flex min-h-[36px] items-center rounded-sm bg-[#D9232E] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
                >
                  Data Entry সম্পন্ন করুন
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {topFiveMatches.map((fs, idx) => (
                  <button
                    key={fs.fixture.id}
                    type="button"
                    onClick={() => onNavigate('ai-team')}
                    className="group flex w-full items-center justify-between gap-4 rounded-md border border-[#1E2B44] bg-[#0D1524] px-4 py-3 text-left transition-colors hover:border-[#D9232E] hover:bg-[#162136] focus-visible:outline-2 focus-visible:outline-[#D9232E] sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#D9232E] font-mono-num text-sm font-extrabold text-white">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white sm:text-base">
                          {fs.fixture.homeTeam} vs {fs.fixture.awayTeam}
                        </div>
                        <div className="mt-0.5 text-xs font-medium text-slate-400">
                          {fs.fixture.kickoffNote ?? fs.fixture.matchDate}
                        </div>
                      </div>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#253552] bg-[#111A2B] text-slate-400 transition-colors group-hover:border-[#D9232E] group-hover:bg-[#D9232E] group-hover:text-white">
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Recent Analyses */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
          <div className="flex min-h-[60px] items-center justify-between gap-4 border-b border-[#1E2B44] px-5 py-3 sm:px-6">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Recent <span className="text-[#FF4D58]">Analyses</span>
            </h2>
            {analyses.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('match-analysis')}
                className="inline-flex min-h-[34px] items-center rounded-sm border border-[#253552] bg-[#162136] px-3 py-1 text-xs font-bold text-slate-200 transition-colors hover:border-[#D9232E] hover:text-white"
              >
                View All
              </button>
            )}
          </div>

          <div className="flex-1 p-4 sm:p-5">
            {recentAnalyses.length === 0 ? (
              <div className="flex h-full min-h-[220px] items-center justify-center rounded-md border border-dashed border-[#253552] bg-[#0D1524] px-4 py-10 text-center">
                <p className="text-sm font-medium text-slate-400">No saved match analyses yet.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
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
                      className="group flex w-full items-center justify-between gap-3 rounded-md border border-[#1E2B44] bg-[#0D1524] px-4 py-3 text-left transition-colors hover:border-[#D9232E] hover:bg-[#162136] focus-visible:outline-2 focus-visible:outline-[#D9232E]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#162238] font-mono-num text-sm font-bold text-[#FF5B64]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-white">
                            {item.homeTeam} vs {item.awayTeam}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-slate-400">
                            {dateTimeLabel}
                          </div>
                        </div>
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#253552] bg-[#111A2B] text-slate-400 transition-colors group-hover:border-[#D9232E] group-hover:bg-[#D9232E] group-hover:text-white">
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

      {/* Fatigue / Rest Alert + Data Completeness */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Fatigue / Rest Alert */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
          <div className="flex items-center justify-between gap-3 border-b border-[#1E2B44] px-5 py-3.5 sm:px-6">
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              Fatigue / <span className="text-[#FF4D58]">Rest Alert</span>
            </h2>
            <span className="rounded-sm border border-[#D9232E]/40 bg-[#D9232E]/15 px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#FF5B64]">
              {dashboardInsights.fatiguedTeams.length}
            </span>
          </div>

          <div className="flex-1 p-4 sm:p-5">
            {dashboardInsights.fatiguedTeams.length === 0 ? (
              <div className="flex h-full min-h-[160px] items-center justify-center rounded-md border border-dashed border-[#253552] bg-[#0D1524] px-4 py-8 text-center text-xs font-medium text-slate-400">
                No clubs currently have 3 or fewer rest days.
              </div>
            ) : (
              <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
                {dashboardInsights.fatiguedTeams.map((entry) => {
                  const isCritical = (entry.restDays ?? 99) <= 2;
                  return (
                    <div
                      key={entry.team}
                      className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 ${
                        isCritical
                          ? 'border-red-500/50 bg-red-500/10'
                          : 'border-amber-500/40 bg-amber-500/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {entry.team}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300">
                          Power Score {entry.powerScore.toFixed(1)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono-num text-xs font-extrabold ${
                          isCritical
                            ? 'border-red-500/60 bg-red-500/20 text-red-300'
                            : 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {entry.restDays}d rest
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Data Completeness */}
        <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B44] px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="inline-block rounded-sm border border-[#253552] bg-[#0D1524] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                Data Health
              </span>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                Data <span className="text-[#FF4D58]">Completeness</span>
              </h2>
            </div>

            {dashboardInsights.lowCompletenessCount > 0 ? (
              <span className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                Warning: {dashboardInsights.lowCompletenessCount}{' '}
                {dashboardInsights.lowCompletenessCount === 1 ? 'team' : 'teams'} below 70%
              </span>
            ) : (
              <span className="rounded-sm border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                All 20 teams at or above 70%
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
            {dashboardInsights.completenessList.map((item) => {
              const isLow = item.completenessPct < 70;
              const barColor = isLow
                ? 'bg-amber-400'
                : item.completenessPct >= 90
                  ? 'bg-emerald-500'
                  : 'bg-sky-400';

              return (
                <div
                  key={item.team}
                  className={`rounded-md border px-3.5 py-2.5 ${
                    isLow
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : 'border-[#1E2B44] bg-[#0D1524]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">
                      {item.team}
                    </span>
                    <span
                      className={`font-mono-num text-xs font-extrabold ${
                        isLow ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {item.completenessPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-[#1B2842]">
                    <div
                      className={`h-full rounded-sm ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, item.completenessPct))}%` }}
                    />
                  </div>
                  {isLow && (
                    <div className="mt-1.5 text-[10px] font-semibold text-amber-300">
                      Low completeness (&lt; 70%)
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
