import type { EplTeam } from '../constants/teams';
import type {
  PoissonPrediction,
  SavedAnalysis,
  WeeklyMatchEntry,
} from '../types/epl';
import type { FixtureScanSummary } from './aiTeam';

export const AI_TEAM_SNAPSHOTS_KEY = 'epl_ai_accuracy_snapshots_v1';

export interface PreMatchAiMarketSnapshot {
  marketLabel: string;
  category: string;
  probability: number;
}

export interface PreMatchAiSnapshot {
  pairKey: string;
  week: number;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  prediction: PoissonPrediction;
  suitableMarkets: PreMatchAiMarketSnapshot[];
  lockedAt: string;
}

export interface MarketAccuracyBar {
  key: string;
  label: string;
  pct: number | null;
  hits: number;
  total: number;
  barColor: string;
  barTopColor: string;
}

export interface AccuracyProgressReport {
  availableWeeks: number[];
  evaluatedMatchCount: number;
  pendingMatchCount: number;
  overallPct: number | null;
  overallHits: number;
  overallTotal: number;
  bars: MarketAccuracyBar[];
}

function makePairKey(home: string, away: string): string {
  return `${home}|${away}`;
}

export function loadPreMatchAiSnapshots(): PreMatchAiSnapshot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AI_TEAM_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PreMatchAiSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function syncPreMatchAiSnapshots(
  targetWeek: number,
  topFiveSummaries: FixtureScanSummary[],
  weeklyMatches: WeeklyMatchEntry[]
): PreMatchAiSnapshot[] {
  const existing = loadPreMatchAiSnapshots();
  if (typeof window === 'undefined') {
    return existing;
  }

  const playedPairs = new Set<string>();
  for (const wm of weeklyMatches) {
    const h = wm.homeAway === 'Home' ? wm.team : wm.opponent;
    const a = wm.homeAway === 'Home' ? wm.opponent : wm.team;
    playedPairs.add(makePairKey(h, a));
  }

  const activePairs = new Set<string>();
  for (const fs of topFiveSummaries) {
    if (fs.prediction.available && fs.suitableMarkets.length > 0) {
      activePairs.add(makePairKey(fs.fixture.homeTeam, fs.fixture.awayTeam));
    }
  }

  const byPair = new Map<string, PreMatchAiSnapshot>();
  let changed = false;

  for (const item of existing) {
    if (!item || !item.pairKey) continue;
    // Remove premature unplayed snapshots for targetWeek if Top 5 is gated or changed
    if (item.week === targetWeek && !playedPairs.has(item.pairKey) && !activePairs.has(item.pairKey)) {
      changed = true;
      continue;
    }
    byPair.set(item.pairKey, item);
  }

  const nowIso = new Date().toISOString();

  for (const fs of topFiveSummaries) {
    if (!fs.prediction.available || fs.suitableMarkets.length === 0) continue;
    const pairKey = makePairKey(fs.fixture.homeTeam, fs.fixture.awayTeam);
    // Lock snapshot once result is entered so post-match form updates never alter pre-match predictions
    if (playedPairs.has(pairKey)) continue;

    const nextEntry: PreMatchAiSnapshot = {
      pairKey,
      week: targetWeek,
      homeTeam: fs.fixture.homeTeam,
      awayTeam: fs.fixture.awayTeam,
      matchDate: fs.fixture.matchDate,
      prediction: fs.prediction,
      suitableMarkets: fs.suitableMarkets.slice(0, 3).map((m) => ({
        marketLabel: m.marketLabel,
        category: m.category,
        probability: m.probability,
      })),
      lockedAt: nowIso,
    };

    const prev = byPair.get(pairKey);
    const prevSig = prev
      ? JSON.stringify({
          w: prev.week,
          h: prev.prediction.homeWinProb,
          d: prev.prediction.drawProb,
          a: prev.prediction.awayWinProb,
          o25: prev.prediction.over25Prob,
          b: prev.prediction.bttsYesProb,
          m: prev.suitableMarkets,
        })
      : '';
    const nextSig = JSON.stringify({
      w: nextEntry.week,
      h: nextEntry.prediction.homeWinProb,
      d: nextEntry.prediction.drawProb,
      a: nextEntry.prediction.awayWinProb,
      o25: nextEntry.prediction.over25Prob,
      b: nextEntry.prediction.bttsYesProb,
      m: nextEntry.suitableMarkets,
    });

    if (prevSig !== nextSig) {
      byPair.set(pairKey, nextEntry);
      changed = true;
    }
  }

  const merged = Array.from(byPair.values());
  if (changed) {
    try {
      window.localStorage.setItem(AI_TEAM_SNAPSHOTS_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage quota error
    }
  }
  return merged;
}

function gradeSuitableMarket(
  marketLabel: string,
  homeTeam: EplTeam,
  awayTeam: EplTeam,
  hg: number,
  ag: number
): boolean | null {
  const total = hg + ag;
  if (marketLabel.startsWith(`${homeTeam} Win`)) return hg > ag;
  if (marketLabel.startsWith(`${awayTeam} Win`)) return ag > hg;
  if (marketLabel.startsWith(`1X (${homeTeam}`)) return hg >= ag;
  if (marketLabel.startsWith(`X2 (Draw or ${awayTeam}`)) return ag >= hg;
  if (marketLabel === `Draw No Bet — ${homeTeam}`) return hg === ag ? null : hg > ag;
  if (marketLabel === `Draw No Bet — ${awayTeam}`) return hg === ag ? null : ag > hg;
  if (marketLabel === 'Over 1.5 Goals') return total >= 2;
  if (marketLabel === 'Over 2.5 Goals') return total >= 3;
  if (marketLabel === 'Under 2.5 Goals') return total <= 2;
  if (marketLabel === 'BTTS Yes') return hg > 0 && ag > 0;
  return null;
}

export function evaluateMarketAccuracy(
  analyses: SavedAnalysis[],
  weeklyMatches: WeeklyMatchEntry[],
  snapshots: PreMatchAiSnapshot[] = [],
  filterWeek: number | 'all' = 'all'
): AccuracyProgressReport {
  const playedByPair = new Map<
    string,
    { week: number; homeTeam: EplTeam; awayTeam: EplTeam; hg: number; ag: number }
  >();

  for (const wm of weeklyMatches) {
    const homeTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
    const awayTeam = wm.homeAway === 'Home' ? wm.opponent : wm.team;
    const hg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
    const ag = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;
    playedByPair.set(makePairKey(homeTeam, awayTeam), {
      week: wm.week,
      homeTeam,
      awayTeam,
      hg,
      ag,
    });
  }

  const snapshotByPair = new Map<string, PreMatchAiSnapshot>();
  for (const snap of snapshots) {
    snapshotByPair.set(snap.pairKey, snap);
  }

  interface EvalEntry {
    pairKey: string;
    homeTeam: EplTeam;
    awayTeam: EplTeam;
    prediction: PoissonPrediction;
    suitableMarkets: PreMatchAiMarketSnapshot[];
  }

  const uniqueEntries = new Map<string, EvalEntry>();

  // Priority 1: Explicitly saved match analyses
  for (const an of analyses) {
    if (!an.prediction?.available) continue;
    const pairKey = makePairKey(an.homeTeam, an.awayTeam);
    const snap = snapshotByPair.get(pairKey);
    uniqueEntries.set(pairKey, {
      pairKey,
      homeTeam: an.homeTeam,
      awayTeam: an.awayTeam,
      prediction: an.prediction,
      suitableMarkets: snap?.suitableMarkets ?? [],
    });
  }

  // Priority 2: Locked pre-match AI Team snapshots not already in SavedAnalysis
  for (const snap of snapshots) {
    if (!snap.prediction?.available) continue;
    if (!uniqueEntries.has(snap.pairKey)) {
      uniqueEntries.set(snap.pairKey, {
        pairKey: snap.pairKey,
        homeTeam: snap.homeTeam,
        awayTeam: snap.awayTeam,
        prediction: snap.prediction,
        suitableMarkets: snap.suitableMarkets,
      });
    }
  }

  const weekSet = new Set<number>();
  let pendingMatchCount = 0;

  const stats = {
    aiPicks: { hits: 0, total: 0 },
    over15: { hits: 0, total: 0 },
    ou25: { hits: 0, total: 0 },
    btts: { hits: 0, total: 0 },
    dc: { hits: 0, total: 0 },
    dnb: { hits: 0, total: 0 },
    result1x2: { hits: 0, total: 0 },
  };

  let evaluatedMatchCount = 0;

  for (const entry of uniqueEntries.values()) {
    const played = playedByPair.get(entry.pairKey);
    if (!played) {
      pendingMatchCount++;
      continue;
    }

    weekSet.add(played.week);
    if (filterWeek !== 'all' && played.week !== filterWeek) {
      continue;
    }

    evaluatedMatchCount++;
    const { hg, ag } = played;
    const totalGoals = hg + ag;
    const p = entry.prediction;

    // 1. AI Picks (Suitable Markets)
    for (const sm of entry.suitableMarkets) {
      const hit = gradeSuitableMarket(sm.marketLabel, entry.homeTeam, entry.awayTeam, hg, ag);
      if (hit !== null) {
        stats.aiPicks.total++;
        if (hit) stats.aiPicks.hits++;
      }
    }

    // 2. Over / Under 1.5
    if (p.over15Prob !== null) {
      stats.over15.total++;
      const predictedOver = p.over15Prob >= 50;
      const hit = predictedOver ? totalGoals >= 2 : totalGoals <= 1;
      if (hit) stats.over15.hits++;
    }

    // 3. Over / Under 2.5
    if (p.over25Prob !== null) {
      stats.ou25.total++;
      const predictedOver = p.over25Prob >= 50;
      const hit = predictedOver ? totalGoals >= 3 : totalGoals <= 2;
      if (hit) stats.ou25.hits++;
    }

    // 4. BTTS (Yes / No)
    if (p.bttsYesProb !== null) {
      stats.btts.total++;
      const predictedYes = p.bttsYesProb >= 50;
      const actualBtts = hg > 0 && ag > 0;
      const hit = predictedYes ? actualBtts : !actualBtts;
      if (hit) stats.btts.hits++;
    }

    // 5. Double Chance (highest of 1X, X2, 12)
    if (p.doubleChance1X !== null && p.doubleChanceX2 !== null && p.doubleChance12 !== null) {
      stats.dc.total++;
      let hit = false;
      if (p.doubleChance1X >= p.doubleChanceX2 && p.doubleChance1X >= p.doubleChance12) {
        hit = hg >= ag;
      } else if (p.doubleChanceX2 >= p.doubleChance1X && p.doubleChanceX2 >= p.doubleChance12) {
        hit = ag >= hg;
      } else {
        hit = hg !== ag;
      }
      if (hit) stats.dc.hits++;
    }

    // 6. Draw No Bet (push on draw)
    if (p.dnbHomeProb !== null && p.dnbAwayProb !== null && hg !== ag) {
      stats.dnb.total++;
      const hit = p.dnbHomeProb >= p.dnbAwayProb ? hg > ag : ag > hg;
      if (hit) stats.dnb.hits++;
    }

    // 7. 1X2 Match Result
    if (p.predictedResult !== 'Insufficient Data') {
      stats.result1x2.total++;
      const actualResult = hg > ag ? 'Home Win' : hg < ag ? 'Away Win' : 'Draw';
      if (p.predictedResult === actualResult) stats.result1x2.hits++;
    }
  }

  const coreBuckets = [
    stats.over15,
    stats.ou25,
    stats.btts,
    stats.dc,
    stats.dnb,
    stats.result1x2,
  ];
  const overallHits = coreBuckets.reduce((s, b) => s + b.hits, 0);
  const overallTotal = coreBuckets.reduce((s, b) => s + b.total, 0);
  const overallPct = overallTotal > 0 ? Math.round((overallHits / overallTotal) * 100) : null;

  const pctOf = (b: { hits: number; total: number }) =>
    b.total > 0 ? Math.round((b.hits / b.total) * 100) : null;

  const bars: MarketAccuracyBar[] = [
    {
      key: 'overall',
      label: 'Overall App',
      pct: overallPct,
      hits: overallHits,
      total: overallTotal,
      barColor: '#2563EB',
      barTopColor: '#60A5FA',
    },
    {
      key: 'aiPicks',
      label: 'AI Picks',
      pct: pctOf(stats.aiPicks),
      hits: stats.aiPicks.hits,
      total: stats.aiPicks.total,
      barColor: '#9333EA',
      barTopColor: '#C084FC',
    },
    {
      key: 'over15',
      label: 'Over 1.5',
      pct: pctOf(stats.over15),
      hits: stats.over15.hits,
      total: stats.over15.total,
      barColor: '#16A34A',
      barTopColor: '#4ADE80',
    },
    {
      key: 'ou25',
      label: 'O/U 2.5',
      pct: pctOf(stats.ou25),
      hits: stats.ou25.hits,
      total: stats.ou25.total,
      barColor: '#DC2626',
      barTopColor: '#F87171',
    },
    {
      key: 'btts',
      label: 'BTTS',
      pct: pctOf(stats.btts),
      hits: stats.btts.hits,
      total: stats.btts.total,
      barColor: '#D97706',
      barTopColor: '#FBBF24',
    },
    {
      key: 'dc',
      label: '1X / X2',
      pct: pctOf(stats.dc),
      hits: stats.dc.hits,
      total: stats.dc.total,
      barColor: '#0D9488',
      barTopColor: '#2DD4BF',
    },
    {
      key: 'dnb',
      label: 'Draw No Bet',
      pct: pctOf(stats.dnb),
      hits: stats.dnb.hits,
      total: stats.dnb.total,
      barColor: '#0284C7',
      barTopColor: '#38BDF8',
    },
    {
      key: 'result1x2',
      label: '1X2 Result',
      pct: pctOf(stats.result1x2),
      hits: stats.result1x2.hits,
      total: stats.result1x2.total,
      barColor: '#64748B',
      barTopColor: '#94A3B8',
    },
  ];

  return {
    availableWeeks: Array.from(weekSet).sort((a, b) => b - a),
    evaluatedMatchCount,
    pendingMatchCount,
    overallPct,
    overallHits,
    overallTotal,
    bars,
  };
}
