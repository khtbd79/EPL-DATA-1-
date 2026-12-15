import React, { useEffect, useMemo } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { getWeekDataEntryReadiness } from '../constants/sheetStatus';
import type { EplTeam } from '../constants/teams';
import { getAutoUpcomingFixtures } from '../constants/upcomingFixtures';
import { syncPreMatchAiSnapshots } from '../engine/accuracy';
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
  if (prob >= 72) return 'border-[#86EFAC] bg-[#DCFCE7] text-[#15803D]';
  if (prob >= 62) return 'border-[#BAE6FD] bg-[#E0F2FE] text-[#0369A1]';
  return 'border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]';
}

function formatShortMarketLabel(pick: AiTeamPickCandidate): string {
  const label = pick.marketLabel;
  const hShort = SHORT_CLUB_NAME[pick.homeTeam] ?? pick.homeTeam;
  const aShort = SHORT_CLUB_NAME[pick.awayTeam] ?? pick.awayTeam;
  if (label.startsWith(`${pick.homeTeam} Win`)) return `${hShort} Win`;
  if (label.startsWith(`${pick.awayTeam} Win`)) return `${aShort} Win`;
  if (label.startsWith('1X (')) return `1X (${hShort})`;
  if (label.startsWith('X2 (')) return `X2 (${aShort})`;
  if (label === `Draw No Bet — ${pick.homeTeam}`) return `DNB ${hShort}`;
  if (label === `Draw No Bet — ${pick.awayTeam}`) return `DNB ${aShort}`;
  return label;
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

  const dataEntryStatus = useMemo(
    () => getWeekDataEntryReadiness(targetWeek, weeklyMatches, records),
    [targetWeek, weeklyMatches, records]
  );

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
  );

  useEffect(() => {
    syncPreMatchAiSnapshots(targetWeek, topFiveMatches, weeklyMatches);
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
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F] print:overflow-hidden print:rounded-xl print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D0BA] px-4 py-3 sm:px-5">
          <h1 className="text-base font-extrabold text-[#181A1F] sm:text-lg">
            AI Team — Week {targetWeek} (Top 5)
          </h1>

          {topFiveMatches.length > 0 && (
            <div className="flex items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#F6C945] px-3 py-1.5 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] focus-visible:outline-2 focus-visible:outline-[#181A1F]"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#DECBB5] bg-white px-3 py-1.5 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#F3E5D3] focus-visible:outline-2 focus-visible:outline-[#181A1F]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          )}
        </div>

        {topFiveMatches.length === 0 ? (
          <div className="space-y-3 p-8 text-center text-sm font-medium text-[#5E564D]">
            <p>
              {!dataEntryStatus.isReady
                ? `Week ${dataEntryStatus.requiredWeek}-এর ডাটা এন্ট্রি এখনও সম্পূর্ণ হয়নি (${dataEntryStatus.updatedCount}/${dataEntryStatus.totalRequired} কলাম আপডেটেড)। Data Entry Sheet-এর সবগুলো কলাম সম্পন্ন করার পর স্বয়ংক্রিয়ভাবে AI Team — Week ${targetWeek}-এর সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।`
                : 'পর্যাপ্ত ডাটা এন্ট্রি দেওয়ার পর স্বয়ংক্রিয়ভাবে সেরা ৫টি ম্যাচ এখানে প্রদর্শিত হবে।'}
            </p>
            {!dataEntryStatus.isReady && onOpenDataEntry && (
              <button
                type="button"
                onClick={onOpenDataEntry}
                className="inline-flex min-h-[36px] items-center rounded-lg bg-[#F6C945] px-4 py-1.5 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
              >
                Data Entry সম্পন্ন করুন
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[920px] table-fixed text-left text-xs sm:text-sm print:min-w-0 print:w-full">
              <thead>
                <tr className="border-b border-[#E2D0BA] bg-[#F3E5D3] text-[11px] font-bold uppercase text-[#5E564D]">
                  <th className="w-12 px-4 py-2.5 text-center">#</th>
                  <th className="w-[260px] px-4 py-2.5 print:w-[235px]">Team / Match</th>
                  <th className="px-4 py-2.5 text-center">Suitable Markets</th>
                  <th className="w-28 px-4 py-2.5 text-right print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE2D0] bg-white">
                {topFiveMatches.map((fs, idx) => {
                  const formationStatus = resolveFixtureFormations(
                    fs.fixture.homeTeam,
                    fs.fixture.awayTeam,
                    fs.fixture.matchDate,
                    records
                  );
                  const hasBothFormations = formationStatus.isConfigured;

                  return (
                    <tr key={fs.fixture.id} className="hover:bg-[#FDF8F1] print:break-inside-avoid">
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#181A1F] font-mono-num text-xs font-extrabold text-[#F6C945]">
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
                          className="group text-left focus-visible:outline-2 focus-visible:outline-[#D9A418]"
                        >
                          <div className="font-extrabold text-[#181A1F] transition-colors group-hover:text-[#B45309] group-hover:underline">
                            {fs.fixture.homeTeam} vs {fs.fixture.awayTeam}
                          </div>
                          <div className="mt-0.5 text-xs text-[#5E564D]">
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
                                className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-2.5 text-xs font-bold ${marketChipClass(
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
                            className="flex h-9 w-full items-center justify-center rounded-lg border border-dashed border-[#D9A418] bg-[#FFFBEB] px-3 text-xs font-bold text-[#92400E] transition-colors hover:bg-[#FEF3C7]"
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
                          className="rounded-lg bg-[#F6C945] px-3 py-1.5 text-xs font-bold text-[#181A1F] hover:bg-[#E8B832]"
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

