import type { EplTeam } from '../constants/teams';

// Season total xG (Overall · For · All) from WhoScored EPL 2026-2027 Team Statistics (11 matches played)
export const WHOSCORED_XG_TOTAL_SEED: Record<EplTeam, number> = {
  Brighton: 23.7,
  'Manchester City': 23.21,
  Bournemouth: 22.89,
  'Nottingham Forest': 21.89,
  'Manchester United': 21.28,
  Liverpool: 21.1,
  'Leeds United': 20.47,
  Brentford: 20.44,
  'Aston Villa': 19.78,
  Arsenal: 18.7,
  Chelsea: 17.7,
  'Crystal Palace': 17.63,
  'Tottenham Hotspur': 17.27,
  Sunderland: 17.1,
  Everton: 16.83,
  Fulham: 16.48,
  'Ipswich Town': 15.59,
  'Newcastle United': 14.81,
  'Coventry City': 13.87,
  'Hull City': 12.88,
};

// Season total Set-Piece Goals (Overall · For) from WhoScored Situational Statistics (Nov 29, 2026)
export const WHOSCORED_SET_PIECE_SEED: Record<EplTeam, number> = {
  Brentford: 6,
  'Manchester City': 5,
  Arsenal: 1,
  Chelsea: 6,
  'Ipswich Town': 2,
  Bournemouth: 2,
  Liverpool: 2,
  'Aston Villa': 4,
  Brighton: 7,
  'Newcastle United': 3,
  'Coventry City': 1,
  'Tottenham Hotspur': 3,
  'Manchester United': 1,
  Everton: 4,
  'Leeds United': 7,
  'Crystal Palace': 2,
  'Nottingham Forest': 1,
  Fulham: 2,
  'Hull City': 4,
  Sunderland: 2,
};
