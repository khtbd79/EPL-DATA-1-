import type { EplTeam } from '../constants/teams';

export interface StatsNextTeamSeed {
  xg: number;
  xga: number;
  npXg: number;
  xgot: number;
  bigChancesCreated: number;
  xgotAgainst: number;
  gkSavePct: number;
  possessionPct: number;
  shots: number;
  shotsOnTarget: number;
  shotsAgainst: number;
  shotsOnTargetAgainst: number;
}

// 2026-27 Premier League per-match advanced stats from StatsNext
export const STATSNEXT_ADVANCED_SEED: Record<EplTeam, StatsNextTeamSeed> = {
  Arsenal: {
    xg: 1.57,
    xga: 0.82,
    npXg: 1.52,
    xgot: 1.73,
    bigChancesCreated: 2.27,
    xgotAgainst: 0.72,
    gkSavePct: 75.9,
    possessionPct: 60.4,
    shots: 13.7,
    shotsOnTarget: 4.7,
    shotsAgainst: 11.1,
    shotsOnTargetAgainst: 2.6,
  },
  Brighton: {
    xg: 1.9,
    xga: 1.43,
    npXg: 1.8,
    xgot: 1.9,
    bigChancesCreated: 3.91,
    xgotAgainst: 1.23,
    gkSavePct: 76.3,
    possessionPct: 60.5,
    shots: 16.7,
    shotsOnTarget: 5.5,
    shotsAgainst: 11.4,
    shotsOnTargetAgainst: 3.5,
  },
  'Manchester City': {
    xg: 1.94,
    xga: 1.21,
    npXg: 2.0,
    xgot: 1.69,
    bigChancesCreated: 3.64,
    xgotAgainst: 1.27,
    gkSavePct: 65.1,
    possessionPct: 64.8,
    shots: 15.0,
    shotsOnTarget: 5.2,
    shotsAgainst: 10.1,
    shotsOnTargetAgainst: 3.9,
  },
  Liverpool: {
    xg: 1.69,
    xga: 1.23,
    npXg: 1.68,
    xgot: 1.53,
    bigChancesCreated: 2.6,
    xgotAgainst: 1.11,
    gkSavePct: 76.3,
    possessionPct: 53.9,
    shots: 17.1,
    shotsOnTarget: 5.3,
    shotsAgainst: 12.6,
    shotsOnTargetAgainst: 3.5,
  },
  Bournemouth: {
    xg: 1.95,
    xga: 1.19,
    npXg: 1.95,
    xgot: 2.12,
    bigChancesCreated: 3.36,
    xgotAgainst: 1.08,
    gkSavePct: 51.4,
    possessionPct: 48.1,
    shots: 14.6,
    shotsOnTarget: 5.1,
    shotsAgainst: 11.1,
    shotsOnTargetAgainst: 3.2,
  },
  Brentford: {
    xg: 1.62,
    xga: 1.39,
    npXg: 1.58,
    xgot: 1.39,
    bigChancesCreated: 2.45,
    xgotAgainst: 1.21,
    gkSavePct: 71.7,
    possessionPct: 46.5,
    shots: 13.8,
    shotsOnTarget: 3.9,
    shotsAgainst: 14.6,
    shotsOnTargetAgainst: 4.2,
  },
  'Leeds United': {
    xg: 1.44,
    xga: 1.15,
    npXg: 1.38,
    xgot: 1.32,
    bigChancesCreated: 2.9,
    xgotAgainst: 1.3,
    gkSavePct: 84.8,
    possessionPct: 47.0,
    shots: 13.0,
    shotsOnTarget: 4.1,
    shotsAgainst: 13.3,
    shotsOnTargetAgainst: 4.2,
  },
  Everton: {
    xg: 1.32,
    xga: 1.56,
    npXg: 1.35,
    xgot: 1.28,
    bigChancesCreated: 2.91,
    xgotAgainst: 1.23,
    gkSavePct: 66.0,
    possessionPct: 45.3,
    shots: 13.1,
    shotsOnTarget: 4.6,
    shotsAgainst: 15.4,
    shotsOnTargetAgainst: 4.3,
  },
  'Tottenham Hotspur': {
    xg: 1.33,
    xga: 1.11,
    npXg: 1.36,
    xgot: 1.44,
    bigChancesCreated: 2.09,
    xgotAgainst: 0.97,
    gkSavePct: 65.8,
    possessionPct: 62.6,
    shots: 15.8,
    shotsOnTarget: 4.8,
    shotsAgainst: 12.4,
    shotsOnTargetAgainst: 3.5,
  },
  Chelsea: {
    xg: 1.23,
    xga: 1.61,
    npXg: 1.21,
    xgot: 1.3,
    bigChancesCreated: 2.25,
    xgotAgainst: 1.77,
    gkSavePct: 67.2,
    possessionPct: 51.7,
    shots: 13.2,
    shotsOnTarget: 5.2,
    shotsAgainst: 12.8,
    shotsOnTargetAgainst: 5.6,
  },
  'Hull City': {
    xg: 1.04,
    xga: 1.5,
    npXg: 0.98,
    xgot: 0.94,
    bigChancesCreated: 1.73,
    xgotAgainst: 1.22,
    gkSavePct: 78.7,
    possessionPct: 33.2,
    shots: 10.1,
    shotsOnTarget: 3.3,
    shotsAgainst: 15.2,
    shotsOnTargetAgainst: 5.5,
  },
  'Aston Villa': {
    xg: 1.25,
    xga: 1.69,
    npXg: 1.12,
    xgot: 0.92,
    bigChancesCreated: 2.09,
    xgotAgainst: 1.67,
    gkSavePct: 71.7,
    possessionPct: 48.2,
    shots: 12.6,
    shotsOnTarget: 3.6,
    shotsAgainst: 15.7,
    shotsOnTargetAgainst: 4.8,
  },
  'Newcastle United': {
    xg: 1.2,
    xga: 1.51,
    npXg: 1.17,
    xgot: 1.03,
    bigChancesCreated: 1.82,
    xgotAgainst: 1.67,
    gkSavePct: 69.1,
    possessionPct: 48.6,
    shots: 12.2,
    shotsOnTarget: 3.4,
    shotsAgainst: 16.2,
    shotsOnTargetAgainst: 5.0,
  },
  'Coventry City': {
    xg: 1.05,
    xga: 1.57,
    npXg: 1.0,
    xgot: 1.14,
    bigChancesCreated: 1.7,
    xgotAgainst: 1.32,
    gkSavePct: 50.0,
    possessionPct: 39.5,
    shots: 11.2,
    shotsOnTarget: 3.6,
    shotsAgainst: 16.4,
    shotsOnTargetAgainst: 4.5,
  },
  'Nottingham Forest': {
    xg: 1.52,
    xga: 1.27,
    npXg: 1.39,
    xgot: 1.02,
    bigChancesCreated: 2.55,
    xgotAgainst: 1.19,
    gkSavePct: 61.0,
    possessionPct: 44.5,
    shots: 15.9,
    shotsOnTarget: 3.7,
    shotsAgainst: 10.8,
    shotsOnTargetAgainst: 3.4,
  },
  Fulham: {
    xg: 1.35,
    xga: 1.32,
    npXg: 1.38,
    xgot: 1.02,
    bigChancesCreated: 2.3,
    xgotAgainst: 0.99,
    gkSavePct: 66.7,
    possessionPct: 56.2,
    shots: 12.9,
    shotsOnTarget: 4.5,
    shotsAgainst: 13.8,
    shotsOnTargetAgainst: 3.8,
  },
  'Ipswich Town': {
    xg: 1.21,
    xga: 2.0,
    npXg: 1.07,
    xgot: 1.52,
    bigChancesCreated: 2.2,
    xgotAgainst: 1.75,
    gkSavePct: 65.0,
    possessionPct: 46.0,
    shots: 10.8,
    shotsOnTarget: 3.8,
    shotsAgainst: 16.0,
    shotsOnTargetAgainst: 5.5,
  },
  Sunderland: {
    xg: 1.48,
    xga: 1.52,
    npXg: 1.21,
    xgot: 1.08,
    bigChancesCreated: 2.36,
    xgotAgainst: 1.17,
    gkSavePct: 62.2,
    possessionPct: 46.0,
    shots: 11.7,
    shotsOnTarget: 3.4,
    shotsAgainst: 13.8,
    shotsOnTargetAgainst: 4.1,
  },
  'Manchester United': {
    xg: 1.62,
    xga: 1.99,
    npXg: 1.52,
    xgot: 1.37,
    bigChancesCreated: 2.27,
    xgotAgainst: 1.88,
    gkSavePct: 65.0,
    possessionPct: 52.9,
    shots: 18.4,
    shotsOnTarget: 5.2,
    shotsAgainst: 13.1,
    shotsOnTargetAgainst: 5.5,
  },
  'Crystal Palace': {
    xg: 1.38,
    xga: 2.05,
    npXg: 1.36,
    xgot: 1.14,
    bigChancesCreated: 3.09,
    xgotAgainst: 2.08,
    gkSavePct: 60.9,
    possessionPct: 44.3,
    shots: 11.2,
    shotsOnTarget: 3.9,
    shotsAgainst: 18.1,
    shotsOnTargetAgainst: 6.3,
  },
};

