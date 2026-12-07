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
  const candidates = allRecords
    .filter(
      (r) =>
        ((r.team === homeTeam && r.opponent === awayTeam) ||
          (r.team === awayTeam && r.opponent === homeTeam)) &&
        (Boolean(r.formation?.trim()) || Boolean(r.opponentFormation?.trim()) || hasAnyXI(r.confirmedStartingXI))
    )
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
    (matchDate
      ? teamRecords.find(
          (r) => r.matchDate === matchDate && (r.opponent === opponent || r.opponent === '')
        )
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
  const last5Matches = last5Record
    ? last5Record.last5Matches
    : hasAnyFormToken(overallSplit.recentForm)
      ? overallSplit.recentForm
      : weeklyForm && hasAnyFormToken(weeklyForm)
        ? weeklyForm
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

  const goalsScored = avgField(teamRecords, (r) => r.goalsScored) ?? standingGoalsScoredAvg;
  const goalsConceded = avgField(teamRecords, (r) => r.goalsConceded) ?? standingGoalsConcededAvg;
  const goalsScoredVenue = avgField(venueRecords, (r) => r.goalsScored) ?? standingGoalsScoredVenueAvg;
  const goalsConcededVenue = avgField(venueRecords, (r) => r.goalsConceded) ?? standingGoalsConcededVenueAvg;
  const pointsPerGame =
    exactMatchRecord && isNum(exactMatchRecord.pointsPerGame)
      ? exactMatchRecord.pointsPerGame
      : latestNonNull(prioritizedRecords, (r) => (isNum(r.pointsPerGame) ? r.pointsPerGame : null)) ??
        standingPpg;
  const leaguePosition =
    exactMatchRecord && isNum(exactMatchRecord.leaguePosition)
      ? exactMatchRecord.leaguePosition
      : latestNonNull(prioritizedRecords, (r) => (isNum(r.leaguePosition) ? r.leaguePosition : null)) ??
        standingRank;

  const derivedOppStrength: OpponentStrength | null =
    opponentStandingRank !== null
      ? opponentStandingRank <= 6
        ? 'Strong'
        : opponentStandingRank <= 14
          ? 'Average'
          : 'Weak'
      : null;

  const opponentStrength =
    latestNonNull<OpponentStrength>(prioritizedRecords, (r) =>
      r.opponentStrength ? r.opponentStrength : null
    ) ?? derivedOppStrength;

  // Attacking
  const xg = avgField(teamRecords, (r) => r.xg);
  const npXg = avgField(teamRecords, (r) => r.npXg);
  const xgVenue = avgField(venueRecords, (r) => r.xg);
  const xgot = avgField(teamRecords, (r) => r.xgot);
  const shots = avgField(teamRecords, (r) => r.shots);
  const shotsOnTarget = avgField(teamRecords, (r) => r.shotsOnTarget);
  const bigChancesCreated = avgField(teamRecords, (r) => r.bigChancesCreated);
  const bigChancesMissed = avgField(teamRecords, (r) => r.bigChancesMissed);
  const cornersFor = avgField(teamRecords, (r) => r.cornersFor);
  const firstHalfGoals = avgField(teamRecords, (r) => r.firstHalfGoals);
  const secondHalfGoals = avgField(teamRecords, (r) => r.secondHalfGoals);

  // Defensive
  const xga = avgField(teamRecords, (r) => r.xga);
  const xgd = isNum(xg) && isNum(xga) ? Number((xg - xga).toFixed(2)) : null;
  const xgaVenue = avgField(venueRecords, (r) => r.xga);
  const xgotAgainst = avgField(teamRecords, (r) => r.xgotAgainst);
  const shotsAgainst = avgField(teamRecords, (r) => r.shotsAgainst);
  const shotsOnTargetAgainst = avgField(teamRecords, (r) => r.shotsOnTargetAgainst);
  const weeklyCleanSheets =
    teamWeeklyMatches.length > 0
      ? teamWeeklyMatches.filter((wm) => (wm.team === team ? wm.opponentGoals === 0 : wm.teamGoals === 0)).length
      : null;
  const weeklyFailedToScore =
    teamWeeklyMatches.length > 0
      ? teamWeeklyMatches.filter((wm) => (wm.team === team ? wm.teamGoals === 0 : wm.opponentGoals === 0)).length
      : null;
  const cleanSheets = avgField(teamRecords, (r) => r.cleanSheets) ?? weeklyCleanSheets;
  const failedToScore = avgField(teamRecords, (r) => r.failedToScore) ?? weeklyFailedToScore;
  const cornersAgainst = avgField(teamRecords, (r) => r.cornersAgainst);
  const firstHalfConceded = avgField(teamRecords, (r) => r.firstHalfConceded);
  const secondHalfConceded = avgField(teamRecords, (r) => r.secondHalfConceded);
  const gkSavePct = avgField(teamRecords, (r) => r.gkSavePct);
  const gkPsxgGa = avgField(teamRecords, (r) => r.gkPsxgGa);
  const defensiveErrors = avgField(teamRecords, (r) => r.defensiveErrors);

  // Discipline & Betting Rates
  const xpts = avgField(teamRecords, (r) => r.xpts);
  const cardsPerMatch = avgField(teamRecords, (r) => r.cardsPerMatch);
  const cardsAgainstPerMatch = avgField(teamRecords, (r) => r.cardsAgainstPerMatch);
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
  const bttsPct = avgField(teamRecords, (r) => r.bttsPct) ?? weeklyBttsPct;
  const over25Pct = avgField(teamRecords, (r) => r.over25Pct) ?? weeklyOver25Pct;

  // Tactical
  const ppda = avgField(teamRecords, (r) => r.ppda);
  const ppdaHigherIsBetter = allRecords.some((r) => isNum(r.ppda) && r.ppda > 25);
  const opponentPpda = avgField(teamRecords, (r) => r.opponentPpda);
  const possessionPct = avgField(teamRecords, (r) => r.possessionPct);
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
  const setPieceGoals = avgField(teamRecords, (r) => r.setPieceGoals);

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

  const headToHeadSource = prioritizedRecords.find((r) => r.headToHead && r.headToHead.length > 0);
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

  const restDays = exactMatchRecord && isNum(exactMatchRecord.restDays)
    ? exactMatchRecord.restDays
    : latestNonNull(prioritizedRecords, (r) => (isNum(r.restDays) ? r.restDays : null));

  const congestionSource = exactMatchRecord?.fixtureCongestion?.length
    ? exactMatchRecord
    : prioritizedRecords.find((r) => r.fixtureCongestion && r.fixtureCongestion.length > 0);
  const fixtureCongestion: FixtureCongestionEntry[] = congestionSource ? congestionSource.fixtureCongestion : [];

  const referee = latestNonNull(prioritizedRecords, (r) => (r.referee.trim() ? r.referee.trim() : null));
  const weather = latestNonNull(prioritizedRecords, (r) => (r.weather.trim() ? r.weather.trim() : null));
  const motivation = latestNonNull<MotivationLevel>(prioritizedRecords, (r) =>
    r.motivation ? r.motivation : null
  );
  const oddsSource = exactMatchRecord && hasAnyOdds(exactMatchRecord.marketOdds)
    ? exactMatchRecord
    : prioritizedRecords.find((r) => hasAnyOdds(r.marketOdds));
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

  const sampleSize = Math.max(teamRecords.length, standingOverallPlayed ?? 0, teamWeeklyMatches.length);
  const homeSampleSize = Math.max(
    teamRecords.filter((r) => r.homeAway === 'Home').length,
    standingEntry?.home?.played ?? 0,
    venue === 'Home' ? teamWeeklyVenueMatches.length : 0
  );
  const awaySampleSize = Math.max(
    teamRecords.filter((r) => r.homeAway === 'Away').length,
    standingEntry?.away?.played ?? 0,
    venue === 'Away' ? teamWeeklyVenueMatches.length : 0
  );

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
