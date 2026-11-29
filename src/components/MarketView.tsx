import React, { useMemo } from 'react';
import { EPL_TEAMS, type EplTeam } from '../constants/teams';
import { buildTeamProfile } from '../engine/aggregator';
import { evaluateBettingMarkets } from '../engine/markets';
import { calculatePoissonPrediction } from '../engine/poisson';
import type {
  MarketAnalysisItem,
  MatchRecord,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';

interface MarketViewProps {
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  selectedHomeTeam: EplTeam | '';
  selectedAwayTeam: EplTeam | '';
  onChangeTeams: (home: EplTeam | '', away: EplTeam | '') => void;
}

type SignalTier = 'Best' | 'Strong' | 'Good' | 'Fair' | 'Avoid' | 'N/A';

function getSignalTier(prob: number | null): SignalTier {
  if (prob === null) return 'N/A';
  if (prob >= 70) return 'Best';
  if (prob >= 60) return 'Strong';
  if (prob >= 50) return 'Good';
  if (prob >= 40) return 'Fair';
  return 'Avoid';
}

function tierBadgeClass(tier: SignalTier): string {
  switch (tier) {
    case 'Best':
      return 'bg-[#16A34A] text-white';
    case 'Strong':
      return 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]';
    case 'Good':
      return 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]';
    case 'Fair':
      return 'bg-[#F3E5D3] text-[#5E564D] border border-[#DECBB5]';
    case 'Avoid':
      return 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]';
    default:
      return 'bg-[#F3E5D3] text-[#786F65] border border-[#DECBB5]';
  }
}

function barColorClass(prob: number | null): string {
  if (prob === null) return 'bg-[#EAE0D2]';
  if (prob >= 70) return 'bg-[#16A34A]';
  if (prob >= 60) return 'bg-[#22C55E]';
  if (prob >= 50) return 'bg-[#EAB308]';
  if (prob >= 40) return 'bg-[#D97706]';
  return 'bg-[#DC2626]';
}

const GROUP_DISPLAY_ORDER: Array<{ group: MarketAnalysisItem['group']; title: string }> = [
  { group: 'Goals', title: 'Goals (Over / Under)' },
  { group: 'Other Markets', title: 'Draw No Bet & Clean Sheet' },
  { group: 'Half-Time', title: 'Half-Time Markets' },
  { group: 'Corners', title: 'Corners' },
  { group: 'Cards', title: 'Cards (Bookings)' },
  { group: 'Match Result', title: 'Match Result (1X2)' },
  { group: 'Double Chance', title: 'Double Chance' },
  { group: 'Both Teams to Score', title: 'Both Teams to Score' },
];