export interface StatsNextAttackW15Seed {
  shots: number;
  shotsOnTarget: number;
  bigChancesCreated: number;
  npXg: number;
  xgot: number;
}

// 2026-27 Premier League Attack per match (Week 15) from StatsNext
export const STATSNEXT_ATTACK_W15_SEED: Record<EplTeam, StatsNextAttackW15Seed> = {
  'Manchester United': { shots: 19.3, shotsOnTarget: 5.7, bigChancesCreated: 2.53, npXg: 1.71, xgot: 1.44 },
  Liverpool: { shots: 17.5, shotsOnTarget: 5.1, bigChancesCreated: 2.64, npXg: 1.72, xgot: 1.43 },
  Brighton: { shots: 17.2, shotsOnTarget: 5.2, bigChancesCreated: 3.47, npXg: 1.73, xgot: 1.81 },
  'Nottingham Forest': { shots: 15.3, shotsOnTarget: 3.7, bigChancesCreated: 2.43, npXg: 1.41, xgot: 1.03 },
  Bournemouth: { shots: 15.1, shotsOnTarget: 5.1, bigChancesCreated: 3.07, npXg: 1.85, xgot: 2.0 },
  'Tottenham Hotspur': { shots: 14.9, shotsOnTarget: 4.4, bigChancesCreated: 2.0, npXg: 1.34, xgot: 1.41 },
  'Manchester City': { shots: 14.9, shotsOnTarget: 5.2, bigChancesCreated: 3.27, npXg: 1.93, xgot: 1.73 },
  Chelsea: { shots: 14.1, shotsOnTarget: 5.7, bigChancesCreated: 2.47, npXg: 1.38, xgot: 1.53 },
  'Aston Villa': { shots: 14.1, shotsOnTarget: 4.5, bigChancesCreated: 2.53, npXg: 1.43, xgot: 1.33 },
  Everton: { shots: 13.7, shotsOnTarget: 4.5, bigChancesCreated: 2.8, npXg: 1.4, xgot: 1.19 },
  Arsenal: { shots: 13.6, shotsOnTarget: 5.0, bigChancesCreated: 2.73, npXg: 1.68, xgot: 1.87 },
  Brentford: { shots: 13.6, shotsOnTarget: 3.9, bigChancesCreated: 2.53, npXg: 1.64, xgot: 1.37 },
  Fulham: { shots: 13.1, shotsOnTarget: 4.7, bigChancesCreated: 2.14, npXg: 1.37, xgot: 1.06 },
  'Leeds United': { shots: 13.1, shotsOnTarget: 3.7, bigChancesCreated: 2.93, npXg: 1.38, xgot: 1.19 },
  'Newcastle United': { shots: 12.3, shotsOnTarget: 3.4, bigChancesCreated: 1.93, npXg: 1.15, xgot: 1.12 },
  'Coventry City': { shots: 11.7, shotsOnTarget: 3.8, bigChancesCreated: 1.93, npXg: 1.0, xgot: 1.19 },
  'Ipswich Town': { shots: 11.0, shotsOnTarget: 3.5, bigChancesCreated: 1.86, npXg: 1.0, xgot: 1.24 },
  Sunderland: { shots: 10.9, shotsOnTarget: 3.1, bigChancesCreated: 2.13, npXg: 1.13, xgot: 1.04 },
  'Hull City': { shots: 10.4, shotsOnTarget: 3.6, bigChancesCreated: 1.71, npXg: 1.01, xgot: 1.17 },
  'Crystal Palace': { shots: 10.3, shotsOnTarget: 3.8, bigChancesCreated: 2.87, npXg: 1.3, xgot: 1.21 },
};

