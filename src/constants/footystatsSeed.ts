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
