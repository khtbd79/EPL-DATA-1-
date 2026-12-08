import React, { useMemo } from 'react';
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

  const targetWeek = useMemo(
    () => detectUpcomingTargetWeek(weeklyMatches, standings),
    [weeklyMatches, standings]
  );

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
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
              <div className="rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center text-sm font-medium text-[#5E564D]">
                পর্যাপ্ত ডাটা এন্ট্রি দেওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।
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
