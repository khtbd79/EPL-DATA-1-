import type { EplTeam } from './teams';

// Pre-Matchweek 15 rest days calculated from FotMob team fixture schedules
// (days between previous competitive fixture and MW15 Premier League kickoff)
export const W15_REST_DAYS_BATCH1_SEED: Partial<Record<EplTeam, number>> = {
  Arsenal: 3, // Thu Dec 10 2:00 AM (UCL vs Real Madrid) -> Sun Dec 13 8:00 PM (vs Bournemouth)
  'Manchester City': 3, // Wed Dec 9 2:00 AM (UCL @ Barcelona) -> Sat Dec 12 11:30 PM (vs Chelsea)
  Liverpool: 2, // Thu Dec 10 2:00 AM (UCL vs FC Porto) -> Sat Dec 12 9:00 PM (vs Leeds)
  Brighton: 2, // Fri Dec 11 2:00 AM (UECL vs Monaco) -> Sun Dec 13 8:00 PM (vs Everton)
  'Leeds United': 7, // Sat Dec 5 (vs Ipswich) -> Sat Dec 12 9:00 PM (@ Liverpool), no midweek match
};

export const W15_REST_DAYS_BATCH2_SEED: Partial<Record<EplTeam, number>> = {
  Brentford: 6, // Sun Dec 6 (vs Man City) -> Sat Dec 12 9:00 PM (@ Fulham), no midweek match
  Chelsea: 7, // Sat Dec 5 (vs Liverpool) -> Sat Dec 12 11:30 PM (@ Man City), no midweek match
  Bournemouth: 2, // Fri Dec 11 2:00 AM (UEL vs Viktoria Plzen) -> Sun Dec 13 8:00 PM (@ Arsenal)
  'Hull City': 9, // Sat Dec 5 (@ Bournemouth) -> Tue Dec 15 2:00 AM (vs Tottenham, Mon night UK)
  'Tottenham Hotspur': 8, // Sun Dec 6 (vs Arsenal) -> Tue Dec 15 2:00 AM (@ Hull, Mon night UK)
};

export const W15_REST_DAYS_BATCH3_SEED: Partial<Record<EplTeam, number>> = {
  'Aston Villa': 4, // Wed Dec 9 2:00 AM (UCL vs PSG) -> Sun Dec 13 10:30 PM (@ Coventry)
  'Newcastle United': 6, // Sun Dec 6 (vs Sunderland) -> Sat Dec 12 9:00 PM (@ Ipswich), no midweek match
  Everton: 7, // Sun Dec 6 (vs Fulham) -> Sun Dec 13 8:00 PM (@ Brighton), no midweek match
  'Coventry City': 8, // Sat Dec 5 (@ Man United) -> Sun Dec 13 10:30 PM (vs Aston Villa), no midweek match
  'Nottingham Forest': 8, // Sat Dec 5 (vs Brighton) -> Sun Dec 13 8:00 PM (@ Sunderland), no midweek match
};

export const W15_REST_DAYS_BATCH4_SEED: Partial<Record<EplTeam, number>> = {
  Fulham: 6, // Sun Dec 6 (@ Everton) -> Sat Dec 12 9:00 PM (vs Brentford), no midweek match
  'Ipswich Town': 7, // Sat Dec 5 (@ Leeds) -> Sat Dec 12 9:00 PM (vs Newcastle), no midweek match
  Sunderland: 2, // Fri Dec 11 2:00 AM (UEL @ Milan) -> Sun Dec 13 8:00 PM (vs Nottm Forest)
  'Manchester United': 5, // Wed Dec 9 2:00 AM (UCL vs RB Leipzig) -> Mon Dec 14 1:00 AM (@ Crystal Palace, ~119h)
  'Crystal Palace': 3, // Thu Dec 10 11:45 PM (UEL @ Jagiellonia) -> Mon Dec 14 1:00 AM (vs Man United, ~73h)
};

// Pre-Matchweek 16 rest days calculated from FotMob team fixture schedules (Batch 1: 14 clubs)
export const W16_REST_DAYS_BATCH1_SEED: Partial<Record<EplTeam, number>> = {
  Arsenal: 7, // Sun Dec 13 8:00 PM (vs Bournemouth) -> Sun Dec 20 10:30 PM (vs Man United)
  'Manchester City': 3, // Wed Dec 16 2:00 AM (EFL Cup vs Bradford) -> Sat Dec 19 9:00 PM (vs Hull)
  Brighton: 2, // Fri Dec 18 2:00 AM (UECL @ Panathinaikos) -> Sun Dec 20 8:00 PM (vs Ipswich)
  Liverpool: 2, // Thu Dec 17 2:00 AM (EFL Cup vs Bournemouth) -> Sat Dec 19 11:30 PM (vs Tottenham)
  Brentford: 7, // Sat Dec 12 9:00 PM (@ Fulham) -> Sat Dec 19 6:30 PM (vs Newcastle)
  'Hull City': 4, // Tue Dec 15 2:00 AM (vs Tottenham) -> Sat Dec 19 9:00 PM (@ Man City)
  'Leeds United': 7, // Sat Dec 12 9:00 PM (@ Liverpool) -> Sat Dec 19 9:00 PM (vs Fulham)
  Chelsea: 9, // Sat Dec 12 11:30 PM (@ Man City) -> Tue Dec 22 2:00 AM (vs Aston Villa)
  'Aston Villa': 8, // Sun Dec 13 10:30 PM (@ Coventry) -> Tue Dec 22 2:00 AM (@ Chelsea)
  'Newcastle United': 7, // Sat Dec 12 9:00 PM (@ Ipswich) -> Sat Dec 19 6:30 PM (@ Brentford)
  Bournemouth: 2, // Thu Dec 17 2:00 AM (EFL Cup @ Liverpool) -> Sat Dec 19 9:00 PM (vs Coventry)
  'Tottenham Hotspur': 4, // Tue Dec 15 2:00 AM (@ Hull) -> Sat Dec 19 11:30 PM (@ Liverpool)
  Everton: 2, // Fri Dec 18 2:00 AM (EFL Cup @ Fleetwood) -> Sun Dec 20 8:00 PM (@ Nottm Forest)
  'Nottingham Forest': 7, // Sun Dec 13 8:00 PM (@ Sunderland) -> Sun Dec 20 8:00 PM (vs Everton)
};

