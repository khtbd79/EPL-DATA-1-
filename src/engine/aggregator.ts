import type { EplTeam } from '../constants/teams';
import type {
  AggregatedTeamProfile,
  ConfirmedStartingXI,
  FixtureCongestionEntry,
  FormToken,
  HeadToHeadEntry,
  HomeAway,
  MarketOdds,
  MatchRecord,
  MotivationLevel,
  OpponentStrength,
  PlayerAbsence,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import {
  deriveRecentFormFromWeekly,
  rankTeamsFromStandings,
  readSplitFromEntry,
} from './standings';

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function avgField(records: MatchRecord[], getter: (r: MatchRecord) => number | null | undefined): number | null {
  const vals = records.map(getter).filter(isNum);
  if (vals.length === 0) return null;
  const sum = vals.reduce((acc, v) => acc + v, 0);
  return Number((sum / vals.length).toFixed(2));
}

function latestNonNull<T>(records: MatchRecord[], getter: (r: MatchRecord) => T | null | undefined): T | null {
  for (const r of records) {
    const val = getter(r);
    if (val !== null && val !== undefined && val !== '') {
      return val;
    }
  }
  return null;
}

function hasAnyFormToken(arr: [FormToken, FormToken, FormToken, FormToken, FormToken] | undefined): boolean {
  if (!arr) return false;
  return arr.some((t) => t === 'W' || t === 'D' || t === 'L');
}

function hasAnyOdds(odds: MarketOdds | undefined): boolean {
  if (!odds) return false;
  return Object.values(odds).some((v) => isNum(v));
}

function hasAnyXI(xi: ConfirmedStartingXI | undefined): boolean {
  if (!xi) return false;
  return xi.homePlayers.some((p) => p.trim() !== '') || xi.awayPlayers.some((p) => p.trim() !== '');
}

export interface FixtureFormationStatus {
  homeFormation: string;
  awayFormation: string;
  isConfigured: boolean;
  sourceRecord: MatchRecord | null;
}

export function resolveFixtureFormations(
  homeTeam: EplTeam,
  awayTeam: EplTeam,
  matchDate: string,
  allRecords: MatchRecord[]
): FixtureFormationStatus {
  const targetMs = matchDate ? Date.parse(matchDate) : NaN;
  const candidates = allRecords
    .filter((r) => {
      const samePair =
        (r.team === homeTeam && r.opponent === awayTeam) ||
        (r.team === awayTeam && r.opponent === homeTeam);
      if (!samePair) return false;
      const hasConfig =
        Boolean(r.formation?.trim()) ||
        Boolean(r.opponentFormation?.trim()) ||
        hasAnyXI(r.confirmedStartingXI);
      if (!hasConfig) return false;

      if (Number.isFinite(targetMs) && r.matchDate) {
        const recMs = Date.parse(r.matchDate);
        if (Number.isFinite(recMs) && Math.abs(targetMs - recMs) > 21 * 86400000) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const aDateMatch = matchDate && a.matchDate === matchDate ? 1 : 0;
      const bDateMatch = matchDate && b.matchDate === matchDate ? 1 : 0;
      if (bDateMatch !== aDateMatch) return bDateMatch - aDateMatch;
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });

  const best = candidates[0] ?? null;
  if (!best) {
    return { homeFormation: '', awayFormation: '', isConfigured: false, sourceRecord: null };
  }

  const isDirect = best.team === homeTeam;
  const homeFormation = (isDirect ? best.formation : best.opponentFormation ?? '').trim();
  const awayFormation = (isDirect ? best.opponentFormation ?? '' : best.formation).trim();

  return {
    homeFormation,
    awayFormation,
    isConfigured: Boolean(homeFormation && awayFormation),
    sourceRecord: best,
  };
}

export function buildTeamProfile(
  team: EplTeam,
  venue: HomeAway,
  matchDate: string,
  opponent: EplTeam,
  allRecords: MatchRecord[],
  standings: TeamPointsEntry[] = [],
  weeklyMatches: WeeklyMatchEntry[] = []
): AggregatedTeamProfile {
  const teamRecords = allRecords
    .filter((r) => r.team === team)
    .sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || '') || b.updatedAt.localeCompare(a.updatedAt));

  const venueRecords = teamRecords.filter((r) => r.homeAway === venue);

  const standingEntry = standings.find((s) => s.team === team);
  const overallSplit = readSplitFromEntry(standingEntry, 'overall');
  const venueSplit = readSplitFromEntry(standingEntry, venue === 'Home' ? 'home' : 'away');
  const rankedOverall = standings.length > 0 ? rankTeamsFromStandings(standings, 'overall') : [];
  const standingRank = rankedOverall.find((r) => r.team === team)?.rank ?? null;
  const opponentStandingRank = rankedOverall.find((r) => r.team === opponent)?.rank ?? null;

  const teamWeeklyMatches = weeklyMatches.filter((w) => w.team === team || w.opponent === team);
  const teamWeeklyVenueMatches = teamWeeklyMatches.filter((w) => {
    const homeTeam = w.homeAway === 'Home' ? w.team : w.opponent;
    return (venue === 'Home' && homeTeam === team) || (venue === 'Away' && homeTeam !== team);
  });

  const exactMatchRecord =
    (matchDate && opponent && opponent !== team
      ? teamRecords.find((r) => r.matchDate === matchDate && r.opponent === opponent)
      : undefined) ??
    (matchDate
      ? teamRecords.find((r) => r.matchDate === matchDate && r.opponent === '')
      : undefined) ??
    (opponent && opponent !== team
      ? teamRecords.find((r) => r.opponent === opponent)
      : undefined) ??
    (matchDate ? teamRecords.find((r) => r.matchDate === matchDate) : undefined) ??
    null;

  const latestRecord = teamRecords[0] ?? null;

  // Ordered priority: exact match first, then remaining records newest-first
  const prioritizedRecords = exactMatchRecord
    ? [exactMatchRecord, ...teamRecords.filter((r) => r.id !== exactMatchRecord.id)]
    : teamRecords;

  const last5Record = prioritizedRecords.find((r) => hasAnyFormToken(r.last5Matches));
  const weeklyForm = teamWeeklyMatches.length > 0 ? deriveRecentFormFromWeekly(team, weeklyMatches) : null;
  const last5Matches = hasAnyFormToken(overallSplit.recentForm)
    ? overallSplit.recentForm
    : weeklyForm && hasAnyFormToken(weeklyForm)
      ? weeklyForm
      : last5Record
        ? last5Record.last5Matches
        : null;

  const homeAwayPerformance = latestNonNull(prioritizedRecords, (r) => r.homeAwayPerformance || null);

  const standingOverallPlayed = overallSplit.played ?? null;
  const standingGoalsScoredAvg =
    isNum(standingOverallPlayed) && standingOverallPlayed > 0 && isNum(overallSplit.goalsFor)
      ? Number((overallSplit.goalsFor / standingOverallPlayed).toFixed(2))
      : null;
  const standingGoalsConcededAvg =
    isNum(standingOverallPlayed) && standingOverallPlayed > 0 && isNum(overallSplit.goalsAgainst)
      ? Number((overallSplit.goalsAgainst / standingOverallPlayed).toFixed(2))
      : null;
  const standingPpg =
    isNum(standingOverallPlayed) && standingOverallPlayed > 0 && isNum(overallSplit.points)
      ? Number((overallSplit.points / standingOverallPlayed).toFixed(2))
      : null;

  const standingVenuePlayed = venueSplit.played ?? null;
  const standingGoalsScoredVenueAvg =
    isNum(standingVenuePlayed) && standingVenuePlayed > 0 && isNum(venueSplit.goalsFor)
      ? Number((venueSplit.goalsFor / standingVenuePlayed).toFixed(2))
      : null;
  const standingGoalsConcededVenueAvg =
    isNum(standingVenuePlayed) && standingVenuePlayed > 0 && isNum(venueSplit.goalsAgainst)
      ? Number((venueSplit.goalsAgainst / standingVenuePlayed).toFixed(2))
      : null;

  const weeklyGoalsScoredAvg =
    teamWeeklyMatches.length > 0
      ? Number(
          (
            teamWeeklyMatches.reduce(
              (sum, wm) => sum + (wm.team === team ? wm.teamGoals : wm.opponentGoals),
              0
            ) / teamWeeklyMatches.length
          ).toFixed(2)
        )
      : null;
  const weeklyGoalsConcededAvg =
    teamWeeklyMatches.length > 0
      ? Number(
          (
            teamWeeklyMatches.reduce(
              (sum, wm) => sum + (wm.team === team ? wm.opponentGoals : wm.teamGoals),
              0
            ) / teamWeeklyMatches.length
          ).toFixed(2)
        )
      : null;
  const weeklyGoalsScoredVenueAvg =
    teamWeeklyVenueMatches.length > 0
      ? Number(
          (
            teamWeeklyVenueMatches.reduce(
              (sum, wm) => sum + (wm.team === team ? wm.teamGoals : wm.opponentGoals),
              0
            ) / teamWeeklyVenueMatches.length
          ).toFixed(2)
        )
      : null;
  const weeklyGoalsConcededVenueAvg =
    teamWeeklyVenueMatches.length > 0
      ? Number(
          (
            teamWeeklyVenueMatches.reduce(
              (sum, wm) => sum + (wm.team === team ? wm.opponentGoals : wm.teamGoals),
              0
            ) / teamWeeklyVenueMatches.length
          ).toFixed(2)
        )
      : null;

  const specificVenueRecords = venueRecords.filter((r) => r.opponent.trim() !== '');
  const specificPlayedVenueRecords = specificVenueRecords.filter((r) => r.matchResult !== 'Upcoming');
  const nonUpcomingStatRecords = teamRecords.filter(
    (r) => r.opponent.trim() === '' || r.matchResult !== 'Upcoming'
  );
  const statRecords = nonUpcomingStatRecords.length > 0 ? nonUpcomingStatRecords : teamRecords;
  const avgStat = (getter: (r: MatchRecord) => number | null | undefined) =>
    avgField(statRecords, getter) ?? avgField(teamRecords, getter);

  const goalsScored =
    standingGoalsScoredAvg ??
    weeklyGoalsScoredAvg ??
    avgStat((r) => r.goalsScored);
  const goalsConceded =
    standingGoalsConcededAvg ??
    weeklyGoalsConcededAvg ??
    avgStat((r) => r.goalsConceded);
  const goalsScoredVenue =
    standingGoalsScoredVenueAvg ??
    weeklyGoalsScoredVenueAvg ??
    avgField(specificPlayedVenueRecords, (r) => r.goalsScored) ??
    avgField(specificVenueRecords, (r) => r.goalsScored) ??
    avgField(venueRecords, (r) => r.goalsScored);
  const goalsConcededVenue =
    standingGoalsConcededVenueAvg ??
    weeklyGoalsConcededVenueAvg ??
    avgField(specificPlayedVenueRecords, (r) => r.goalsConceded) ??
    avgField(specificVenueRecords, (r) => r.goalsConceded) ??
    avgField(venueRecords, (r) => r.goalsConceded);
  const pointsPerGame =
    standingPpg ??
    (exactMatchRecord && isNum(exactMatchRecord.pointsPerGame)
      ? exactMatchRecord.pointsPerGame
      : latestNonNull(prioritizedRecords, (r) => (isNum(r.pointsPerGame) ? r.pointsPerGame : null)));
  const leaguePosition =
    standingRank ??
    (exactMatchRecord && isNum(exactMatchRecord.leaguePosition)
      ? exactMatchRecord.leaguePosition
      : latestNonNull(prioritizedRecords, (r) => (isNum(r.leaguePosition) ? r.leaguePosition : null)));

  const derivedOppStrength: OpponentStrength | null =
    opponentStandingRank !== null
      ? opponentStandingRank <= 6
        ? 'Strong'
        : opponentStandingRank <= 14
          ? 'Average'
          : 'Weak'
      : null;

  const opponentStrength =
    derivedOppStrength ??
    latestNonNull<OpponentStrength>(prioritizedRecords, (r) =>
      r.opponentStrength ? r.opponentStrength : null
    );

  // Attacking
  const xg = avgStat((r) => r.xg);
  const homeXG = avgStat((r) => r.homeXG);
  const awayXG = avgStat((r) => r.awayXG);
  const npXg = avgStat((r) => r.npXg);
  const xgVenue = avgField(specificPlayedVenueRecords, (r) => r.xg);
  const xgot = avgStat((r) => r.xgot);
  const shots = avgStat((r) => r.shots);
  const shotsOnTarget = avgStat((r) => r.shotsOnTarget);
  const bigChancesCreated = avgStat((r) => r.bigChancesCreated);
  const bigChancesMissed = avgStat((r) => r.bigChancesMissed);
  const cornersFor = avgStat((r) => r.cornersFor);
  const firstHalfGoals = avgStat((r) => r.firstHalfGoals);
  const secondHalfGoals = avgStat((r) => r.secondHalfGoals);

  // Defensive
  const xga = avgStat((r) => r.xga);
  const homeXGA = avgStat((r) => r.homeXGA);
  const awayXGA = avgStat((r) => r.awayXGA);
  const xgd = isNum(xg) && isNum(xga) ? Number((xg - xga).toFixed(2)) : null;
  const xgaVenue = avgField(specificPlayedVenueRecords, (r) => r.xga);
  const xgotAgainst = avgStat((r) => r.xgotAgainst);
  const shotsAgainst = avgStat((r) => r.shotsAgainst);
  const shotsOnTargetAgainst = avgStat((r) => r.shotsOnTargetAgainst);
  const hasCompleteWeeklyHistory =
    teamWeeklyMatches.length > 0 && teamWeeklyMatches.length >= (standingOverallPlayed ?? 1);
  const weeklyCleanSheets =
    teamWeeklyMatches.length > 0
      ? teamWeeklyMatches.filter((wm) => (wm.team === team ? wm.opponentGoals === 0 : wm.teamGoals === 0)).length
      : null;
  const weeklyFailedToScore =
    teamWeeklyMatches.length > 0
      ? teamWeeklyMatches.filter((wm) => (wm.team === team ? wm.teamGoals === 0 : wm.opponentGoals === 0)).length
      : null;
  const cleanSheets = hasCompleteWeeklyHistory
    ? weeklyCleanSheets
    : avgStat((r) => r.cleanSheets) ?? weeklyCleanSheets;
  const failedToScore = hasCompleteWeeklyHistory
    ? weeklyFailedToScore
    : avgStat((r) => r.failedToScore) ?? weeklyFailedToScore;
  const cornersAgainst = avgStat((r) => r.cornersAgainst);
  const firstHalfConceded = avgStat((r) => r.firstHalfConceded);
  const secondHalfConceded = avgStat((r) => r.secondHalfConceded);
  const gkSavePct = avgStat((r) => r.gkSavePct);
  const gkPsxgGa = avgStat((r) => r.gkPsxgGa);
  const defensiveErrors = avgStat((r) => r.defensiveErrors);

  // Discipline & Betting Rates
  const xpts = avgStat((r) => r.xpts);
  const cardsPerMatch = avgStat((r) => r.cardsPerMatch);
  const cardsAgainstPerMatch = avgStat((r) => r.cardsAgainstPerMatch);
  const weeklyBttsPct =
    teamWeeklyMatches.length > 0
      ? Number(
          (
            (teamWeeklyMatches.filter((wm) => wm.teamGoals > 0 && wm.opponentGoals > 0).length /
              teamWeeklyMatches.length) *
            100
          ).toFixed(1)
        )
      : null;
  const weeklyOver25Pct =
    teamWeeklyMatches.length > 0
      ? Number(
          (
            (teamWeeklyMatches.filter((wm) => wm.teamGoals + wm.opponentGoals >= 3).length /
              teamWeeklyMatches.length) *
            100
          ).toFixed(1)
        )
      : null;
  const bttsPct = hasCompleteWeeklyHistory
    ? weeklyBttsPct
    : avgStat((r) => r.bttsPct) ?? weeklyBttsPct;
  const over25Pct = hasCompleteWeeklyHistory
    ? weeklyOver25Pct
    : avgStat((r) => r.over25Pct) ?? weeklyOver25Pct;

  // Tactical
  const ppda = avgStat((r) => r.ppda);
  const ppdaHigherIsBetter = allRecords.some((r) => isNum(r.ppda) && r.ppda > 25);
  const opponentPpda = avgStat((r) => r.opponentPpda);
  const possessionPct = avgStat((r) => r.possessionPct);
  const matchupFormationInfo =
    opponent && opponent !== team
      ? resolveFixtureFormations(
          venue === 'Home' ? team : opponent,
          venue === 'Home' ? opponent : team,
          matchDate,
          allRecords
        )
      : null;
  const matchupFormation = matchupFormationInfo
    ? venue === 'Home'
      ? matchupFormationInfo.homeFormation
      : matchupFormationInfo.awayFormation
    : '';
  const formation =
    (matchupFormation ? matchupFormation : null) ??
    latestNonNull(prioritizedRecords, (r) => (r.formation.trim() ? r.formation.trim() : null));
  const setPieceGoals = avgStat((r) => r.setPieceGoals);

  // Match Information (prioritize exact match record or fixture formation record if present, else latest available relevant info)
  const matchupRecord = matchupFormationInfo?.sourceRecord ?? null;
  const matchupCoachName = matchupRecord
    ? matchupRecord.team === team
      ? matchupRecord.coachName?.trim() || null
      : matchupRecord.opponent === team
        ? matchupRecord.opponentCoachName?.trim() || null
        : null
    : null;
  const coachName =
    (exactMatchRecord?.coachName?.trim() ? exactMatchRecord.coachName.trim() : null) ??
    matchupCoachName ??
    latestNonNull(prioritizedRecords, (r) => (r.coachName?.trim() ? r.coachName.trim() : null));

  const headToHeadSource =
    (exactMatchRecord?.headToHead?.length ? exactMatchRecord : null) ??
    (matchupRecord?.headToHead?.length ? matchupRecord : null) ??
    prioritizedRecords.find((r) => r.headToHead && r.headToHead.length > 0);
  const weeklyH2H: HeadToHeadEntry[] = weeklyMatches
    .filter(
      (wm) =>
        (wm.team === team && wm.opponent === opponent) ||
        (wm.team === opponent && wm.opponent === team)
    )
    .sort((a, b) => b.week - a.week || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)
    .map((wm) => {
      const homeTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
      const awayTeam = wm.homeAway === 'Home' ? wm.opponent : wm.team;
      const hg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
      const ag = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;
      return {
        id: wm.id,
        matchDate: `Week ${wm.week}`,
        homeTeam,
        awayTeam,
        score: `${hg}-${ag}`,
        matchResult: hg > ag ? 'Home Win' : hg < ag ? 'Away Win' : 'Draw',
      };
    });
  const headToHead: HeadToHeadEntry[] = headToHeadSource ? headToHeadSource.headToHead : weeklyH2H;

  const filterForTeam = <T extends { team?: EplTeam | '' }>(items: T[], sourceOwner: EplTeam | ''): T[] =>
    items.filter((item) => (item.team ? item.team === team : sourceOwner === team));

  const injuriesSource = exactMatchRecord?.injuriesSuspensions?.length
    ? exactMatchRecord
    : matchupRecord?.injuriesSuspensions?.length
      ? matchupRecord
      : prioritizedRecords.find((r) => r.injuriesSuspensions && r.injuriesSuspensions.length > 0);
  const injuriesSuspensions: PlayerAbsence[] = injuriesSource
    ? filterForTeam(injuriesSource.injuriesSuspensions, injuriesSource.team)
    : [];

  const suspendedSource = exactMatchRecord?.suspendedPlayers?.length
    ? exactMatchRecord
    : matchupRecord?.suspendedPlayers?.length
      ? matchupRecord
      : prioritizedRecords.find((r) => r.suspendedPlayers && r.suspendedPlayers.length > 0);
  const suspendedPlayers = suspendedSource
    ? filterForTeam(suspendedSource.suspendedPlayers ?? [], suspendedSource.team)
    : [];

  const subsSource = exactMatchRecord?.substitutions?.length
    ? exactMatchRecord
    : matchupRecord?.substitutions?.length
      ? matchupRecord
      : prioritizedRecords.find((r) => r.substitutions && r.substitutions.length > 0);
  const substitutions = subsSource
    ? filterForTeam(subsSource.substitutions ?? [], subsSource.team)
    : [];

  const xiSource =
    exactMatchRecord && hasAnyXI(exactMatchRecord.confirmedStartingXI)
      ? exactMatchRecord
      : matchupRecord && hasAnyXI(matchupRecord.confirmedStartingXI)
        ? matchupRecord
        : prioritizedRecords.find((r) => hasAnyXI(r.confirmedStartingXI));
  const fixtureHomeTeam = venue === 'Home' ? team : opponent;
  const confirmedStartingXI = xiSource
    ? xiSource.team === fixtureHomeTeam || xiSource.opponent === ''
      ? xiSource.confirmedStartingXI
      : {
          homePlayers: xiSource.confirmedStartingXI.awayPlayers,
          awayPlayers: xiSource.confirmedStartingXI.homePlayers,
        }
    : null;

  const restOrderedRecords = [...prioritizedRecords].sort((a, b) => {
    const aSheet = a.opponent.trim() === '' ? 1 : 0;
    const bSheet = b.opponent.trim() === '' ? 1 : 0;
    const updCmp = (b.updatedAt || '').localeCompare(a.updatedAt || '');
    if (updCmp !== 0) return updCmp;
    return bSheet - aSheet;
  });
  const restDays = exactMatchRecord && isNum(exactMatchRecord.restDays)
    ? exactMatchRecord.restDays
    : latestNonNull(restOrderedRecords, (r) => (isNum(r.restDays) ? r.restDays : null));

  const congestionSource = exactMatchRecord?.fixtureCongestion?.length
    ? exactMatchRecord
    : prioritizedRecords.find((r) => r.fixtureCongestion && r.fixtureCongestion.length > 0);
  const fixtureCongestion: FixtureCongestionEntry[] = congestionSource ? congestionSource.fixtureCongestion : [];

  const referee =
    (exactMatchRecord?.referee?.trim() ? exactMatchRecord.referee.trim() : null) ??
    (matchupRecord?.referee?.trim() ? matchupRecord.referee.trim() : null) ??
    latestNonNull(prioritizedRecords, (r) => (r.referee.trim() ? r.referee.trim() : null));
  const weather =
    (exactMatchRecord?.weather?.trim() ? exactMatchRecord.weather.trim() : null) ??
    (matchupRecord?.weather?.trim() ? matchupRecord.weather.trim() : null) ??
    latestNonNull(prioritizedRecords, (r) => (r.weather.trim() ? r.weather.trim() : null));
  const motivation = latestNonNull<MotivationLevel>(prioritizedRecords, (r) =>
    r.motivation ? r.motivation : null
  );
  const oddsSource =
    (exactMatchRecord && hasAnyOdds(exactMatchRecord.marketOdds) ? exactMatchRecord : null) ??
    (matchupRecord && hasAnyOdds(matchupRecord.marketOdds) ? matchupRecord : null) ??
    prioritizedRecords.find((r) => hasAnyOdds(r.marketOdds));
  const marketOdds = oddsSource ? oddsSource.marketOdds : null;

  const trackedValues: unknown[] = [
    last5Matches,
    goalsScored,
    goalsConceded,
    pointsPerGame,
    leaguePosition,
    xg,
    xga,
    npXg,
    shots,
    shotsOnTarget,
    shotsOnTargetAgainst,
    xpts,
    bigChancesCreated,
    bigChancesMissed,
    gkSavePct,
    ppda,
    possessionPct,
    setPieceGoals,
    cornersFor,
    cornersAgainst,
    over25Pct,
    bttsPct,
    cleanSheets,
    failedToScore,
    restDays,
    injuriesSuspensions.length > 0 || suspendedPlayers.length > 0 ? true : null,
    confirmedStartingXI,
  ];

  const populatedFieldsCount = trackedValues.filter((v) => v !== null && v !== undefined).length;
  const totalTrackedFields = trackedValues.length;
  const completenessPct = Math.round((populatedFieldsCount / totalTrackedFields) * 100);

  const seasonPlayed = Math.max(standingOverallPlayed ?? 0, teamWeeklyMatches.length);
  const sampleSize = seasonPlayed > 0 ? seasonPlayed : statRecords.length;
  const homePlayed = Math.max(
    standingEntry?.home?.played ?? 0,
    venue === 'Home' ? teamWeeklyVenueMatches.length : 0
  );
  const awayPlayed = Math.max(
    standingEntry?.away?.played ?? 0,
    venue === 'Away' ? teamWeeklyVenueMatches.length : 0
  );
  const specificHomeCount = teamRecords.filter(
    (r) => r.homeAway === 'Home' && r.opponent.trim() !== '' && r.matchResult !== 'Upcoming'
  ).length;
  const specificAwayCount = teamRecords.filter(
    (r) => r.homeAway === 'Away' && r.opponent.trim() !== '' && r.matchResult !== 'Upcoming'
  ).length;
  const homeSampleSize =
    homePlayed > 0
      ? homePlayed
      : specificHomeCount || teamRecords.filter((r) => r.homeAway === 'Home').length;
  const awaySampleSize =
    awayPlayed > 0
      ? awayPlayed
      : specificAwayCount || teamRecords.filter((r) => r.homeAway === 'Away').length;

  return {
    team,
    sampleSize,
    homeSampleSize,
    awaySampleSize,
    exactMatchRecord,
    latestRecord,
    last5Matches,
    homeAwayPerformance,
    goalsScored,
    goalsConceded,
    goalsScoredVenue,
    goalsConcededVenue,
    pointsPerGame,
    leaguePosition,
    opponentStrength,
    xg,
    homeXG,
    awayXG,
    npXg,
    xgVenue,
    xgot,
    shots,
    shotsOnTarget,
    bigChancesCreated,
    bigChancesMissed,
    cornersFor,
    firstHalfGoals,
    secondHalfGoals,
    xga,
    homeXGA,
    awayXGA,
    xgd,
    xgaVenue,
    xgotAgainst,
    shotsAgainst,
    shotsOnTargetAgainst,
    cleanSheets,
    failedToScore,
    cornersAgainst,
    firstHalfConceded,
    secondHalfConceded,
    gkSavePct,
    gkPsxgGa,
    defensiveErrors,
    xpts,
    cardsPerMatch,
    cardsAgainstPerMatch,
    bttsPct,
    over25Pct,
    ppda,
    ppdaHigherIsBetter,
    opponentPpda,
    possessionPct,
    formation,
    setPieceGoals,
    coachName,
    headToHead,
    injuriesSuspensions,
    suspendedPlayers,
    substitutions,
    confirmedStartingXI,
    restDays,
    fixtureCongestion,
    referee,
    weather,
    motivation,
    marketOdds,
    completenessPct,
    populatedFieldsCount,
    totalTrackedFields,
  };
}
