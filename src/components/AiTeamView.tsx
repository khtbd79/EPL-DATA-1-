import React, { useEffect, useMemo } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { getWeekDataEntryReadiness } from '../constants/sheetStatus';
import type { EplTeam } from '../constants/teams';
import { getAutoUpcomingFixtures } from '../constants/upcomingFixtures';
import { syncPreMatchAiSnapshots } from '../engine/accuracy';
import { syncInvestEntriesFromAiTeam } from '../engine/invest';
import { resolveFixtureFormations } from '../engine/aggregator';
import {
  scanUpcomingWeekForAiTeam,
  type AiTeamPickCandidate,
  type FixtureScanSummary,
} from '../engine/aiTeam';
import type { MatchRecord, TeamPointsEntry, UpcomingFixtureEntry, WeeklyMatchEntry } from '../types/epl';
import { downloadAiTeamPdf } from '../utils/aiTeamPdf';

interface AiTeamViewProps {
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  customFixturesByWeek?: Record<number, UpcomingFixtureEntry[]>;
  onAnalyzeMatch: (homeTeam: EplTeam, awayTeam: EplTeam, matchDate: string) => void;
  onOpenFormation: (homeTeam: EplTeam, awayTeam: EplTeam, matchDate: string) => void;
  onOpenDataEntry?: () => void;
}

const MAX_TOP_MATCHES = 5;

const SHORT_CLUB_NAME: Record<EplTeam, string> = {
  Arsenal: 'Arsenal',
  Brighton: 'Brighton',
  'Manchester City': 'Man City',
  Liverpool: 'Liverpool',
  Bournemouth: 'Bournemouth',
  Brentford: 'Brentford',
  'Leeds United': 'Leeds',
  Chelsea: 'Chelsea',
  Everton: 'Everton',
  'Tottenham Hotspur': 'Tottenham',
  'Hull City': 'Hull',
  'Aston Villa': 'Aston Villa',
  'Newcastle United': 'Newcastle',
  'Coventry City': 'Coventry',
  Fulham: 'Fulham',
  'Ipswich Town': 'Ipswich',
  'Nottingham Forest': 'Nottm Forest',
  Sunderland: 'Sunderland',
  'Manchester United': 'Man Utd',
  'Crystal Palace': 'C. Palace',
};

export function detectUpcomingTargetWeek(
  weeklyMatches: WeeklyMatchEntry[],
  standings: TeamPointsEntry[]
): number {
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
    return Math.min(38, maxPlayed + 1);
  }

  const savedInMaxWeek = countsByWeek.get(maxWeek) ?? 0;
  if (savedInMaxWeek < 10) return maxWeek;
  return Math.min(38, maxWeek + 1);
}

export function getTopFiveAiMatches(
  targetWeek: number,
  records: MatchRecord[],
  standings: TeamPointsEntry[],
  weeklyMatches: WeeklyMatchEntry[],
  customFixturesByWeek?: Record<number, UpcomingFixtureEntry[]>
): FixtureScanSummary[] {
  const readiness = getWeekDataEntryReadiness(targetWeek, weeklyMatches, records);
  if (!readiness.isReady) {
    return [];
  }

  const autoFixtures = getAutoUpcomingFixtures(targetWeek, weeklyMatches, customFixturesByWeek);
  const scan = scanUpcomingWeekForAiTeam(autoFixtures, records, standings, weeklyMatches);
  const configuredIds = new Set<string>();
  for (const fs of scan.fixtureSummaries) {
    if (
      resolveFixtureFormations(
        fs.fixture.homeTeam,
        fs.fixture.awayTeam,
        fs.fixture.matchDate,
        records
      ).isConfigured
    ) {
      configuredIds.add(fs.fixture.id);
    }
  }
  return [...scan.fixtureSummaries]
    .filter((fs) => fs.bestOverallPick !== null && fs.suitableMarkets.length > 0)
    .sort((a, b) => {
      const confA = configuredIds.has(a.fixture.id) ? 1 : 0;
      const confB = configuredIds.has(b.fixture.id) ? 1 : 0;
      if (confB !== confA) return confB - confA;
      const scoreA = a.bestOverallPick?.aiScore ?? 0;
      const scoreB = b.bestOverallPick?.aiScore ?? 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (b.bestOverallPick?.probability ?? 0) - (a.bestOverallPick?.probability ?? 0);
    })
    .slice(0, MAX_TOP_MATCHES);
}

