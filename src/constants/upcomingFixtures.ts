import type { EplTeam } from './teams';
import type { UpcomingFixtureEntry, WeeklyMatchEntry } from '../types/epl';

export const CUSTOM_UPCOMING_FIXTURES_KEY = 'epl_custom_upcoming_fixtures_v1';

// Verified Matchweek 15–19 schedules extracted from user's FotMob team fixture screenshots
export const WEEK_15_UPCOMING_FIXTURES: UpcomingFixtureEntry[] = [
  { id: 'w15_m1', week: 15, homeTeam: 'Fulham', awayTeam: 'Brentford', matchDate: '2026-12-12', kickoffNote: 'Sat, Dec 12 · 9:00 PM' },
  { id: 'w15_m2', week: 15, homeTeam: 'Ipswich Town', awayTeam: 'Newcastle United', matchDate: '2026-12-12', kickoffNote: 'Sat, Dec 12 · 9:00 PM' },
  { id: 'w15_m3', week: 15, homeTeam: 'Liverpool', awayTeam: 'Leeds United', matchDate: '2026-12-12', kickoffNote: 'Sat, Dec 12 · 9:00 PM' },
  { id: 'w15_m4', week: 15, homeTeam: 'Manchester City', awayTeam: 'Chelsea', matchDate: '2026-12-12', kickoffNote: 'Sat, Dec 12 · 11:30 PM' },
  { id: 'w15_m5', week: 15, homeTeam: 'Arsenal', awayTeam: 'Bournemouth', matchDate: '2026-12-13', kickoffNote: 'Sun, Dec 13 · 8:00 PM' },
  { id: 'w15_m6', week: 15, homeTeam: 'Brighton', awayTeam: 'Everton', matchDate: '2026-12-13', kickoffNote: 'Sun, Dec 13 · 8:00 PM' },
  { id: 'w15_m7', week: 15, homeTeam: 'Sunderland', awayTeam: 'Nottingham Forest', matchDate: '2026-12-13', kickoffNote: 'Sun, Dec 13 · 8:00 PM' },
  { id: 'w15_m8', week: 15, homeTeam: 'Coventry City', awayTeam: 'Aston Villa', matchDate: '2026-12-13', kickoffNote: 'Sun, Dec 13 · 10:30 PM' },
  { id: 'w15_m9', week: 15, homeTeam: 'Crystal Palace', awayTeam: 'Manchester United', matchDate: '2026-12-14', kickoffNote: 'Mon, Dec 14 · 1:00 AM' },
  { id: 'w15_m10', week: 15, homeTeam: 'Hull City', awayTeam: 'Tottenham Hotspur', matchDate: '2026-12-15', kickoffNote: 'Tue, Dec 15 · 2:00 AM' },
];

