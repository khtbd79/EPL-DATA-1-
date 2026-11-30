import type { EplTeam } from './teams';

export interface WeeklyMatchSeedItem {
  home: EplTeam;
  away: EplTeam;
  homeGoals: number;
  awayGoals: number;
}

export const WEEK_12_MATCHES_SEED: WeeklyMatchSeedItem[] = [
  { home: 'Nottingham Forest', away: 'Chelsea', homeGoals: 3, awayGoals: 2 },
  { home: 'Leeds United', away: 'Coventry City', homeGoals: 3, awayGoals: 0 },
  { home: 'Manchester United', away: 'Brentford', homeGoals: 0, awayGoals: 4 },
  { home: 'Ipswich Town', away: 'Aston Villa', homeGoals: 2, awayGoals: 2 },
  { home: 'Everton', away: 'Liverpool', homeGoals: 1, awayGoals: 1 },
  { home: 'Brighton', away: 'Newcastle United', homeGoals: 0, awayGoals: 1 },
  { home: 'Crystal Palace', away: 'Hull City', homeGoals: 2, awayGoals: 3 },
  { home: 'Fulham', away: 'Bournemouth', homeGoals: 1, awayGoals: 2 },
  { home: 'Sunderland', away: 'Tottenham Hotspur', homeGoals: 0, awayGoals: 2 },
  { home: 'Arsenal', away: 'Manchester City', homeGoals: 2, awayGoals: 2 },
];