function marketChipClass(prob: number): string {
  if (prob >= 72) return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300';
  if (prob >= 62) return 'border-sky-500/35 bg-sky-500/15 text-sky-300';
  return 'border-amber-500/35 bg-amber-500/15 text-amber-300';
}

export function formatShortMarketLabelFromRaw(
  homeTeam: EplTeam,
  awayTeam: EplTeam,
  marketLabel: string
): string {
  const hShort = SHORT_CLUB_NAME[homeTeam] ?? homeTeam;
  const aShort = SHORT_CLUB_NAME[awayTeam] ?? awayTeam;
  if (marketLabel.startsWith(`${homeTeam} Win`)) return `${hShort} Win`;
  if (marketLabel.startsWith(`${awayTeam} Win`)) return `${aShort} Win`;
  if (marketLabel.startsWith('1X (')) return `1X (${hShort})`;
  if (marketLabel.startsWith('X2 (')) return `X2 (${aShort})`;
  if (marketLabel === `Draw No Bet — ${homeTeam}`) return `DNB ${hShort}`;
  if (marketLabel === `Draw No Bet — ${awayTeam}`) return `DNB ${aShort}`;
  return marketLabel;
}

function formatShortMarketLabel(pick: AiTeamPickCandidate): string {
  return formatShortMarketLabelFromRaw(pick.homeTeam, pick.awayTeam, pick.marketLabel);
}