export const MarketView: React.FC<MarketViewProps> = ({
  records,
  standings,
  weeklyMatches,
  selectedHomeTeam,
  selectedAwayTeam,
  onChangeTeams,
}) => {
  const validMatchup =
    Boolean(selectedHomeTeam) &&
    Boolean(selectedAwayTeam) &&
    selectedHomeTeam !== selectedAwayTeam;

  const bundle = useMemo(() => {
    if (!validMatchup || !selectedHomeTeam || !selectedAwayTeam) return null;

    const homeProfile = buildTeamProfile(
      selectedHomeTeam,
      'Home',
      '',
      selectedAwayTeam,
      records,
      standings,
      weeklyMatches
    );
    const awayProfile = buildTeamProfile(
      selectedAwayTeam,
      'Away',
      '',
      selectedHomeTeam,
      records,
      standings,
      weeklyMatches
    );
    const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
    const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

    const rankedBest = [...markets]
      .filter(
        (m) =>
          m.probability !== null &&
          !m.market.includes('(Projected)') &&
          m.probability >= 52
      )
      .sort((a, b) => {
        const confWeight = (c: MarketAnalysisItem['confidence']) =>
          c === 'High' ? 4 : c === 'Moderate' ? 2 : 0;
        const scoreA = (a.probability ?? 0) + confWeight(a.confidence);
        const scoreB = (b.probability ?? 0) + confWeight(b.confidence);
        return scoreB - scoreA;
      })
      .slice(0, 6);

    return { prediction, markets, rankedBest };
  }, [validMatchup, selectedHomeTeam, selectedAwayTeam, records, standings, weeklyMatches]);

  const selectCls =
    'min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-semibold text-[#181A1F] focus:border-[#D9A418] focus:outline-none';

  const renderMarketRow = (item: MarketAnalysisItem) => {
    if (!bundle) return null;
    const isTeamCorners = item.market.includes('Team Corners (Projected)');
    const isTeamCards = item.market.includes('Team Cards (Projected)');
    const isTeamProjected = isTeamCorners || isTeamCards;
    const isHomeSide =
      isTeamProjected && selectedHomeTeam && item.market.startsWith(selectedHomeTeam);
    const projectedVal = isTeamCorners
      ? isHomeSide
        ? bundle.prediction.expectedHomeCorners
        : bundle.prediction.expectedAwayCorners
      : isTeamCards
        ? isHomeSide
          ? bundle.prediction.expectedHomeCards
          : bundle.prediction.expectedAwayCards
        : null;

    const prob = isTeamCorners
      ? projectedVal !== null
        ? Math.min(100, Math.round((projectedVal / 10) * 100))
        : null
      : isTeamCards
        ? projectedVal !== null
          ? Math.min(100, Math.round((projectedVal / 5) * 100))
          : null
        : item.probability;

    const tier: SignalTier = isTeamProjected
      ? projectedVal !== null
        ? 'Good'
        : 'N/A'
      : getSignalTier(item.probability);

    const cleanLabel = item.market.replace(' (Projected)', '');

    return (
      <div key={item.market} className="flex flex-col justify-center gap-1.5 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span title={cleanLabel} className="min-w-0 truncate text-xs font-bold text-[#181A1F]">
            {cleanLabel}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {isTeamProjected ? (
              projectedVal !== null ? (
                <span className="rounded border border-[#DECBB5] bg-[#FBF2E6] px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-[#181A1F]">
                  {projectedVal}
                </span>
              ) : (
                <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${tierBadgeClass('N/A')}`}>
                  N/A
                </span>
              )
            ) : item.probability !== null ? (
              <>
                <span className="font-mono-num text-xs font-extrabold text-[#181A1F]">
                  {item.probability}%
                </span>
                <span
                  className={`min-w-[46px] rounded px-1.5 py-0.5 text-center text-[9px] font-bold uppercase ${tierBadgeClass(
                    tier
                  )}`}
                >
                  {tier}
                </span>
              </>
            ) : (
              <span
                className={`min-w-[46px] rounded px-1.5 py-0.5 text-center text-[9px] font-bold uppercase ${tierBadgeClass(
                  'N/A'
                )}`}
              >
                N/A
              </span>
            )}
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3E5D3]">
          <div
            className={`h-full rounded-full ${barColorClass(prob)}`}
            style={{
              width: prob !== null ? `${Math.min(100, Math.max(0, prob))}%` : '0%',
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Selector Card */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex items-center justify-between border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
          <h1 className="text-base font-bold text-[#EAB308]">Market</h1>
          {validMatchup && (
            <span className="rounded-lg bg-[#181A1F] px-2.5 py-0.5 text-xs font-bold text-[#F6C945]">
              {selectedHomeTeam} vs {selectedAwayTeam}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <label
              htmlFor="market-home-team"
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]"
            >
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
              Home Team
            </label>
            <select
              id="market-home-team"
              value={selectedHomeTeam}
              onChange={(e) => onChangeTeams(e.target.value as EplTeam | '', selectedAwayTeam)}
              className={selectCls}
            >
              <option value="">Select Home Team</option>
              {EPL_TEAMS.filter((t) => t !== selectedAwayTeam).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="market-away-team"
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#181A1F]"
            >
              <span className="h-2 w-2 rounded-full bg-[#181A1F]" />
              Away Team
            </label>
            <select
              id="market-away-team"
              value={selectedAwayTeam}
              onChange={(e) => onChangeTeams(selectedHomeTeam, e.target.value as EplTeam | '')}
              className={selectCls}
            >
              <option value="">Select Away Team</option>
              {EPL_TEAMS.filter((t) => t !== selectedHomeTeam).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {!validMatchup && (
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] px-4 py-10 text-center text-sm font-semibold text-[#5E564D]">
          Select Home Team and Away Team
        </section>
      )}

      {bundle && !bundle.prediction.available && (
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] px-4 py-8 text-center text-sm font-semibold text-[#B45309]">
          No match or standing data available for {selectedHomeTeam} vs {selectedAwayTeam}.
        </section>
      )}

      {bundle && bundle.prediction.available && (
        <>
          {/* Top Recommended Markets */}
          <section className="rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] text-[#181A1F]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2CBB2] px-4 py-2.5 sm:px-5">
              <h2 className="text-sm font-bold text-[#EAB308]">Best Markets</h2>
              {bundle.prediction.homeExpectedGoals !== null &&
                bundle.prediction.awayExpectedGoals !== null && (
                  <span className="font-mono-num text-xs font-bold text-[#181A1F]">
                    xG: {bundle.prediction.homeExpectedGoals} – {bundle.prediction.awayExpectedGoals}
                  </span>
                )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
              {bundle.rankedBest.map((item) => {
                const tier = getSignalTier(item.probability);
                return (
                  <div
                    key={item.market}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#DECBB5] bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-xs font-bold text-[#181A1F]">
                        {item.market}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${tierBadgeClass(
                          tier
                        )}`}
                      >
                        {tier}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#F3E5D3]">
                        <div
                          className={`h-full rounded-full ${barColorClass(item.probability)}`}
                          style={{ width: `${Math.min(100, Math.max(0, item.probability ?? 0))}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-sm font-extrabold text-[#181A1F]">
                        {item.probability}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* All Betting Markets (Sorted descending by line count, uniform row alignment & matched heights) */}
          {(() => {
            const populatedGroups = GROUP_DISPLAY_ORDER.map(({ group, title }) => ({
              group,
              title,
              items: bundle.markets.filter((m) => m.group === group),
            }))
              .filter((g) => {
                if (g.items.length === 0) return false;
                if (g.group === 'Half-Time' && !bundle.prediction.htAvailable) return false;
                if (g.group === 'Corners' && !bundle.prediction.cornersAvailable) return false;
                if (g.group === 'Cards' && !bundle.prediction.cardsAvailable) return false;
                return true;
              })
              .sort((a, b) => b.items.length - a.items.length);

            const row1Groups = populatedGroups.slice(0, 3);
            const row2Groups = populatedGroups.slice(3, 6);
            const trailingGroups = populatedGroups.slice(6);

            const renderGroupCard = ({
              group,
              title,
              items,
            }: {
              group: MarketAnalysisItem['group'];
              title: string;
              items: MarketAnalysisItem[];
            }) => (
              <section
                key={group}
                className="flex h-full flex-col rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5">
                  <h3 className="text-sm font-bold text-[#EAB308]">{title}</h3>
                  {group === 'Corners' &&
                    bundle.prediction.cornersAvailable &&
                    bundle.prediction.expectedTotalCorners !== null && (
                      <span className="font-mono-num text-xs font-bold text-[#5E564D]">
                        Total: {bundle.prediction.expectedTotalCorners}
                      </span>
                    )}
                  {group === 'Cards' &&
                    bundle.prediction.cardsAvailable &&
                    bundle.prediction.expectedTotalCards !== null && (
                      <span className="font-mono-num text-xs font-bold text-[#5E564D]">
                        Total: {bundle.prediction.expectedTotalCards}
                      </span>
                    )}
                </div>

                <div className="flex flex-1 flex-col p-3">
                  <div className="flex flex-1 flex-col justify-between divide-y divide-[#EFE3D3] rounded-xl border border-[#DECBB5] bg-white">
                    {items.map((item) => renderMarketRow(item))}
                  </div>
                </div>
              </section>
            );

            return (
              <div className="space-y-4">
                {row1Groups.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {row1Groups.map((g) => renderGroupCard(g))}
                  </div>
                )}

                {row2Groups.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {row2Groups.map((g) => renderGroupCard(g))}
                  </div>
                )}

                {trailingGroups.length === 2 ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {trailingGroups.map((g) => renderGroupCard(g))}
                  </div>
                ) : (
                  trailingGroups.map(({ group, title, items }) => (
                    <section
                      key={group}
                      className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]"
                    >
                      <div className="border-b border-[#E2D0BA] px-4 py-2.5">
                        <h3 className="text-sm font-bold text-[#EAB308]">{title}</h3>
                      </div>
                      <div className="p-3">
                        <div className="grid grid-cols-1 divide-y divide-[#EFE3D3] rounded-xl border border-[#DECBB5] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                          {items.map((item) => renderMarketRow(item))}
                        </div>
                      </div>
                    </section>
                  ))
                )}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
};
