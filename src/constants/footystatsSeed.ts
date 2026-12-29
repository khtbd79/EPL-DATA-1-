import type { EplTeam } from '../constants/teams';

// Overall Expected Points (xPTS) from FootyStats Premier League Expected Points table (Nov 29, 2026)
export const FOOTYSTATS_XPTS_SEED: Record<EplTeam, number> = {
  'Manchester City': 28,
  'Manchester United': 23,
  Brighton: 23,
  Liverpool: 20,
  'Tottenham Hotspur': 19,
  Sunderland: 17,
  Arsenal: 17,
  Brentford: 17,
  'Leeds United': 16,
  'Nottingham Forest': 16,
  Everton: 16,
  Bournemouth: 15,
  Chelsea: 15,
  Fulham: 14,
  'Ipswich Town': 10,
  'Newcastle United': 9,
  'Aston Villa': 9,
  'Crystal Palace': 7,
  'Hull City': 6,
  'Coventry City': 5,
};

// Overall Expected Points (xPTS) from FootyStats Premier League Expected Points table (MP 12)
export const FOOTYSTATS_XPTS_W12_SEED: Record<EplTeam, number> = {
  'Manchester City': 31,
  Brighton: 26,
  'Manchester United': 23,
  'Tottenham Hotspur': 22,
  Liverpool: 21,
  Bournemouth: 18,
  Sunderland: 17,
  Arsenal: 17,
  Brentford: 17,
  Everton: 17,
  'Leeds United': 16,
  'Nottingham Forest': 16,
  Chelsea: 15,
  Fulham: 14,
  'Ipswich Town': 10,
  'Newcastle United': 9,
  'Aston Villa': 9,
  'Crystal Palace': 8,
  'Hull City': 7,
  'Coventry City': 5,
};

// Overall Expected Points (xPTS) from FootyStats Premier League Expected Points table (MP 15)
export const FOOTYSTATS_XPTS_W15_SEED: Record<EplTeam, number> = {
  'Manchester City': 36,
  Brighton: 33,
  'Manchester United': 30,
  Liverpool: 27,
  'Tottenham Hotspur': 27,
  Bournemouth: 22,
  Arsenal: 22,
  Chelsea: 21,
  Fulham: 19,
  Everton: 18,
  Sunderland: 18,
  'Leeds United': 18,
  Brentford: 18,
  'Nottingham Forest': 18,
  'Aston Villa': 18,
  'Newcastle United': 14,
  'Ipswich Town': 12,
  'Hull City': 10,
  'Crystal Palace': 8,
  'Coventry City': 8,
};

// Overall Expected Points (xPTS) from FootyStats Premier League Expected Points table (MP = 17, Dec 29, 2026)
export const FOOTYSTATS_XPTS_W17_SEED: Record<EplTeam, number> = {
  Brighton: 31.4,
  'Manchester City': 30.1,
  Liverpool: 28.6,
  'Manchester United': 28.6,
  'Tottenham Hotspur': 27.8,
  Bournemouth: 27.6,
  Arsenal: 27.3,
  'Nottingham Forest': 25.9,
  Chelsea: 25.6,
  'Leeds United': 23.4,
  'Aston Villa': 22.6,
  Everton: 22.2,
  Fulham: 22.1,
  'Newcastle United': 21.2,
  Brentford: 21.0,
  Sunderland: 19.6,
  'Coventry City': 18.2,
  'Ipswich Town': 17.9,
  'Hull City': 16.1,
  'Crystal Palace': 15.2,
};

export interface SplitXgTotalEntry {
  homeMp: number;
  homeXg: number;
  homeXga: number;
  awayMp: number;
  awayXg: number;
  awayXga: number;
}

// Home & Away xG / xGA Season Totals from FootyStats Premier League xG Table (MP = 17, Dec 29, 2026)
export const FOOTYSTATS_SPLIT_XG_W17_SEED: Record<EplTeam, SplitXgTotalEntry> = {
  Arsenal: { homeMp: 8, homeXg: 15.4, homeXga: 10.2, awayMp: 9, awayXg: 12.0, awayXga: 11.0 },
  'Aston Villa': { homeMp: 9, homeXg: 14.5, homeXga: 12.4, awayMp: 8, awayXg: 11.3, awayXga: 15.3 },
  Bournemouth: { homeMp: 9, homeXg: 17.7, homeXga: 10.2, awayMp: 8, awayXg: 10.8, awayXga: 11.1 },
  Brentford: { homeMp: 9, homeXg: 14.0, homeXga: 14.3, awayMp: 8, awayXg: 10.8, awayXga: 15.0 },
  Brighton: { homeMp: 8, homeXg: 17.7, homeXga: 7.0, awayMp: 9, awayXg: 15.2, awayXga: 13.1 },
  Chelsea: { homeMp: 9, homeXg: 17.0, homeXga: 12.5, awayMp: 8, awayXg: 11.1, awayXga: 11.7 },
  'Coventry City': { homeMp: 9, homeXg: 13.1, homeXga: 13.9, awayMp: 8, awayXg: 8.7, awayXga: 16.9 },
  'Crystal Palace': { homeMp: 8, homeXg: 10.5, homeXga: 14.9, awayMp: 9, awayXg: 8.7, awayXga: 20.0 },
  Everton: { homeMp: 8, homeXg: 14.2, homeXga: 12.7, awayMp: 9, awayXg: 11.8, awayXga: 15.8 },
  Fulham: { homeMp: 8, homeXg: 13.3, homeXga: 12.6, awayMp: 9, awayXg: 11.2, awayXga: 14.1 },
  'Hull City': { homeMp: 9, homeXg: 11.2, homeXga: 16.7, awayMp: 8, awayXg: 8.5, awayXga: 15.6 },
  'Ipswich Town': { homeMp: 8, homeXg: 9.9, homeXga: 12.4, awayMp: 9, awayXg: 10.6, awayXga: 17.9 },
  'Leeds United': { homeMp: 8, homeXg: 12.2, homeXga: 9.5, awayMp: 9, awayXg: 11.6, awayXga: 14.4 },
  Liverpool: { homeMp: 9, homeXg: 18.2, homeXga: 12.1, awayMp: 8, awayXg: 15.0, awayXga: 12.3 },
  'Manchester City': { homeMp: 9, homeXg: 16.7, homeXga: 9.0, awayMp: 8, awayXg: 13.2, awayXga: 10.6 },
  'Manchester United': { homeMp: 8, homeXg: 18.2, homeXga: 10.2, awayMp: 9, awayXg: 15.9, awayXga: 15.3 },
  'Newcastle United': { homeMp: 9, homeXg: 13.0, homeXga: 14.6, awayMp: 8, awayXg: 11.1, awayXga: 13.6 },
  'Nottingham Forest': { homeMp: 8, homeXg: 11.6, homeXga: 9.6, awayMp: 9, awayXg: 14.6, awayXga: 12.8 },
  Sunderland: { homeMp: 8, homeXg: 10.1, homeXga: 10.3, awayMp: 9, awayXg: 10.7, awayXga: 17.5 },
  'Tottenham Hotspur': { homeMp: 9, homeXg: 17.3, homeXga: 10.2, awayMp: 8, awayXg: 12.4, awayXga: 11.8 },
};