export interface StatsNextChanceQualityW15Seed {
  xgot: number;
  xgotAgainst: number;
}

// 2026-27 Premier League Chance Quality per match (Week 15) from StatsNext
export const STATSNEXT_CHANCE_QUALITY_W15_SEED: Record<EplTeam, StatsNextChanceQualityW15Seed> = {
  'Manchester City': { xgot: 1.73, xgotAgainst: 1.31 },
  Bournemouth: { xgot: 2.0, xgotAgainst: 1.34 },
  'Manchester United': { xgot: 1.44, xgotAgainst: 1.93 },
  Liverpool: { xgot: 1.43, xgotAgainst: 1.04 },
  Arsenal: { xgot: 1.87, xgotAgainst: 0.8 },
  Brighton: { xgot: 1.81, xgotAgainst: 1.15 },
  Fulham: { xgot: 1.06, xgotAgainst: 1.12 },
  Chelsea: { xgot: 1.53, xgotAgainst: 1.71 },
  'Aston Villa': { xgot: 1.33, xgotAgainst: 1.5 },
  Brentford: { xgot: 1.37, xgotAgainst: 1.24 },
  'Nottingham Forest': { xgot: 1.03, xgotAgainst: 1.18 },
  'Tottenham Hotspur': { xgot: 1.41, xgotAgainst: 0.95 },
  'Crystal Palace': { xgot: 1.21, xgotAgainst: 2.14 },
  Everton: { xgot: 1.19, xgotAgainst: 1.28 },
  'Newcastle United': { xgot: 1.12, xgotAgainst: 1.57 },
  'Ipswich Town': { xgot: 1.24, xgotAgainst: 1.81 },
  'Leeds United': { xgot: 1.19, xgotAgainst: 1.25 },
  Sunderland: { xgot: 1.04, xgotAgainst: 1.36 },
  'Coventry City': { xgot: 1.19, xgotAgainst: 1.51 },
  'Hull City': { xgot: 1.17, xgotAgainst: 1.12 },
};