export const AiTeamView: React.FC<AiTeamViewProps> = ({
  records,
  standings,
  weeklyMatches,
  customFixturesByWeek,
  onAnalyzeMatch,
  onOpenFormation,
  onOpenDataEntry,
}) => {
  const targetWeek = useMemo(
    () => detectUpcomingTargetWeek(weeklyMatches, standings),
    [weeklyMatches, standings]
  );

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
  );

  useEffect(() => {
    syncPreMatchAiSnapshots(targetWeek, topFiveMatches, weeklyMatches);
    syncInvestEntriesFromAiTeam(targetWeek, topFiveMatches, formatShortMarketLabelFromRaw);
  }, [targetWeek, topFiveMatches, weeklyMatches]);

  const handleDownloadPdf = () => {
    if (topFiveMatches.length === 0) return;
    const pdfRows = topFiveMatches.map((fs, idx) => {
      const formationStatus = resolveFixtureFormations(
        fs.fixture.homeTeam,
        fs.fixture.awayTeam,
        fs.fixture.matchDate,
        records
      );
      const formationHint =
        formationStatus.homeFormation || formationStatus.awayFormation
          ? `Set Formation (${formationStatus.homeFormation || '?'} vs ${formationStatus.awayFormation || '?'})`
          : 'Set Formation to Unlock Suitable Markets';

      return {
        rank: idx + 1,
        matchTitle: `${fs.fixture.homeTeam} vs ${fs.fixture.awayTeam}`,
        kickoffLabel: fs.fixture.kickoffNote ?? fs.fixture.matchDate,
        hasBothFormations: formationStatus.isConfigured,
        formationHint,
        markets: fs.suitableMarkets.slice(0, 3).map((m) => ({
          label: formatShortMarketLabel(m),
          probability: m.probability,
        })),
      };
    });
    downloadAiTeamPdf(targetWeek, pdfRows);
  };

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100 print:overflow-hidden print:border-slate-300 print:bg-white print:text-slate-900">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5 sm:px-6 print:border-slate-200 print:!bg-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.28) 0%, rgba(17, 26, 43, 0.95) 60%)',
          }}
        >
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl print:text-slate-900">
            AI Team — <span className="text-[#FF4D58]">Week {targetWeek} (Top 5)</span>
          </h1>

          {topFiveMatches.length > 0 && (
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm bg-[#D9232E] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] focus-visible:outline-2 focus-visible:outline-white"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3.5 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-slate-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#D9232E]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          )}
        </div>

        {topFiveMatches.length === 0 ? (
          <div className="space-y-3 p-8 text-center text-sm font-medium text-slate-400">
            <p>পর্যাপ্ত ডাটা এন্ট্রি দেওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।</p>
            {onOpenDataEntry && (
              <button
                type="button"
                onClick={onOpenDataEntry}
                className="inline-flex min-h-[38px] items-center rounded-sm bg-[#D9232E] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
              >
                Data Entry সম্পন্ন করুন
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[920px] table-fixed text-left text-xs sm:text-sm print:min-w-0 print:w-full">
              <thead>
                <tr className="border-b border-[#1E2B44] bg-[#0D1524] text-[11px] font-bold uppercase tracking-wider text-slate-400 print:border-slate-200 print:bg-slate-100 print:text-slate-700">
                  <th className="w-12 px-4 py-2.5 text-center">#</th>
                  <th className="w-[260px] px-4 py-2.5 print:w-[235px]">Team / Match</th>
                  <th className="px-4 py-2.5 text-center">Suitable Markets</th>
                  <th className="w-28 px-4 py-2.5 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2942] bg-[#0F1727] print:divide-slate-200 print:bg-white">
                {topFiveMatches.map((fs, idx) => {
                  const formationStatus = resolveFixtureFormations(
                    fs.fixture.homeTeam,
                    fs.fixture.awayTeam,
                    fs.fixture.matchDate,
                    records
                  );
                  const hasBothFormations = formationStatus.isConfigured;

                  return (
                    <tr key={fs.fixture.id} className="transition-colors hover:bg-[#162238] print:break-inside-avoid print:hover:bg-white">
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm bg-[#D9232E] font-mono-num text-xs font-extrabold text-white">
                          {idx + 1}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenFormation(
                              fs.fixture.homeTeam,
                              fs.fixture.awayTeam,
                              fs.fixture.matchDate
                            )
                          }
                          className="group text-left focus-visible:outline-2 focus-visible:outline-[#D9232E]"
                        >
                          <div className="font-bold text-white transition-colors group-hover:text-[#FF4D58] group-hover:underline print:text-slate-900">
                            {fs.fixture.homeTeam} vs {fs.fixture.awayTeam}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400 print:text-slate-600">
                            {fs.fixture.kickoffNote ?? fs.fixture.matchDate}
                          </div>
                        </button>
                      </td>

                      <td className="px-4 py-3.5">
                        {hasBothFormations ? (
                          <div className="grid grid-cols-3 gap-2">
                            {fs.suitableMarkets.slice(0, 3).map((m) => (
                              <div
                                key={m.pickId}
                                className={`flex h-9 w-full items-center justify-between gap-2 rounded-sm border px-2.5 text-xs font-bold ${marketChipClass(
                                  m.probability
                                )}`}
                              >
                                <span className="truncate">{formatShortMarketLabel(m)}</span>
                                <span className="shrink-0 font-mono-num font-extrabold">
                                  {m.probability.toFixed(1)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenFormation(
                                fs.fixture.homeTeam,
                                fs.fixture.awayTeam,
                                fs.fixture.matchDate
                              )
                            }
                            className="flex h-9 w-full items-center justify-center rounded-sm border border-dashed border-[#D9232E]/60 bg-[#D9232E]/10 px-3 text-xs font-semibold text-red-300 transition-colors hover:bg-[#D9232E]/20"
                          >
                            {formationStatus.homeFormation || formationStatus.awayFormation
                              ? `Set Formation (${formationStatus.homeFormation || '?'} vs ${formationStatus.awayFormation || '?'})`
                              : 'Set Formation to Unlock Suitable Markets'}
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() =>
                            onAnalyzeMatch(
                              fs.fixture.homeTeam,
                              fs.fixture.awayTeam,
                              fs.fixture.matchDate
                            )
                          }
                          className="rounded-sm bg-[#D9232E] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
                        >
                          Analyze
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
