import { EPL_TEAMS, type EplTeam } from '../constants/teams';
import type {
  AggregatedTeamProfile,
  ConfidenceLevel,
  EngineFindings,
  MarketAnalysisItem,
  MatchRecord,
  PoissonPrediction,
  TeamPointsEntry,
  UpcomingFixtureEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import { buildTeamProfile } from './aggregator';
import { runFootballAnalysisEngine } from './analyzer';
import { evaluateBettingMarkets } from './markets';
import { calculatePoissonPrediction } from './poisson';

export type PickCategory = 'Team Result' | 'Safe Protection' | 'Goals & BTTS' | 'Corners';
export type RiskTier = 'Low Risk' | 'Moderate Risk' | 'Watch Fatigue';

export interface AiTeamPickCandidate {
  pickId: string;
  fixtureId: string;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  kickoffNote?: string;
  backedTeam: EplTeam | 'Match Total';
  sideLabel: 'Home' | 'Away' | 'Neutral';
  marketLabel: string;
  category: PickCategory;
  probability: number;
  aiScore: number;
  confidence: ConfidenceLevel;
  riskTier: RiskTier;
  reasons: string[];
  cautions: string[];
  homeExpectedGoals: number | null;
  awayExpectedGoals: number | null;
  homeRestDays: number | null;
  awayRestDays: number | null;
  homePosition: number | null;
  awayPosition: number | null;
}

export interface FixtureScanSummary {
  fixture: UpcomingFixtureEntry;
  homeProfile: AggregatedTeamProfile;
  awayProfile: AggregatedTeamProfile;
  prediction: PoissonPrediction;
  findings: EngineFindings;
  bestOverallPick: AiTeamPickCandidate | null;
  bestTeamPick: AiTeamPickCandidate | null;
  bestGoalsPick: AiTeamPickCandidate | null;
  allCandidates: AiTeamPickCandidate[];
  suitableMarkets: AiTeamPickCandidate[];
  restDifference: number | null;
}

export interface TeamPowerIndexEntry {
  team: EplTeam;
  leaguePosition: number | null;
  powerScore: number;
  xgPerMatch: number | null;
  xgaPerMatch: number | null;
  xgdPerMatch: number | null;
  xpts: number | null;
  restDays: number | null;
  ppg: number | null;
  formScore: number | null;
  verdict: 'Peak Form / Back' | 'Solid Value' | 'Mixed / Selective' | 'Avoid / Fade';
}

export interface AiTeamScanResult {
  topRecommendedPicks: AiTeamPickCandidate[];
  bestTeamResultPicks: AiTeamPickCandidate[];
  bestGoalsPicks: AiTeamPickCandidate[];
  fatigueAlertFixtures: FixtureScanSummary[];
  fixtureSummaries: FixtureScanSummary[];
  teamPowerRanking: TeamPowerIndexEntry[];
}

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function perMatch(val: number | null | undefined, sampleSize: number): number | null {
  if (!isNum(val)) return null;
  if (val > 4.5 && sampleSize > 1) {
    return Number((val / sampleSize).toFixed(2));
  }
  return Number(val.toFixed(2));
}

function perMatchShots(val: number | null | undefined, sampleSize: number): number | null {
  if (!isNum(val)) return null;
  if (val > 12 && sampleSize > 1) {
    return Number((val / sampleSize).toFixed(2));
  }
  return Number(val.toFixed(2));
}

function perMatchXpts(val: number | null | undefined, sampleSize: number): number | null {
  if (!isNum(val)) return null;
  if (val > 3.5 && sampleSize > 1) {
    return Number((val / sampleSize).toFixed(2));
  }
  return Number(val.toFixed(2));
}

function formPts(tokens: AggregatedTeamProfile['last5Matches']): number | null {
  if (!tokens) return null;
  const valid = tokens.filter((t): t is 'W' | 'D' | 'L' => t === 'W' || t === 'D' || t === 'L');
  if (valid.length === 0) return null;
  return valid.reduce((sum, t) => sum + (t === 'W' ? 3 : t === 'D' ? 1 : 0), 0);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function scoreMarketCandidate(
  fixture: UpcomingFixtureEntry,
  home: AggregatedTeamProfile,
  away: AggregatedTeamProfile,
  prediction: PoissonPrediction,
  findings: EngineFindings,
  market: MarketAnalysisItem,
  side: 'Home' | 'Away' | 'Neutral',
  category: PickCategory
): AiTeamPickCandidate | null {
  if (market.probability === null || !prediction.available) return null;
  if (market.confidence === 'Low') return null;

  const prob = market.probability;
  // High-conviction probability floors
  if (category === 'Team Result' && prob < 55) return null;
  if (category === 'Safe Protection' && prob < 66) return null;
  if (category === 'Goals & BTTS' && prob < 60) return null;
  if (category === 'Corners' && prob < 60) return null;

  let score = prob;
  const reasons: string[] = [];
  const cautions: string[] = [];

  // 1. Confidence & data completeness
  if (market.confidence === 'High') score += 6;
  else if (market.confidence === 'Moderate') score += 2;

  if (home.completenessPct >= 80 && away.completenessPct >= 80) {
    score += 3;
  }

  const hXg = perMatch(home.xg, home.sampleSize);
  const aXg = perMatch(away.xg, away.sampleSize);
  const hXga = perMatch(home.xga, home.sampleSize);
  const aXga = perMatch(away.xga, away.sampleSize);
  const hNpXg = perMatch(home.npXg, home.sampleSize);
  const aNpXg = perMatch(away.npXg, away.sampleSize);
  const hXpts = perMatchXpts(home.xpts, home.sampleSize);
  const aXpts = perMatchXpts(away.xpts, away.sampleSize);
  const hSot = perMatchShots(home.shotsOnTarget, home.sampleSize);
  const aSot = perMatchShots(away.shotsOnTarget, away.sampleSize);
  const hSota = perMatchShots(home.shotsOnTargetAgainst, home.sampleSize);
  const aSota = perMatchShots(away.shotsOnTargetAgainst, away.sampleSize);
  const hBcc = perMatch(home.bigChancesCreated, home.sampleSize);
  const aBcc = perMatch(away.bigChancesCreated, away.sampleSize);
  const hForm = formPts(home.last5Matches);
  const aForm = formPts(away.last5Matches);

  const backedTeam: EplTeam | 'Match Total' =
    side === 'Home' ? home.team : side === 'Away' ? away.team : 'Match Total';

  if (side === 'Home' || side === 'Away') {
    const backed = side === 'Home' ? home : away;
    const opp = side === 'Home' ? away : home;
    const bXg = side === 'Home' ? hXg : aXg;
    const oXg = side === 'Home' ? aXg : hXg;
    const bXga = side === 'Home' ? hXga : aXga;
    const oXga = side === 'Home' ? aXga : hXga;
    const bNpXg = side === 'Home' ? hNpXg : aNpXg;
    const oNpXg = side === 'Home' ? aNpXg : hNpXg;
    const bXpts = side === 'Home' ? hXpts : aXpts;
    const oXpts = side === 'Home' ? aXpts : hXpts;
    const bSot = side === 'Home' ? hSot : aSot;
    const oSot = side === 'Home' ? aSot : hSot;
    const bSota = side === 'Home' ? hSota : aSota;
    const oSota = side === 'Home' ? aSota : hSota;
    const bBcc = side === 'Home' ? hBcc : aBcc;
    const oBcc = side === 'Home' ? aBcc : hBcc;
    const bForm = side === 'Home' ? hForm : aForm;
    const oForm = side === 'Home' ? aForm : hForm;

    // Poisson projected xG margin
    if (prediction.homeExpectedGoals !== null && prediction.awayExpectedGoals !== null) {
      const bProj = side === 'Home' ? prediction.homeExpectedGoals : prediction.awayExpectedGoals;
      const oProj = side === 'Home' ? prediction.awayExpectedGoals : prediction.homeExpectedGoals;
      if (bProj - oProj >= 0.45) {
        score += 4;
        reasons.push(`Projected xG edge: ${bProj} vs ${oProj}`);
      }
    }

    // Underlying xGD (xG - xGA)
    if (bXg !== null && oXg !== null && bXga !== null && oXga !== null) {
      const bXgd = bXg - bXga;
      const oXgd = oXg - oXga;
      if (bXgd - oXgd >= 0.4) {
        score += 4.5;
        reasons.push(`xGD edge: ${(bXgd >= 0 ? '+' : '') + bXgd.toFixed(2)} vs ${(oXgd >= 0 ? '+' : '') + oXgd.toFixed(2)}`);
      } else if (oXgd > bXgd + 0.25) {
        score -= 4;
        cautions.push(`${opp.team} holds better underlying xGD`);
      }
    }

    // Open-play NP-xG
    if (bNpXg !== null && oNpXg !== null && bNpXg - oNpXg >= 0.25) {
      score += 2;
      reasons.push(`NP-xG: ${bNpXg.toFixed(2)} vs ${oNpXg.toFixed(2)}`);
    }

    // xPTS per match edge
    if (bXpts !== null && oXpts !== null) {
      if (bXpts - oXpts >= 0.35) {
        score += 3;
        reasons.push(`xPTS/M: ${bXpts.toFixed(2)} vs ${oXpts.toFixed(2)}`);
      } else if (oXpts - bXpts >= 0.3) {
        score -= 3;
      }
    }

    // SOT + SOTA shot dominance
    if (bSot !== null && oSot !== null && bSot - oSot >= 0.8) {
      score += 2;
    }
    if (bSota !== null && oSota !== null && oSota - bSota >= 0.8) {
      score += 2;
    }

    // Big Chances Created & GK Save %
    if (bBcc !== null && oBcc !== null && bBcc - oBcc >= 0.5) {
      score += 1.5;
    }
    if (isNum(backed.gkSavePct) && isNum(opp.gkSavePct) && backed.gkSavePct - opp.gkSavePct >= 5) {
      score += 1.5;
    }

    // Venue split agreement
    if (
      isNum(backed.goalsScoredVenue) &&
      isNum(backed.goalsConcededVenue) &&
      isNum(opp.goalsScoredVenue) &&
      isNum(opp.goalsConcededVenue)
    ) {
      const bVenueNet = backed.goalsScoredVenue - backed.goalsConcededVenue;
      const oVenueNet = opp.goalsScoredVenue - opp.goalsConcededVenue;
      if (bVenueNet - oVenueNet >= 0.5) {
        score += 2.5;
      } else if (oVenueNet > bVenueNet + 0.3) {
        score -= 3;
      }
    }

    // Recent form
    if (bForm !== null && oForm !== null) {
      if (bForm - oForm >= 3) {
        score += 2.5;
        reasons.push(`Form: ${bForm} vs ${oForm} pts`);
      } else if (oForm - bForm >= 4) {
        score -= 4;
        cautions.push(`${opp.team} stronger last-5 form`);
      }
    }

    // Strict Rest / Midweek Fatigue Penalty & Advantage
    if (isNum(backed.restDays) && isNum(opp.restDays)) {
      const restDiff = backed.restDays - opp.restDays;
      if (backed.restDays <= 2 && restDiff <= -3) {
        score -= 13;
        cautions.push(`Severe fatigue risk (${backed.restDays}d vs ${opp.restDays}d rest)`);
      } else if (backed.restDays <= 2 && restDiff < 0) {
        score -= 8;
        cautions.push(`Short recovery (${backed.restDays}d vs ${opp.restDays}d)`);
      } else if (backed.restDays <= 3 && restDiff <= -3) {
        score -= 5;
        cautions.push(`Midweek rest deficit (${backed.restDays}d vs ${opp.restDays}d)`);
      } else if (restDiff >= 2) {
        score += 3.5;
        reasons.push(`Rest edge: ${backed.restDays}d vs ${opp.restDays}d`);
      } else if (opp.restDays <= 2) {
        score += 2.5;
        reasons.push(`${opp.team} on ${opp.restDays}d rest`);
      }
    }

    // Statistical contradiction / regression checks
    for (const note of findings.statisticalContradictions) {
      if (note.startsWith(backed.team) && note.includes('regression')) {
        score -= 3.5;
      }
    }

    // Balance Safe Protection vs Straight Win / DNB
    if (category === 'Team Result') {
      score += 3;
    } else if (category === 'Safe Protection') {
      score -= 6;
    }
  } else {
    // Goals / BTTS / Corners
    if (prediction.totalExpectedGoals !== null && category === 'Goals & BTTS') {
      reasons.push(`Proj total xG: ${prediction.totalExpectedGoals}`);
      if (market.market === 'Over 1.5 Goals' && prediction.totalExpectedGoals >= 2.85) {
        score += 3;
      }
      if (market.market === 'Over 2.5 Goals' && prediction.totalExpectedGoals >= 3.0) {
        score += 4;
      }
    }

    if (market.market.includes('Over') && isNum(home.over25Pct) && isNum(away.over25Pct)) {
      const avgO25 = (home.over25Pct + away.over25Pct) / 2;
      if (avgO25 >= 62) {
        score += 3.5;
        reasons.push(`O2.5 rate ${Math.round(avgO25)}%`);
      }
    }

    if (market.market === 'BTTS Yes' && isNum(home.bttsPct) && isNum(away.bttsPct)) {
      const avgBtts = (home.bttsPct + away.bttsPct) / 2;
      if (avgBtts >= 60) {
        score += 3.5;
        reasons.push(`BTTS rate ${Math.round(avgBtts)}%`);
      }
    }

    if (category === 'Corners' && prediction.expectedTotalCorners !== null) {
      reasons.push(`Proj corners: ${prediction.expectedTotalCorners}`);
    }

    // Avoid letting generic Over 1.5 Goals outscore strong team bets unless total xG is genuinely explosive
    if (market.market === 'Over 1.5 Goals') {
      score -= 5;
    } else {
      score -= 2;
    }
  }

  if (reasons.length === 0 && market.supportingStats.length > 0) {
    reasons.push(...market.supportingStats.slice(0, 2));
  }

  const finalScore = Math.round(clamp(score, 0, 99));

  const riskTier: RiskTier =
    cautions.some((c) => c.includes('fatigue') || c.includes('recovery') || c.includes('deficit'))
      ? 'Watch Fatigue'
      : prob >= 66 && market.confidence === 'High' && cautions.length === 0
        ? 'Low Risk'
        : 'Moderate Risk';

  return {
    pickId: `${fixture.id}_${market.market}`,
    fixtureId: fixture.id,
    homeTeam: home.team,
    awayTeam: away.team,
    matchDate: fixture.matchDate,
    kickoffNote: fixture.kickoffNote,
    backedTeam,
    sideLabel: side,
    marketLabel: market.market,
    category,
    probability: prob,
    aiScore: finalScore,
    confidence: market.confidence,
    riskTier,
    reasons: reasons.slice(0, 4),
    cautions: cautions.slice(0, 2),
    homeExpectedGoals: prediction.homeExpectedGoals,
    awayExpectedGoals: prediction.awayExpectedGoals,
    homeRestDays: home.restDays,
    awayRestDays: away.restDays,
    homePosition: home.leaguePosition,
    awayPosition: away.leaguePosition,
  };
}

export function scanUpcomingWeekForAiTeam(
  fixtures: UpcomingFixtureEntry[],
  records: MatchRecord[],
  standings: TeamPointsEntry[],
  weeklyMatches: WeeklyMatchEntry[]
): AiTeamScanResult {
  const fixtureSummaries: FixtureScanSummary[] = [];
  const allTeamResultPicks: AiTeamPickCandidate[] = [];
  const allGoalsPicks: AiTeamPickCandidate[] = [];

  for (const fixture of fixtures) {
    if (!fixture.homeTeam || !fixture.awayTeam || fixture.homeTeam === fixture.awayTeam) continue;

    const homeProfile = buildTeamProfile(
      fixture.homeTeam,
      'Home',
      fixture.matchDate,
      fixture.awayTeam,
      records,
      standings,
      weeklyMatches
    );
    const awayProfile = buildTeamProfile(
      fixture.awayTeam,
      'Away',
      fixture.matchDate,
      fixture.homeTeam,
      records,
      standings,
      weeklyMatches
    );

    const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
    const findings = runFootballAnalysisEngine(homeProfile, awayProfile, prediction);
    const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

    const candidateConfigs: Array<{
      matcher: (m: MarketAnalysisItem) => boolean;
      side: 'Home' | 'Away' | 'Neutral';
      category: PickCategory;
    }> = [
      {
        matcher: (m) => m.group === 'Match Result' && m.market.startsWith(`${homeProfile.team} Win`),
        side: 'Home',
        category: 'Team Result',
      },
      {
        matcher: (m) => m.group === 'Match Result' && m.market.startsWith(`${awayProfile.team} Win`),
        side: 'Away',
        category: 'Team Result',
      },
      {
        matcher: (m) => m.market === `Draw No Bet — ${homeProfile.team}`,
        side: 'Home',
        category: 'Safe Protection',
      },
      {
        matcher: (m) => m.market === `Draw No Bet — ${awayProfile.team}`,
        side: 'Away',
        category: 'Safe Protection',
      },
      {
        matcher: (m) => m.market.startsWith(`1X (${homeProfile.team}`),
        side: 'Home',
        category: 'Safe Protection',
      },
      {
        matcher: (m) => m.market.startsWith(`X2 (Draw or ${awayProfile.team}`),
        side: 'Away',
        category: 'Safe Protection',
      },
      {
        matcher: (m) => m.market === 'Over 1.5 Goals',
        side: 'Neutral',
        category: 'Goals & BTTS',
      },
      {
        matcher: (m) => m.market === 'Over 2.5 Goals',
        side: 'Neutral',
        category: 'Goals & BTTS',
      },
      {
        matcher: (m) => m.market === 'Under 2.5 Goals',
        side: 'Neutral',
        category: 'Goals & BTTS',
      },
      {
        matcher: (m) => m.market === 'BTTS Yes',
        side: 'Neutral',
        category: 'Goals & BTTS',
      },
      {
        matcher: (m) => m.market === 'Total Corners Over 9.5',
        side: 'Neutral',
        category: 'Corners',
      },
    ];

    const candidates: AiTeamPickCandidate[] = [];
    for (const cfg of candidateConfigs) {
      const m = markets.find(cfg.matcher);
      if (!m) continue;
      const scored = scoreMarketCandidate(
        fixture,
        homeProfile,
        awayProfile,
        prediction,
        findings,
        m,
        cfg.side,
        cfg.category
      );
      if (scored) candidates.push(scored);
    }

    candidates.sort((a, b) => b.aiScore - a.aiScore || b.probability - a.probability);

    const bestOverallPick = candidates[0] ?? null;
    const bestTeamPick =
      candidates.find((c) => c.category === 'Team Result' || c.category === 'Safe Protection') ??
      null;
    const bestGoalsPick =
      candidates.find((c) => c.category === 'Goals & BTTS' || c.category === 'Corners') ?? null;

    // Build clean top-3 suitable markets per fixture:
    // If primary edge is a Team side, show top Team markets + optionally 1 Goals/Corners if strong,
    // all ordered cleanly by probability descending.
    const teamCandidates = candidates.filter(
      (c) => c.category === 'Team Result' || c.category === 'Safe Protection'
    );
    const neutralCandidates = candidates.filter(
      (c) => c.category === 'Goals & BTTS' || c.category === 'Corners'
    );

    let suitableMarkets: AiTeamPickCandidate[];
    if (bestOverallPick && bestOverallPick.sideLabel !== 'Neutral' && teamCandidates.length >= 2) {
      const topNeutral = neutralCandidates.find((c) => c.probability >= 65);
      suitableMarkets = [
        ...teamCandidates.slice(0, topNeutral ? 2 : 3),
        ...(topNeutral ? [topNeutral] : []),
      ];
    } else {
      suitableMarkets = candidates.slice(0, 3);
    }
    suitableMarkets.sort((a, b) => b.probability - a.probability);

    if (bestTeamPick) allTeamResultPicks.push(bestTeamPick);
    if (bestGoalsPick) allGoalsPicks.push(bestGoalsPick);

    const restDifference =
      isNum(homeProfile.restDays) && isNum(awayProfile.restDays)
        ? homeProfile.restDays - awayProfile.restDays
        : null;

    fixtureSummaries.push({
      fixture,
      homeProfile,
      awayProfile,
      prediction,
      findings,
      bestOverallPick,
      bestTeamPick,
      bestGoalsPick,
      allCandidates: candidates,
      suitableMarkets,
      restDifference,
    });
  }

  const topRecommendedPicks = fixtureSummaries
    .map((fs) => fs.bestOverallPick)
    .filter((p): p is AiTeamPickCandidate => p !== null)
    .sort((a, b) => b.aiScore - a.aiScore || b.probability - a.probability);

  allTeamResultPicks.sort((a, b) => b.aiScore - a.aiScore || b.probability - a.probability);
  allGoalsPicks.sort((a, b) => b.aiScore - a.aiScore || b.probability - a.probability);

  const fatigueAlertFixtures = fixtureSummaries
    .filter(
      (fs) =>
        (fs.restDifference !== null && Math.abs(fs.restDifference) >= 3) ||
        (isNum(fs.homeProfile.restDays) && fs.homeProfile.restDays <= 2) ||
        (isNum(fs.awayProfile.restDays) && fs.awayProfile.restDays <= 2)
    )
    .sort((a, b) => Math.abs(b.restDifference ?? 0) - Math.abs(a.restDifference ?? 0));

  const teamPowerRanking: TeamPowerIndexEntry[] = EPL_TEAMS.map((team) => {
    const profile = buildTeamProfile(team, 'Home', '', team, records, standings, weeklyMatches);
    const xg = perMatch(profile.xg, profile.sampleSize);
    const xga = perMatch(profile.xga, profile.sampleSize);
    const xgd = xg !== null && xga !== null ? Number((xg - xga).toFixed(2)) : null;
    const fPts = formPts(profile.last5Matches);

    let power = 50;
    if (xgd !== null) power += xgd * 18;
    if (isNum(profile.pointsPerGame)) power += (profile.pointsPerGame - 1.35) * 14;
    if (fPts !== null) power += (fPts - 7.5) * 1.4;
    if (isNum(profile.restDays)) {
      if (profile.restDays >= 6) power += 3;
      else if (profile.restDays <= 2) power -= 5;
      else if (profile.restDays <= 3) power -= 2;
    }
    const powerScore = Math.round(clamp(power, 15, 98));

    const verdict: TeamPowerIndexEntry['verdict'] =
      powerScore >= 72
        ? 'Peak Form / Back'
        : powerScore >= 58
          ? 'Solid Value'
          : powerScore >= 44
            ? 'Mixed / Selective'
            : 'Avoid / Fade';

    return {
      team,
      leaguePosition: profile.leaguePosition,
      powerScore,
      xgPerMatch: xg,
      xgaPerMatch: xga,
      xgdPerMatch: xgd,
      xpts: profile.xpts,
      restDays: profile.restDays,
      ppg: profile.pointsPerGame,
      formScore: fPts,
      verdict,
    };
  }).sort((a, b) => b.powerScore - a.powerScore);

  return {
    topRecommendedPicks,
    bestTeamResultPicks: allTeamResultPicks,
    bestGoalsPicks: allGoalsPicks,
    fatigueAlertFixtures,
    fixtureSummaries,
    teamPowerRanking,
  };
}