export interface StatsNextResultsXgW15Seed {
  xg: number;
  xga: number;
}

// 2026-27 Premier League Results & Chance Difference per match (Week 15) from StatsNext
export const STATSNEXT_RESULTS_XG_W15_SEED: Record<EplTeam, StatsNextResultsXgW15Seed> = {
  Arsenal: { xg: 1.82, xga: 0.98 },
  'Manchester City': { xg: 1.94, xga: 1.28 },
  Brighton: { xg: 1.8, xga: 1.36 },
  Liverpool: { xg: 1.73, xga: 1.25 },
  Brentford: { xg: 1.67, xga: 1.69 },
  'Leeds United': { xg: 1.42, xga: 1.14 },
  Chelsea: { xg: 1.39, xga: 1.63 },
  'Hull City': { xg: 1.11, xga: 1.39 },
  'Aston Villa': { xg: 1.53, xga: 1.55 },
  'Newcastle United': { xg: 1.23, xga: 1.44 },
  Bournemouth: { xg: 1.85, xga: 1.38 },
  'Tottenham Hotspur': { xg: 1.32, xga: 1.05 },
  Everton: { xg: 1.38, xga: 1.58 },
  'Nottingham Forest': { xg: 1.51, xga: 1.37 },
  'Coventry City': { xg: 1.09, xga: 1.79 },
  Fulham: { xg: 1.4, xga: 1.4 },
  Sunderland: { xg: 1.38, xga: 1.62 },
  'Ipswich Town': { xg: 1.11, xga: 1.9 },
  'Manchester United': { xg: 1.79, xga: 1.93 },
  'Crystal Palace': { xg: 1.31, xga: 2.02 },
};