// Pre-Matchweek 16 rest days calculated from FotMob team fixture schedules (Batch 2: remaining 6 clubs)
export const W16_REST_DAYS_BATCH2_SEED: Partial<Record<EplTeam, number>> = {
  'Coventry City': 6, // Sun Dec 13 10:30 PM (vs Aston Villa) -> Sat Dec 19 9:00 PM (@ Bournemouth)
  Fulham: 7, // Sat Dec 12 9:00 PM (vs Brentford) -> Sat Dec 19 9:00 PM (@ Leeds)
  Sunderland: 3, // Thu Dec 17 1:30 AM (EFL Cup @ Crystal Palace) -> Sun Dec 20 8:00 PM (vs Crystal Palace)
  'Ipswich Town': 8, // Sat Dec 12 9:00 PM (vs Newcastle) -> Sun Dec 20 8:00 PM (@ Brighton)
  'Manchester United': 7, // Mon Dec 14 1:00 AM (@ Crystal Palace, Sun UK) -> Sun Dec 20 10:30 PM (@ Arsenal, 6d 21.5h)
  'Crystal Palace': 3, // Thu Dec 17 1:30 AM (EFL Cup vs Sunderland) -> Sun Dec 20 8:00 PM (@ Sunderland)
};

// Pre-Matchweek 18 rest days (Dec 26-28 MW17 -> Dec 30-31 MW18, BST UTC+6)
// Top 9 verified directly via user's FotMob team fixture screenshots (no cup/European matches between Dec 26 and Dec 31);
// remaining 11 derived from verified official MW17-MW18 kickoff schedule.
export const W18_REST_DAYS_SEED: Record<EplTeam, number> = {
  Arsenal: 3, // Mon Dec 28 1:00 AM (@ Crystal Palace) -> Thu Dec 31 1:30 AM (@ Fulham) — 72.5h
  'Aston Villa': 4, // Sat Dec 26 6:30 PM (vs Leeds) -> Thu Dec 31 2:15 AM (vs Liverpool) — 103.75h
  Bournemouth: 4, // Sat Dec 26 9:00 PM (@ Tottenham) -> Thu Dec 31 1:30 AM (@ Crystal Palace) — 100.5h
  Brentford: 4, // Sat Dec 26 9:00 PM (@ Ipswich) -> Thu Dec 31 1:30 AM (@ Coventry) — 100.5h
  Brighton: 3, // Sat Dec 26 9:00 PM (@ Fulham) -> Wed Dec 30 1:30 AM (@ Tottenham) — 76.5h
  Chelsea: 3, // Sun Dec 27 8:00 PM (@ Coventry) -> Thu Dec 31 2:15 AM (@ Ipswich) — 78.25h
  'Coventry City': 3, // Sun Dec 27 8:00 PM (vs Chelsea) -> Thu Dec 31 1:30 AM (vs Brentford) — 77.5h
  'Crystal Palace': 3, // Mon Dec 28 1:00 AM (vs Arsenal) -> Thu Dec 31 1:30 AM (vs Bournemouth) — 72.5h
  Everton: 3, // Sat Dec 26 9:00 PM (vs Sunderland) -> Wed Dec 30 2:15 AM (vs Man City) — 77.25h
  Fulham: 4, // Sat Dec 26 9:00 PM (vs Brighton) -> Thu Dec 31 1:30 AM (vs Arsenal) — 100.5h
  'Hull City': 3, // Sat Dec 26 11:30 PM (vs Liverpool) -> Wed Dec 30 1:30 AM (vs Leeds) — 74.0h
  'Ipswich Town': 4, // Sat Dec 26 9:00 PM (vs Brentford) -> Thu Dec 31 2:15 AM (vs Chelsea) — 101.25h
  'Leeds United': 3, // Sat Dec 26 6:30 PM (@ Aston Villa) -> Wed Dec 30 1:30 AM (@ Hull) — 79.0h
  Liverpool: 4, // Sat Dec 26 11:30 PM (@ Hull) -> Thu Dec 31 2:15 AM (@ Aston Villa) — 98.75h
  'Manchester City': 3, // Sun Dec 27 2:00 AM (@ Newcastle) -> Wed Dec 30 2:15 AM (@ Everton) — 72.25h
  'Manchester United': 3, // Sun Dec 27 10:30 PM (vs Nottm Forest) -> Thu Dec 31 1:30 AM (vs Sunderland) — 75.0h
  'Newcastle United': 4, // Sun Dec 27 2:00 AM (vs Man City) -> Thu Dec 31 1:30 AM (vs Nottm Forest) — 95.5h (~4d)
  'Nottingham Forest': 3, // Sun Dec 27 10:30 PM (@ Man United) -> Thu Dec 31 1:30 AM (@ Newcastle) — 75.0h
  Sunderland: 4, // Sat Dec 26 9:00 PM (@ Everton) -> Thu Dec 31 1:30 AM (@ Man United) — 100.5h
  'Tottenham Hotspur': 3, // Sat Dec 26 9:00 PM (vs Bournemouth) -> Wed Dec 30 1:30 AM (vs Brighton) — 76.5h
};