export const PRELOADED_WEEK_FIXTURES: Record<number, UpcomingFixtureEntry[]> = {
  15: WEEK_15_UPCOMING_FIXTURES,
  16: [
    { id: 'w16_m1', week: 16, homeTeam: 'Brentford', awayTeam: 'Newcastle United', matchDate: '2026-12-19', kickoffNote: 'Sat, Dec 19 · 6:30 PM' },
    { id: 'w16_m2', week: 16, homeTeam: 'Bournemouth', awayTeam: 'Coventry City', matchDate: '2026-12-19', kickoffNote: 'Sat, Dec 19 · 9:00 PM' },
    { id: 'w16_m3', week: 16, homeTeam: 'Leeds United', awayTeam: 'Fulham', matchDate: '2026-12-19', kickoffNote: 'Sat, Dec 19 · 9:00 PM' },
    { id: 'w16_m4', week: 16, homeTeam: 'Manchester City', awayTeam: 'Hull City', matchDate: '2026-12-19', kickoffNote: 'Sat, Dec 19 · 9:00 PM' },
    { id: 'w16_m5', week: 16, homeTeam: 'Liverpool', awayTeam: 'Tottenham Hotspur', matchDate: '2026-12-19', kickoffNote: 'Sat, Dec 19 · 11:30 PM' },
    { id: 'w16_m6', week: 16, homeTeam: 'Brighton', awayTeam: 'Ipswich Town', matchDate: '2026-12-20', kickoffNote: 'Sun, Dec 20 · 8:00 PM' },
    { id: 'w16_m7', week: 16, homeTeam: 'Nottingham Forest', awayTeam: 'Everton', matchDate: '2026-12-20', kickoffNote: 'Sun, Dec 20 · 8:00 PM' },
    { id: 'w16_m8', week: 16, homeTeam: 'Sunderland', awayTeam: 'Crystal Palace', matchDate: '2026-12-20', kickoffNote: 'Sun, Dec 20 · 8:00 PM' },
    { id: 'w16_m9', week: 16, homeTeam: 'Arsenal', awayTeam: 'Manchester United', matchDate: '2026-12-20', kickoffNote: 'Sun, Dec 20 · 10:30 PM' },
    { id: 'w16_m10', week: 16, homeTeam: 'Chelsea', awayTeam: 'Aston Villa', matchDate: '2026-12-22', kickoffNote: 'Tue, Dec 22 · 2:00 AM' },
  ],
  17: [
    { id: 'w17_m1', week: 17, homeTeam: 'Aston Villa', awayTeam: 'Leeds United', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 6:30 PM' },
    { id: 'w17_m2', week: 17, homeTeam: 'Everton', awayTeam: 'Sunderland', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 9:00 PM' },
    { id: 'w17_m3', week: 17, homeTeam: 'Fulham', awayTeam: 'Brighton', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 9:00 PM' },
    { id: 'w17_m4', week: 17, homeTeam: 'Ipswich Town', awayTeam: 'Brentford', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 9:00 PM' },
    { id: 'w17_m5', week: 17, homeTeam: 'Tottenham Hotspur', awayTeam: 'Bournemouth', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 9:00 PM' },
    { id: 'w17_m6', week: 17, homeTeam: 'Hull City', awayTeam: 'Liverpool', matchDate: '2026-12-26', kickoffNote: 'Sat, Dec 26 · 11:30 PM' },
    { id: 'w17_m7', week: 17, homeTeam: 'Newcastle United', awayTeam: 'Manchester City', matchDate: '2026-12-27', kickoffNote: 'Sun, Dec 27 · 2:00 AM' },
    { id: 'w17_m8', week: 17, homeTeam: 'Coventry City', awayTeam: 'Chelsea', matchDate: '2026-12-27', kickoffNote: 'Sun, Dec 27 · 8:00 PM' },
    { id: 'w17_m9', week: 17, homeTeam: 'Manchester United', awayTeam: 'Nottingham Forest', matchDate: '2026-12-27', kickoffNote: 'Sun, Dec 27 · 10:30 PM' },
    { id: 'w17_m10', week: 17, homeTeam: 'Crystal Palace', awayTeam: 'Arsenal', matchDate: '2026-12-28', kickoffNote: 'Mon, Dec 28 · 1:00 AM' },
  ],
  18: [
    { id: 'w18_m1', week: 18, homeTeam: 'Hull City', awayTeam: 'Leeds United', matchDate: '2026-12-30', kickoffNote: 'Wed, Dec 30 · 1:30 AM' },
    { id: 'w18_m2', week: 18, homeTeam: 'Tottenham Hotspur', awayTeam: 'Brighton', matchDate: '2026-12-30', kickoffNote: 'Wed, Dec 30 · 1:30 AM' },
    { id: 'w18_m3', week: 18, homeTeam: 'Everton', awayTeam: 'Manchester City', matchDate: '2026-12-30', kickoffNote: 'Wed, Dec 30 · 2:15 AM' },
    { id: 'w18_m4', week: 18, homeTeam: 'Coventry City', awayTeam: 'Brentford', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 1:30 AM' },
    { id: 'w18_m5', week: 18, homeTeam: 'Crystal Palace', awayTeam: 'Bournemouth', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 1:30 AM' },
    { id: 'w18_m6', week: 18, homeTeam: 'Fulham', awayTeam: 'Arsenal', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 1:30 AM' },
    { id: 'w18_m7', week: 18, homeTeam: 'Manchester United', awayTeam: 'Sunderland', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 1:30 AM' },
    { id: 'w18_m8', week: 18, homeTeam: 'Newcastle United', awayTeam: 'Nottingham Forest', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 1:30 AM' },
    { id: 'w18_m9', week: 18, homeTeam: 'Aston Villa', awayTeam: 'Liverpool', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 2:15 AM' },
    { id: 'w18_m10', week: 18, homeTeam: 'Ipswich Town', awayTeam: 'Chelsea', matchDate: '2026-12-31', kickoffNote: 'Thu, Dec 31 · 2:15 AM' },
  ],
  19: [
    { id: 'w19_m1', week: 19, homeTeam: 'Leeds United', awayTeam: 'Everton', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 2:00 AM' },
    { id: 'w19_m2', week: 19, homeTeam: 'Brighton', awayTeam: 'Manchester United', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 6:30 PM' },
    { id: 'w19_m3', week: 19, homeTeam: 'Arsenal', awayTeam: 'Ipswich Town', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 9:00 PM' },
    { id: 'w19_m4', week: 19, homeTeam: 'Brentford', awayTeam: 'Crystal Palace', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 9:00 PM' },
    { id: 'w19_m5', week: 19, homeTeam: 'Liverpool', awayTeam: 'Coventry City', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 9:00 PM' },
    { id: 'w19_m6', week: 19, homeTeam: 'Nottingham Forest', awayTeam: 'Fulham', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 9:00 PM' },
    { id: 'w19_m7', week: 19, homeTeam: 'Sunderland', awayTeam: 'Hull City', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 9:00 PM' },
    { id: 'w19_m8', week: 19, homeTeam: 'Bournemouth', awayTeam: 'Aston Villa', matchDate: '2027-01-02', kickoffNote: 'Sat, Jan 2 · 11:30 PM' },
    { id: 'w19_m9', week: 19, homeTeam: 'Chelsea', awayTeam: 'Newcastle United', matchDate: '2027-01-03', kickoffNote: 'Sun, Jan 3 · 8:00 PM' },
    { id: 'w19_m10', week: 19, homeTeam: 'Manchester City', awayTeam: 'Tottenham Hotspur', matchDate: '2027-01-03', kickoffNote: 'Sun, Jan 3 · 10:30 PM' },
  ],
};

export function loadCustomUpcomingFixtures(): Record<number, UpcomingFixtureEntry[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_UPCOMING_FIXTURES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, UpcomingFixtureEntry[]>;
    const result: Record<number, UpcomingFixtureEntry[]> = {};
    for (const [k, list] of Object.entries(parsed)) {
      const wk = Number(k);
      if (Number.isInteger(wk) && wk >= 1 && wk <= 38 && Array.isArray(list)) {
        result[wk] = list;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveCustomUpcomingFixtures(byWeek: Record<number, UpcomingFixtureEntry[]>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_UPCOMING_FIXTURES_KEY, JSON.stringify(byWeek));
  } catch {
    // Ignore storage quota error
  }
}

export function getAutoUpcomingFixtures(
  targetWeek: number,
  weeklyMatches: WeeklyMatchEntry[],
  customFixturesByWeek?: Record<number, UpcomingFixtureEntry[]>
): UpcomingFixtureEntry[] {
  const customMap = customFixturesByWeek ?? loadCustomUpcomingFixtures();
  const customWeek = customMap[targetWeek];
  if (customWeek && customWeek.length > 0) {
    return customWeek;
  }

  const preloaded = PRELOADED_WEEK_FIXTURES[targetWeek];
  if (preloaded && preloaded.length > 0) {
    return preloaded;
  }

  // Second half of season (Weeks 20–38): automatically reverse the first-half fixture list
  if (targetWeek >= 20) {
    const mirrorWeek = targetWeek - 19;
    const mirrorSource =
      (customMap[mirrorWeek] && customMap[mirrorWeek].length > 0
        ? customMap[mirrorWeek]
        : PRELOADED_WEEK_FIXTURES[mirrorWeek]) ?? [];

    if (mirrorSource.length > 0) {
      return mirrorSource.map((f, idx) => ({
        id: `w${targetWeek}_rev_${idx + 1}`,
        week: targetWeek,
        homeTeam: f.awayTeam,
        awayTeam: f.homeTeam,
        matchDate: '',
        kickoffNote: `Matchweek ${targetWeek}`,
      }));
    }

    const firstHalfMatches = weeklyMatches.filter((wm) => wm.week === mirrorWeek);
    if (firstHalfMatches.length > 0) {
      const seenPairs = new Set<string>();
      const out: UpcomingFixtureEntry[] = [];
      for (const wm of firstHalfMatches) {
        const firstHome: EplTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
        const firstAway: EplTeam = wm.homeAway === 'Home' ? wm.opponent : wm.team;
        const pairKey = [firstHome, firstAway].sort().join('|');
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        out.push({
          id: `w${targetWeek}_auto_${out.length + 1}`,
          week: targetWeek,
          homeTeam: firstAway,
          awayTeam: firstHome,
          matchDate: '',
          kickoffNote: `Matchweek ${targetWeek}`,
        });
      }
      if (out.length > 0) return out;
    }
  }

  return WEEK_15_UPCOMING_FIXTURES;
}
