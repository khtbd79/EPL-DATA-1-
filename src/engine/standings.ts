import { EPL_TEAMS, type EplTeam } from '../constants/teams';
import type {
  FormToken,
  HomeAway,
  MatchRecord,
  OpponentStrength,
  StandingSplit,
  StandingSplitKey,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';

export interface RankedTeamRow extends StandingSplit {
  team: EplTeam;
  originalIdx: number;
  recordsCount: number;
  rank: number | null;
}

export function createEmptySplit(): StandingSplit {
  return {
    played: null,
    won: null,
    drawn: null,
    lost: null,
    goalsFor: null,
    goalsAgainst: null,
    goalDifference: null,
    points: null,
    recentForm: ['', '', '', '', ''],
  };
}

export function readSplitFromEntry(
  entry: TeamPointsEntry | undefined,
  splitKey: StandingSplitKey
): StandingSplit {
  if (!entry) return createEmptySplit();
  if (splitKey === 'overall') {
    const rf = entry.recentForm;
    return {
      played: entry.played ?? null,
      won: entry.won ?? null,
      drawn: entry.drawn ?? null,
      lost: entry.lost ?? null,
      goalsFor: entry.goalsFor ?? null,
      goalsAgainst: entry.goalsAgainst ?? null,
      goalDifference: entry.goalDifference ?? null,
      points: entry.points ?? null,
      recentForm:
        rf && rf.length === 5
          ? [rf[0] ?? '', rf[1] ?? '', rf[2] ?? '', rf[3] ?? '', rf[4] ?? '']
          : ['', '', '', '', ''],
    };
  }
  const sub = entry[splitKey];
  if (!sub) return createEmptySplit();
  const rf = sub.recentForm;
  return {
    played: sub.played ?? null,
    won: sub.won ?? null,
    drawn: sub.drawn ?? null,
    lost: sub.lost ?? null,
    goalsFor: sub.goalsFor ?? null,
    goalsAgainst: sub.goalsAgainst ?? null,
    goalDifference: sub.goalDifference ?? null,
    points: sub.points ?? null,
    recentForm:
      rf && rf.length === 5
        ? [rf[0] ?? '', rf[1] ?? '', rf[2] ?? '', rf[3] ?? '', rf[4] ?? '']
        : ['', '', '', '', ''],
  };
}

export function applySplitToEntry(
  existing: TeamPointsEntry | undefined,
  team: EplTeam,
  splitKey: StandingSplitKey,
  split: StandingSplit
): TeamPointsEntry {
  const now = new Date().toISOString();
  const base: TeamPointsEntry = existing
    ? { ...existing, team, updatedAt: now }
    : {
        team,
        points: null,
        played: null,
        goalDifference: null,
        updatedAt: now,
      };

  if (splitKey === 'overall') {
    return {
      ...base,
      played: split.played,
      won: split.won,
      drawn: split.drawn,
      lost: split.lost,
      goalsFor: split.goalsFor,
      goalsAgainst: split.goalsAgainst,
      goalDifference: split.goalDifference,
      points: split.points,
      recentForm: split.recentForm,
      updatedAt: now,
    };
  }

  return {
    ...base,
    [splitKey]: split,
    updatedAt: now,
  };
}

export function appendFormToken(
  current: [FormToken, FormToken, FormToken, FormToken, FormToken],
  token: Exclude<FormToken, ''>
): [FormToken, FormToken, FormToken, FormToken, FormToken] {
  const filled = current.filter((t): t is Exclude<FormToken, ''> => t !== '');
  const next = [...filled, token].slice(-5);
  return [
    next[0] ?? '',
    next[1] ?? '',
    next[2] ?? '',
    next[3] ?? '',
    next[4] ?? '',
  ];
}

export function applyScoreToSplit(prev: StandingSplit, gf: number, ga: number): StandingSplit {
  const isWin = gf > ga;
  const isDraw = gf === ga;
  const isLoss = gf < ga;
  const matchPts = isWin ? 3 : isDraw ? 1 : 0;

  const played = (prev.played ?? 0) + 1;
  const won = (prev.won ?? 0) + (isWin ? 1 : 0);
  const drawn = (prev.drawn ?? 0) + (isDraw ? 1 : 0);
  const lost = (prev.lost ?? 0) + (isLoss ? 1 : 0);
  const goalsFor = (prev.goalsFor ?? 0) + gf;
  const goalsAgainst = (prev.goalsAgainst ?? 0) + ga;
  const goalDifference =
    prev.goalsFor !== null || prev.goalsAgainst !== null
      ? goalsFor - goalsAgainst
      : (prev.goalDifference ?? 0) + (gf - ga);
  const points =
    prev.won !== null || prev.drawn !== null
      ? won * 3 + drawn
      : prev.points !== null
        ? prev.points + matchPts
        : matchPts;

  const token: Exclude<FormToken, ''> = isWin ? 'W' : isDraw ? 'D' : 'L';
  return {
    played,
    won,
    drawn,
    lost,
    goalsFor,
    goalsAgainst,
    goalDifference,
    points,
    recentForm: appendFormToken(prev.recentForm, token),
  };
}

export function deriveRecentFormFromWeekly(
  team: EplTeam,
  weeklyMatches: WeeklyMatchEntry[],
  venueFilter?: HomeAway
): [FormToken, FormToken, FormToken, FormToken, FormToken] {
  const relevant = weeklyMatches
    .filter((wm) => {
      if (wm.team !== team && wm.opponent !== team) return false;
      if (!venueFilter) return true;
      const homeTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
      const teamVenue: HomeAway = homeTeam === team ? 'Home' : 'Away';
      return teamVenue === venueFilter;
    })
    .sort((a, b) => a.week - b.week || a.createdAt.localeCompare(b.createdAt));

  const tokens: Array<Exclude<FormToken, ''>> = relevant.slice(-5).map((wm) => {
    const gf = wm.team === team ? wm.teamGoals : wm.opponentGoals;
    const ga = wm.team === team ? wm.opponentGoals : wm.teamGoals;
    return gf > ga ? 'W' : gf === ga ? 'D' : 'L';
  });

  return [
    tokens[0] ?? '',
    tokens[1] ?? '',
    tokens[2] ?? '',
    tokens[3] ?? '',
    tokens[4] ?? '',
  ];
}

export function revertScoreFromSplit(
  prev: StandingSplit,
  gf: number,
  ga: number,
  rebuiltForm?: [FormToken, FormToken, FormToken, FormToken, FormToken]
): StandingSplit {
  if (prev.played === null || prev.played <= 0) {
    return createEmptySplit();
  }

  const played = Math.max(0, prev.played - 1);
  if (played === 0) {
    return createEmptySplit();
  }

  const isWin = gf > ga;
  const isDraw = gf === ga;
  const isLoss = gf < ga;
  const matchPts = isWin ? 3 : isDraw ? 1 : 0;

  const won = prev.won !== null ? Math.max(0, prev.won - (isWin ? 1 : 0)) : null;
  const drawn = prev.drawn !== null ? Math.max(0, prev.drawn - (isDraw ? 1 : 0)) : null;
  const lost = prev.lost !== null ? Math.max(0, prev.lost - (isLoss ? 1 : 0)) : null;
  const goalsFor = prev.goalsFor !== null ? Math.max(0, prev.goalsFor - gf) : null;
  const goalsAgainst = prev.goalsAgainst !== null ? Math.max(0, prev.goalsAgainst - ga) : null;

  const goalDifference =
    goalsFor !== null && goalsAgainst !== null
      ? goalsFor - goalsAgainst
      : prev.goalDifference !== null
        ? prev.goalDifference - (gf - ga)
        : null;

  const points =
    won !== null && drawn !== null
      ? won * 3 + drawn
      : prev.points !== null
        ? Math.max(0, prev.points - matchPts)
        : null;

  let recentForm: [FormToken, FormToken, FormToken, FormToken, FormToken];
  if (rebuiltForm && rebuiltForm.some((t) => t !== '')) {
    recentForm = rebuiltForm;
  } else {
    const tokenToRemove: Exclude<FormToken, ''> = isWin ? 'W' : isDraw ? 'D' : 'L';
    const filled = prev.recentForm.filter((t): t is Exclude<FormToken, ''> => t !== '');
    const removeIdx = filled.lastIndexOf(tokenToRemove);
    if (removeIdx >= 0) {
      filled.splice(removeIdx, 1);
    }
    recentForm = [
      filled[0] ?? '',
      filled[1] ?? '',
      filled[2] ?? '',
      filled[3] ?? '',
      filled[4] ?? '',
    ];
  }

  return {
    played,
    won,
    drawn,
    lost,
    goalsFor,
    goalsAgainst,
    goalDifference,
    points,
    recentForm,
  };
}

export function rankTeamsFromStandings(
  standings: TeamPointsEntry[],
  splitKey: StandingSplitKey = 'overall',
  records: MatchRecord[] = [],
  weeklyMatches: WeeklyMatchEntry[] = []
): RankedTeamRow[] {
  const standingsMap = new Map<EplTeam, TeamPointsEntry>();
  for (const entry of standings) {
    standingsMap.set(entry.team, entry);
  }

  const rows = EPL_TEAMS.map((team, originalIdx) => {
    const entry = standingsMap.get(team);
    const splitData = readSplitFromEntry(entry, splitKey);
    const recordsCount =
      records.filter((r) => r.team === team).length +
      weeklyMatches.filter((wm) => wm.team === team || wm.opponent === team).length;
    return {
      team,
      originalIdx,
      ...splitData,
      recordsCount,
    };
  });

  const sorted = [...rows].sort((a, b) => {
    const aHasPts = a.points !== null;
    const bHasPts = b.points !== null;
    if (aHasPts && !bHasPts) return -1;
    if (!aHasPts && bHasPts) return 1;
    if (aHasPts && bHasPts) {
      if (b.points! !== a.points!) return b.points! - a.points!;
      const aGd = a.goalDifference ?? -9999;
      const bGd = b.goalDifference ?? -9999;
      if (bGd !== aGd) return bGd - aGd;
      const aGf = a.goalsFor ?? -9999;
      const bGf = b.goalsFor ?? -9999;
      if (bGf !== aGf) return bGf - aGf;
    }
    return a.originalIdx - b.originalIdx;
  });

  let rankCounter = 0;
  return sorted.map((row) => {
    if (row.points !== null) {
      rankCounter += 1;
      return { ...row, rank: rankCounter };
    }
    return { ...row, rank: null };
  });
}

export function deriveTeamPerformanceFromStandings(
  team: EplTeam,
  opponent: EplTeam | '',
  homeAway: HomeAway | '',
  standings: TeamPointsEntry[],
  weeklyMatches: WeeklyMatchEntry[] = []
): {
  last5Matches: [FormToken, FormToken, FormToken, FormToken, FormToken];
  homeAwayPerformance: HomeAway | '';
  goalsScored: number | null;
  goalsConceded: number | null;
  pointsPerGame: number | null;
  leaguePosition: number | null;
  opponentStrength: OpponentStrength | '';
} {
  const ranked = rankTeamsFromStandings(standings, 'overall');
  const teamRow = ranked.find((r) => r.team === team);
  const opponentRow = opponent ? ranked.find((r) => r.team === opponent) : undefined;

  let last5Matches: [FormToken, FormToken, FormToken, FormToken, FormToken] = teamRow?.recentForm ?? [
    '',
    '',
    '',
    '',
    '',
  ];
  if (!last5Matches.some((t) => t !== '') && weeklyMatches.length > 0) {
    last5Matches = deriveRecentFormFromWeekly(team, weeklyMatches);
  }

  const played = teamRow?.played ?? null;
  const goalsScored =
    played !== null && played > 0 && teamRow?.goalsFor !== null && teamRow?.goalsFor !== undefined
      ? Number((teamRow.goalsFor / played).toFixed(2))
      : null;
  const goalsConceded =
    played !== null && played > 0 && teamRow?.goalsAgainst !== null && teamRow?.goalsAgainst !== undefined
      ? Number((teamRow.goalsAgainst / played).toFixed(2))
      : null;
  const pointsPerGame =
    played !== null && played > 0 && teamRow?.points !== null && teamRow?.points !== undefined
      ? Number((teamRow.points / played).toFixed(2))
      : null;
  const leaguePosition = teamRow?.rank ?? null;

  let opponentStrength: OpponentStrength | '' = '';
  if (opponentRow && opponentRow.rank !== null) {
    opponentStrength =
      opponentRow.rank <= 6 ? 'Strong' : opponentRow.rank <= 14 ? 'Average' : 'Weak';
  }

  return {
    last5Matches,
    homeAwayPerformance: homeAway,
    goalsScored,
    goalsConceded,
    pointsPerGame,
    leaguePosition,
    opponentStrength,
  };
}
