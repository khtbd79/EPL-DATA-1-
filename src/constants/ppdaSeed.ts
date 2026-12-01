import type { EplTeam } from '../constants/teams';

// PPDA Index values (0–100 scale, Higher = Stronger Press) from DataGaffer Indexes (Nov 29, 2026)
export const DATAGAFFER_PPDA_SEED: Record<EplTeam, number> = {
  Arsenal: 65.8,
  'Manchester City': 85.9,
  Brighton: 98.0,
  Liverpool: 82.1,
  Bournemouth: 71.4,
  Brentford: 45.5,
  'Aston Villa': 34.6,
  'Leeds United': 60.9,
  Chelsea: 29.0,
  'Tottenham Hotspur': 99.3,
  'Newcastle United': 34.8,
  Everton: 2.5,
  Fulham: 37.3,
  'Hull City': 0.7,
  'Nottingham Forest': 55.1,
  'Manchester United': 58.3,
  Sunderland: 55.8,
  'Ipswich Town': 15.4,
  'Coventry City': 0.9,
  'Crystal Palace': 22.3,
};

// Updated PPDA Index values (0–100 scale, Higher = Stronger Press) from DataGaffer Indexes (Dec 1, 2026)
export const DATAGAFFER_PPDA_W12_SEED: Record<EplTeam, number> = {
  Arsenal: 71.0,
  'Manchester City': 83.7,
  Brighton: 98.4,
  Liverpool: 82.4,
  Bournemouth: 71.2,
  Brentford: 46.0,
  'Tottenham Hotspur': 99.3,
  'Aston Villa': 35.0,
  'Leeds United': 61.4,
  Chelsea: 29.0,
  'Newcastle United': 33.3,
  'Hull City': 0.7,
  Everton: 2.9,
  Fulham: 33.7,
  'Nottingham Forest': 56.5,
  'Manchester United': 59.8,
  Sunderland: 44.6,
  'Ipswich Town': 15.0,
  'Coventry City': 0.9,
  'Crystal Palace': 29.2,
};