export interface StatsNextDefenceW15Seed {
  shotsAgainst: number;
  shotsOnTargetAgainst: number;
  gkSavePct: number;
}

// 2026-27 Premier League Defence per match (Week 15) from StatsNext
export const STATSNEXT_DEFENCE_W15_SEED: Record<EplTeam, StatsNextDefenceW15Seed> = {
  'Manchester City': { shotsAgainst: 10.3, shotsOnTargetAgainst: 3.7, gkSavePct: 64.3 },
  Bournemouth: { shotsAgainst: 10.9, shotsOnTargetAgainst: 3.5, gkSavePct: 54.7 },
  Brighton: { shotsAgainst: 11.4, shotsOnTargetAgainst: 3.3, gkSavePct: 77.5 },
  'Tottenham Hotspur': { shotsAgainst: 11.6, shotsOnTargetAgainst: 3.4, gkSavePct: 68.1 },
  'Nottingham Forest': { shotsAgainst: 11.7, shotsOnTargetAgainst: 3.4, gkSavePct: 62.8 },
  Arsenal: { shotsAgainst: 12.1, shotsOnTargetAgainst: 3.0, gkSavePct: 73.3 },
  Chelsea: { shotsAgainst: 12.4, shotsOnTargetAgainst: 5.1, gkSavePct: 67.5 },
  'Manchester United': { shotsAgainst: 12.5, shotsOnTargetAgainst: 5.3, gkSavePct: 62.0 },
  'Leeds United': { shotsAgainst: 12.6, shotsOnTargetAgainst: 4.0, gkSavePct: 81.7 },
  Liverpool: { shotsAgainst: 13.1, shotsOnTargetAgainst: 3.7, gkSavePct: 74.5 },
  Fulham: { shotsAgainst: 13.9, shotsOnTargetAgainst: 3.9, gkSavePct: 64.4 },
  'Aston Villa': { shotsAgainst: 14.7, shotsOnTargetAgainst: 4.3, gkSavePct: 67.7 },
  Sunderland: { shotsAgainst: 14.8, shotsOnTargetAgainst: 4.3, gkSavePct: 60.0 },
  'Hull City': { shotsAgainst: 15.1, shotsOnTargetAgainst: 5.5, gkSavePct: 79.2 },
  'Newcastle United': { shotsAgainst: 15.6, shotsOnTargetAgainst: 4.7, gkSavePct: 73.2 },
  Everton: { shotsAgainst: 15.8, shotsOnTargetAgainst: 4.4, gkSavePct: 63.6 },
  'Ipswich Town': { shotsAgainst: 16.0, shotsOnTargetAgainst: 5.5, gkSavePct: 65.8 },
  Brentford: { shotsAgainst: 16.1, shotsOnTargetAgainst: 4.9, gkSavePct: 74.3 },
  'Coventry City': { shotsAgainst: 17.1, shotsOnTargetAgainst: 5.1, gkSavePct: 52.6 },
  'Crystal Palace': { shotsAgainst: 18.7, shotsOnTargetAgainst: 6.6, gkSavePct: 63.6 },
};

export interface StatsNextAdvancedDec19Seed {
  xg: number;
  xga: number;
  npXg: number;
  xgot: number;
  xgotAgainst: number;
  shots: number;
  shotsOnTarget: number;
  bigChancesCreated: number;
  shotsAgainst: number;
  shotsOnTargetAgainst: number;
  gkSavePct: number;
  possessionPct: number;
  cornersFor: number;
  cornersAgainst: number;
}

// 2026-27 Premier League advanced per-match stats from statsnext.com/premier-league/advanced
// Source last modified: 2026-12-20T12:29:16.301Z (through December 19, 2026)
export const STATSNEXT_ADVANCED_DEC19_SEED: Record<EplTeam, StatsNextAdvancedDec19Seed> = {
  Arsenal: { xg: 1.82, xga: 0.98, npXg: 1.68, xgot: 1.87, xgotAgainst: 0.8, shots: 13.6, shotsOnTarget: 5.0, bigChancesCreated: 2.73, shotsAgainst: 12.1, shotsOnTargetAgainst: 3.0, gkSavePct: 73.3, possessionPct: 59.0, cornersFor: 5.1, cornersAgainst: 4.2 },
  'Manchester City': { xg: 1.95, xga: 1.22, npXg: 1.94, xgot: 1.79, xgotAgainst: 1.31, shots: 15.5, shotsOnTarget: 5.2, bigChancesCreated: 3.19, shotsAgainst: 10.0, shotsOnTargetAgainst: 3.8, gkSavePct: 65.0, possessionPct: 62.5, cornersFor: 6.2, cornersAgainst: 4.4 },
  Liverpool: { xg: 1.72, xga: 1.27, npXg: 1.72, xgot: 1.48, xgotAgainst: 1.03, shots: 17.8, shotsOnTarget: 5.3, bigChancesCreated: 2.67, shotsAgainst: 13.4, shotsOnTargetAgainst: 3.9, gkSavePct: 75.8, possessionPct: 54.4, cornersFor: 6.6, cornersAgainst: 4.3 },
  Brighton: { xg: 1.8, xga: 1.36, npXg: 1.73, xgot: 1.81, xgotAgainst: 1.15, shots: 17.2, shotsOnTarget: 5.2, bigChancesCreated: 3.47, shotsAgainst: 11.4, shotsOnTargetAgainst: 3.3, gkSavePct: 77.5, possessionPct: 59.6, cornersFor: 4.7, cornersAgainst: 4.7 },
  'Leeds United': { xg: 1.56, xga: 1.08, npXg: 1.52, xgot: 1.36, xgotAgainst: 1.18, shots: 13.2, shotsOnTarget: 3.9, bigChancesCreated: 3.2, shotsAgainst: 12.1, shotsOnTargetAgainst: 3.9, gkSavePct: 82.3, possessionPct: 48.7, cornersFor: 4.4, cornersAgainst: 4.0 },
  Brentford: { xg: 1.66, xga: 1.66, npXg: 1.63, xgot: 1.34, xgotAgainst: 1.26, shots: 13.8, shotsOnTarget: 3.9, bigChancesCreated: 2.56, shotsAgainst: 16.3, shotsOnTargetAgainst: 5.3, gkSavePct: 72.6, possessionPct: 46.7, cornersFor: 4.1, cornersAgainst: 5.2 },
  'Newcastle United': { xg: 1.23, xga: 1.44, npXg: 1.16, xgot: 1.15, xgotAgainst: 1.53, shots: 12.7, shotsOnTarget: 3.8, bigChancesCreated: 2.06, shotsAgainst: 15.6, shotsOnTargetAgainst: 4.6, gkSavePct: 73.0, possessionPct: 49.2, cornersFor: 5.4, cornersAgainst: 4.3 },
  Chelsea: { xg: 1.39, xga: 1.63, npXg: 1.38, xgot: 1.53, xgotAgainst: 1.71, shots: 14.1, shotsOnTarget: 5.7, bigChancesCreated: 2.47, shotsAgainst: 12.4, shotsOnTargetAgainst: 5.1, gkSavePct: 67.5, possessionPct: 52.0, cornersFor: 5.6, cornersAgainst: 4.9 },
  'Hull City': { xg: 1.07, xga: 1.46, npXg: 0.93, xgot: 1.18, xgotAgainst: 1.21, shots: 10.1, shotsOnTarget: 3.8, bigChancesCreated: 1.63, shotsAgainst: 16.1, shotsOnTargetAgainst: 5.5, gkSavePct: 77.3, possessionPct: 31.5, cornersFor: 4.3, cornersAgainst: 6.4 },
  'Aston Villa': { xg: 1.53, xga: 1.55, npXg: 1.43, xgot: 1.33, xgotAgainst: 1.5, shots: 14.1, shotsOnTarget: 4.5, bigChancesCreated: 2.53, shotsAgainst: 14.7, shotsOnTargetAgainst: 4.3, gkSavePct: 67.7, possessionPct: 51.1, cornersFor: 5.0, cornersAgainst: 4.5 },
  Bournemouth: { xg: 1.85, xga: 1.37, npXg: 1.86, xgot: 1.93, xgotAgainst: 1.33, shots: 15.6, shotsOnTarget: 5.3, bigChancesCreated: 3.0, shotsAgainst: 10.7, shotsOnTargetAgainst: 3.5, gkSavePct: 55.4, possessionPct: 50.8, cornersFor: 5.6, cornersAgainst: 3.9 },
  'Tottenham Hotspur': { xg: 1.35, xga: 1.1, npXg: 1.37, xgot: 1.35, xgotAgainst: 1.05, shots: 15.5, shotsOnTarget: 4.7, bigChancesCreated: 1.94, shotsAgainst: 12.1, shotsOnTargetAgainst: 3.7, gkSavePct: 71.2, possessionPct: 62.1, cornersFor: 7.1, cornersAgainst: 4.0 },
  Everton: { xg: 1.38, xga: 1.58, npXg: 1.4, xgot: 1.19, xgotAgainst: 1.28, shots: 13.7, shotsOnTarget: 4.5, bigChancesCreated: 2.8, shotsAgainst: 15.8, shotsOnTargetAgainst: 4.4, gkSavePct: 63.6, possessionPct: 45.4, cornersFor: 5.1, cornersAgainst: 5.6 },
  'Coventry City': { xg: 1.1, xga: 1.8, npXg: 1.01, xgot: 1.19, xgotAgainst: 1.47, shots: 11.4, shotsOnTarget: 3.8, bigChancesCreated: 2.0, shotsAgainst: 17.4, shotsOnTargetAgainst: 5.3, gkSavePct: 54.8, possessionPct: 40.8, cornersFor: 3.6, cornersAgainst: 5.7 },
  'Nottingham Forest': { xg: 1.51, xga: 1.37, npXg: 1.41, xgot: 1.03, xgotAgainst: 1.18, shots: 15.3, shotsOnTarget: 3.7, bigChancesCreated: 2.43, shotsAgainst: 11.7, shotsOnTargetAgainst: 3.4, gkSavePct: 62.8, possessionPct: 46.0, cornersFor: 3.9, cornersAgainst: 4.5 },
  Sunderland: { xg: 1.38, xga: 1.62, npXg: 1.13, xgot: 1.04, xgotAgainst: 1.36, shots: 10.9, shotsOnTarget: 3.1, bigChancesCreated: 2.13, shotsAgainst: 14.8, shotsOnTargetAgainst: 4.3, gkSavePct: 60.0, possessionPct: 42.3, cornersFor: 3.2, cornersAgainst: 5.3 },
  Fulham: { xg: 1.33, xga: 1.54, npXg: 1.3, xgot: 1.01, xgotAgainst: 1.29, shots: 12.6, shotsOnTarget: 4.5, bigChancesCreated: 2.0, shotsAgainst: 13.9, shotsOnTargetAgainst: 4.1, gkSavePct: 63.6, possessionPct: 53.9, cornersFor: 5.1, cornersAgainst: 4.8 },
  'Ipswich Town': { xg: 1.11, xga: 1.9, npXg: 1.0, xgot: 1.24, xgotAgainst: 1.81, shots: 11.0, shotsOnTarget: 3.5, bigChancesCreated: 1.86, shotsAgainst: 16.0, shotsOnTargetAgainst: 5.5, gkSavePct: 65.8, possessionPct: 45.7, cornersFor: 3.5, cornersAgainst: 5.1 },
  'Manchester United': { xg: 1.79, xga: 1.93, npXg: 1.71, xgot: 1.44, xgotAgainst: 1.93, shots: 19.3, shotsOnTarget: 5.7, bigChancesCreated: 2.53, shotsAgainst: 12.5, shotsOnTargetAgainst: 5.3, gkSavePct: 62.0, possessionPct: 54.8, cornersFor: 6.0, cornersAgainst: 4.4 },
  'Crystal Palace': { xg: 1.31, xga: 2.02, npXg: 1.3, xgot: 1.21, xgotAgainst: 2.14, shots: 10.3, shotsOnTarget: 3.8, bigChancesCreated: 2.87, shotsAgainst: 18.7, shotsOnTargetAgainst: 6.6, gkSavePct: 63.6, possessionPct: 43.3, cornersFor: 3.0, cornersAgainst: 7.5 },
};

