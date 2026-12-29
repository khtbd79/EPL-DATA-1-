import type {
  AggregatedTeamProfile,
  ConfidenceLevel,
  FormToken,
  OpponentStrength,
  PoissonPrediction,
  ScorelineProbability,
} from '../types/epl';

function factorial(n: number): number {
  if (n <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function perMatchRate(val: number | null | undefined, sampleSize: number): number | null {
  if (!isNum(val)) return null;
  if (val > 4.5 && sampleSize > 1) {
    return val / sampleSize;
  }
  return val;
}

function resolveNormalizedSplitRate(
  homeVal: number | null | undefined,
  awayVal: number | null | undefined,
  overallVal: number | null,
  isAway: boolean,
  homeSample: number,
  awaySample: number
): number | null {
  const rawVenue = isAway ? awayVal : homeVal;
  if (!isNum(rawVenue)) return null;

  const targetSample = (isAway ? awaySample : homeSample) || 1;
  const venuePerMatch = perMatchRate(rawVenue, targetSample);
  if (!isNum(venuePerMatch)) return null;

  // Normalize venue ratio onto the overall baseline when both splits and overall exist.
  // Identical when same provider; removes cross-provider inflation/deflation when mixed.
  if (isNum(homeVal) && isNum(awayVal) && isNum(overallVal) && overallVal > 0) {
    const hRate = perMatchRate(homeVal, homeSample || targetSample);
    const aRate = perMatchRate(awayVal, awaySample || targetSample);
    if (isNum(hRate) && isNum(aRate)) {
      const hasSplitCounts = homeSample > 0 && awaySample > 0;
      const splitMean = hasSplitCounts
        ? (hRate * homeSample + aRate * awaySample) / (homeSample + awaySample)
        : (hRate + aRate) / 2;
      if (splitMean > 0) {
        const ratio = Math.min(1.45, Math.max(0.65, venuePerMatch / splitMean));
        return overallVal * ratio;
      }
    }
  }

  return venuePerMatch;
}

function blendAttackRate(
  profile: AggregatedTeamProfile,
  isAway: boolean
): { rate: number | null; usedVenue: boolean } {
  const venueSample = (isAway ? profile.awaySampleSize : profile.homeSampleSize) || profile.sampleSize;
  const xgPerMatch = perMatchRate(profile.xg, profile.sampleSize);
  const npXgPerMatch = perMatchRate(profile.npXg, profile.sampleSize);
  const effectiveXg =
    isNum(xgPerMatch) && isNum(npXgPerMatch)
      ? xgPerMatch * 0.75 + npXgPerMatch * 0.25
      : xgPerMatch;

  const normalizedSplitXg = resolveNormalizedSplitRate(
    profile.homeXG,
    profile.awayXG,
    xgPerMatch,
    isAway,
    profile.homeSampleSize,
    profile.awaySampleSize
  );
  const xgV = isNum(normalizedSplitXg)
    ? normalizedSplitXg
    : perMatchRate(profile.xgVenue, venueSample);
  const venueRate =
    isNum(xgV) && isNum(profile.goalsScoredVenue)
      ? xgV * 0.6 + profile.goalsScoredVenue * 0.4
      : isNum(xgV)
        ? xgV
        : isNum(profile.goalsScoredVenue)
          ? profile.goalsScoredVenue
          : null;

  const overallRate =
    isNum(effectiveXg) && isNum(profile.goalsScored)
      ? effectiveXg * 0.6 + profile.goalsScored * 0.4
      : isNum(effectiveXg)
        ? effectiveXg
        : isNum(profile.goalsScored)
          ? profile.goalsScored
          : null;

  if (venueRate !== null && overallRate !== null) {
    const venueWeight = isNum(xgV) ? (venueSample > 10 ? 0.55 : 0.45) : 0.35;
    return {
      rate: venueRate * venueWeight + overallRate * (1 - venueWeight),
      usedVenue: true,
    };
  }
  if (overallRate !== null) {
    return { rate: overallRate, usedVenue: false };
  }
  return { rate: null, usedVenue: false };
}

function blendDefenseRate(
  profile: AggregatedTeamProfile,
  isAway: boolean
): { rate: number | null; usedVenue: boolean } {
  const venueSample = (isAway ? profile.awaySampleSize : profile.homeSampleSize) || profile.sampleSize;
  const xgaPerMatch = perMatchRate(profile.xga, profile.sampleSize);
  const normalizedSplitXga = resolveNormalizedSplitRate(
    profile.homeXGA,
    profile.awayXGA,
    xgaPerMatch,
    isAway,
    profile.homeSampleSize,
    profile.awaySampleSize
  );
  const xgaV = isNum(normalizedSplitXga)
    ? normalizedSplitXga
    : perMatchRate(profile.xgaVenue, venueSample);
  const venueRate =
    isNum(xgaV) && isNum(profile.goalsConcededVenue)
      ? xgaV * 0.6 + profile.goalsConcededVenue * 0.4
      : isNum(xgaV)
        ? xgaV
        : isNum(profile.goalsConcededVenue)
          ? profile.goalsConcededVenue
          : null;

  const overallRate =
    isNum(xgaPerMatch) && isNum(profile.goalsConceded)
      ? xgaPerMatch * 0.6 + profile.goalsConceded * 0.4
      : isNum(xgaPerMatch)
        ? xgaPerMatch
        : isNum(profile.goalsConceded)
          ? profile.goalsConceded
          : null;

  if (venueRate !== null && overallRate !== null) {
    const venueWeight = isNum(xgaV) ? (venueSample > 10 ? 0.55 : 0.45) : 0.35;
    return {
      rate: venueRate * venueWeight + overallRate * (1 - venueWeight),
      usedVenue: true,
    };
  }
  if (overallRate !== null) {
    return { rate: overallRate, usedVenue: false };
  }
  return { rate: null, usedVenue: false };
}

function formPointsAverage(tokens: [FormToken, FormToken, FormToken, FormToken, FormToken] | null): number | null {
  if (!tokens) return null;
  const valid = tokens.filter((t): t is 'W' | 'D' | 'L' => t === 'W' || t === 'D' || t === 'L');
  if (valid.length === 0) return null;
  const pts = valid.reduce((sum, t) => sum + (t === 'W' ? 3 : t === 'D' ? 1 : 0), 0);
  return pts / valid.length;
}

function opponentStrengthMultiplier(strength: OpponentStrength | null): number {
  if (strength === 'Strong') return 0.92;
  if (strength === 'Weak') return 1.08;
  return 1.0;
}

function roundPct(p: number): number {
  return Number((p * 100).toFixed(1));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getFormationTacticalFactors(formation: string | null): { attack: number; defense: number } {
  if (!formation) return { attack: 1.0, defense: 1.0 };
  const parts = formation
    .trim()
    .split('-')
    .map((p) => Number(p))
    .filter((n) => !Number.isNaN(n) && n > 0);
  if (parts.length < 3) return { attack: 1.0, defense: 1.0 };

  const defenders = parts[0];
  const midfielders = parts.slice(1, -1).reduce((a, b) => a + b, 0);
  const forwards = parts[parts.length - 1];

  let attack = 1.0;
  let defense = 1.0;

  // Back-5 systems prioritize compact low/mid-block protection
  if (defenders >= 5) {
    defense *= 0.95;
    attack *= 0.96;
  } else if (defenders === 3) {
    // Wingback back-3 setups stretch wide and push higher up
    attack *= 1.03;
    defense *= 1.02;
  }

  // Front-3 or dual-10 shapes increase chance creation & box presence
  if (forwards >= 3) {
    attack *= 1.04;
    defense *= 1.02;
  } else if (forwards === 1 && midfielders >= 5) {
    // 5-midfield setups like 4-5-1 / 4-1-4-1 tighten central progression
    defense *= 0.97;
    attack *= 0.97;
  }

  return {
    attack: clamp(attack, 0.94, 1.06),
    defense: clamp(defense, 0.94, 1.06),
  };
}

export function calculatePoissonPrediction(
  home: AggregatedTeamProfile,
  away: AggregatedTeamProfile
): PoissonPrediction {
  const limitedReasons: string[] = [];

  const homeAtk = blendAttackRate(home, false);
  const homeDef = blendDefenseRate(home, false);
  const awayAtk = blendAttackRate(away, true);
  const awayDef = blendDefenseRate(away, true);

  if (home.sampleSize === 0) {
    limitedReasons.push(`No entered match records found for ${home.team}.`);
  }
  if (away.sampleSize === 0) {
    limitedReasons.push(`No entered match records found for ${away.team}.`);
  }
  if (homeAtk.rate === null) {
    limitedReasons.push(`Missing ${home.team} attacking scoring data (xG or Goals Scored).`);
  }
  if (homeDef.rate === null) {
    limitedReasons.push(`Missing ${home.team} defensive data (xGA or Goals Conceded).`);
  }
  if (awayAtk.rate === null) {
    limitedReasons.push(`Missing ${away.team} attacking scoring data (xG or Goals Scored).`);
  }
  if (awayDef.rate === null) {
    limitedReasons.push(`Missing ${away.team} defensive data (xGA or Goals Conceded).`);
  }

  const smallSampleWarning = home.sampleSize < 3 || away.sampleSize < 3;

  // Data completeness component (0 - 100)
  const dataCompleteness = Math.round((home.completenessPct + away.completenessPct) / 2);

  // Sample adequacy component (0 - 100)
  const minSamples = Math.min(home.sampleSize, away.sampleSize);
  const avgSamples = (home.sampleSize + away.sampleSize) / 2;
  const sampleAdequacy = Math.round(clamp((minSamples / 5) * 60 + (avgSamples / 6) * 40, 0, 100));

  // Statistical consistency component (0 - 100)
  let consistencyScore = 70;
  let consistencyChecks = 0;
  let consistencyPenalties = 0;

  for (const team of [home, away]) {
    if (isNum(team.xg) && isNum(team.goalsScored)) {
      consistencyChecks++;
      const diff = Math.abs(team.xg - team.goalsScored);
      if (diff > 0.75) consistencyPenalties += 18;
      else if (diff > 0.4) consistencyPenalties += 8;
    }
    if (isNum(team.xga) && isNum(team.goalsConceded)) {
      consistencyChecks++;
      const diff = Math.abs(team.xga - team.goalsConceded);
      if (diff > 0.75) consistencyPenalties += 18;
      else if (diff > 0.4) consistencyPenalties += 8;
    }
    const fAvg = formPointsAverage(team.last5Matches);
    if (fAvg !== null && isNum(team.pointsPerGame)) {
      consistencyChecks++;
      if (Math.abs(fAvg - team.pointsPerGame) > 0.9) consistencyPenalties += 14;
    }
  }
  if (consistencyChecks === 0) {
    consistencyScore = 30;
  } else {
    consistencyScore = clamp(90 - consistencyPenalties, 20, 95);
  }

  const canRunModel =
    homeAtk.rate !== null &&
    homeDef.rate !== null &&
    awayAtk.rate !== null &&
    awayDef.rate !== null;

  if (!canRunModel) {
    const confidenceScore = Math.round(dataCompleteness * 0.5 + sampleAdequacy * 0.5);
    return {
      available: false,
      limitedReasons,
      smallSampleWarning,
      homeExpectedGoals: null,
      awayExpectedGoals: null,
      totalExpectedGoals: null,
      homeWinProb: null,
      drawProb: null,
      awayWinProb: null,
      doubleChance1X: null,
      doubleChanceX2: null,
      doubleChance12: null,
      over05Prob: null,
      over15Prob: null,
      over25Prob: null,
      over35Prob: null,
      under15Prob: null,
      under25Prob: null,
      under35Prob: null,
      bttsYesProb: null,
      bttsNoProb: null,
      htAvailable: false,
      htHomeWinProb: null,
      htDrawProb: null,
      htAwayWinProb: null,
      htOver05Prob: null,
      htOver15Prob: null,
      cornersAvailable: false,
      expectedHomeCorners: null,
      expectedAwayCorners: null,
      expectedTotalCorners: null,
      cornersOver95Prob: null,
      cornersUnder95Prob: null,
      cardsAvailable: false,
      expectedHomeCards: null,
      expectedAwayCards: null,
      expectedTotalCards: null,
      cardsOver35Prob: null,
      cardsUnder45Prob: null,
      homeToScoreProb: null,
      awayToScoreProb: null,
      homeCleanSheetProb: null,
      awayCleanSheetProb: null,
      dnbHomeProb: null,
      dnbAwayProb: null,
      topScorelines: [],
      predictedResult: 'Insufficient Data',
      confidence: 'Low',
      confidenceScore,
      confidenceBreakdown: {
        dataCompleteness,
        sampleAdequacy,
        statisticalConsistency: consistencyScore,
        evidenceStrength: 0,
      },
    };
  }

  // Compute expected goals lambdas using entered attacking & defensive rates
  let lambdaHome = (homeAtk.rate! + awayDef.rate!) / 2;
  let lambdaAway = (awayAtk.rate! + homeDef.rate!) / 2;

  // Apply gentle home venue adjustment only if venue-split stats were not available
  if (!homeAtk.usedVenue && !awayDef.usedVenue) {
    lambdaHome *= 1.06;
  }
  if (!awayAtk.usedVenue && !homeDef.usedVenue) {
    lambdaAway *= 0.94;
  }

  // Recent form modifier (centered around 1.5 PPG, capped +/- 7%)
  const homeForm = formPointsAverage(home.last5Matches);
  const awayForm = formPointsAverage(away.last5Matches);
  if (homeForm !== null) {
    lambdaHome *= clamp(1 + (homeForm - 1.5) * 0.04, 0.93, 1.07);
  }
  if (awayForm !== null) {
    lambdaAway *= clamp(1 + (awayForm - 1.5) * 0.04, 0.93, 1.07);
  }

  // Opponent strength modifier if manually tagged
  lambdaHome *= opponentStrengthMultiplier(home.opponentStrength);
  lambdaAway *= opponentStrengthMultiplier(away.opponentStrength);

  // Rest days fatigue adjustment if entered
  if (isNum(home.restDays) && home.restDays <= 3) lambdaHome *= 0.96;
  if (isNum(away.restDays) && away.restDays <= 3) lambdaAway *= 0.96;

  // Tactical formation shape adjustment when match formations are entered
  const homeTactical = getFormationTacticalFactors(home.formation);
  const awayTactical = getFormationTacticalFactors(away.formation);
  lambdaHome *= clamp(homeTactical.attack * awayTactical.defense, 0.92, 1.08);
  lambdaAway *= clamp(awayTactical.attack * homeTactical.defense, 0.92, 1.08);

  // Goalkeeper shot-stopping adjustment: use PSxG-GA if entered, else fall back cleanly to GK Save % (baseline 69%)
  if (isNum(away.gkPsxgGa)) {
    lambdaHome *= clamp(1 - away.gkPsxgGa * 0.012, 0.94, 1.06);
  } else if (isNum(away.gkSavePct)) {
    lambdaHome *= clamp(1 - (away.gkSavePct - 69) * 0.003, 0.95, 1.05);
  }
  if (isNum(home.gkPsxgGa)) {
    lambdaAway *= clamp(1 - home.gkPsxgGa * 0.012, 0.94, 1.06);
  } else if (isNum(home.gkSavePct)) {
    lambdaAway *= clamp(1 - (home.gkSavePct - 69) * 0.003, 0.95, 1.05);
  }

  // Defensive shot-on-target suppression (SOTA vs EPL avg ~4.3/match)
  if (isNum(away.shotsOnTargetAgainst)) {
    lambdaHome *= clamp(1 + (away.shotsOnTargetAgainst - 4.3) * 0.012, 0.96, 1.04);
  }
  if (isNum(home.shotsOnTargetAgainst)) {
    lambdaAway *= clamp(1 + (home.shotsOnTargetAgainst - 4.3) * 0.012, 0.96, 1.04);
  }

  // Shot placement & finishing accuracy: prioritize xGOT vs xG if entered, else Shots on Target (SOT) + Accuracy (SOT/Shots)
  if (isNum(home.xgot) && isNum(home.xg)) {
    lambdaHome *= clamp(1 + (home.xgot - home.xg) * 0.12, 0.94, 1.06);
  } else if (isNum(home.shotsOnTarget)) {
    const sotFactor = clamp(1 + (home.shotsOnTarget - 4.3) * 0.014, 0.96, 1.04);
    const accFactor =
      isNum(home.shots) && home.shots > 0
        ? clamp(1 + (home.shotsOnTarget / home.shots - 0.335) * 0.3, 0.96, 1.04)
        : 1.0;
    lambdaHome *= clamp(sotFactor * accFactor, 0.94, 1.06);
  }

  if (isNum(away.xgot) && isNum(away.xg)) {
    lambdaAway *= clamp(1 + (away.xgot - away.xg) * 0.12, 0.94, 1.06);
  } else if (isNum(away.shotsOnTarget)) {
    const sotFactor = clamp(1 + (away.shotsOnTarget - 4.3) * 0.014, 0.96, 1.04);
    const accFactor =
      isNum(away.shots) && away.shots > 0
        ? clamp(1 + (away.shotsOnTarget / away.shots - 0.335) * 0.3, 0.96, 1.04)
        : 1.0;
    lambdaAway *= clamp(sotFactor * accFactor, 0.94, 1.06);
  }

  // Big-chance wastefulness drag when BCM is high relative to BCC
  if (
    isNum(home.bigChancesMissed) &&
    isNum(home.bigChancesCreated) &&
    home.bigChancesCreated > 0 &&
    home.bigChancesMissed >= 1.2 &&
    home.bigChancesMissed / home.bigChancesCreated >= 0.75
  ) {
    lambdaHome *= 0.97;
  }
  if (
    isNum(away.bigChancesMissed) &&
    isNum(away.bigChancesCreated) &&
    away.bigChancesCreated > 0 &&
    away.bigChancesMissed >= 1.2 &&
    away.bigChancesMissed / away.bigChancesCreated >= 0.75
  ) {
    lambdaAway *= 0.97;
  }

  // Set-piece threat subtle dead-ball uplift
  if (isNum(home.setPieceGoals) && home.setPieceGoals > 0) {
    lambdaHome *= clamp(1 + home.setPieceGoals * 0.004, 1.0, 1.04);
  }
  if (isNum(away.setPieceGoals) && away.setPieceGoals > 0) {
    lambdaAway *= clamp(1 + away.setPieceGoals * 0.004, 1.0, 1.04);
  }

  lambdaHome = Number(clamp(lambdaHome, 0.25, 4.2).toFixed(2));
  lambdaAway = Number(clamp(lambdaAway, 0.25, 4.2).toFixed(2));
  const totalExpectedGoals = Number((lambdaHome + lambdaAway).toFixed(2));

  // Build 9x9 Poisson scoreline probability matrix (0..8 goals)
  const MAX_GOALS = 8;
  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let under05 = 0;
  let under15 = 0;
  let under25 = 0;
  let under35 = 0;
  let bttsYes = 0;
  let homeCleanSheet = 0;
  let awayCleanSheet = 0;
  const scorelines: ScorelineProbability[] = [];

  for (let h = 0; h <= MAX_GOALS; h++) {
    const pH = poissonPmf(h, lambdaHome);
    for (let a = 0; a <= MAX_GOALS; a++) {
      const pA = poissonPmf(a, lambdaAway);
      const prob = pH * pA;
      if (h > a) homeWin += prob;
      else if (h === a) draw += prob;
      else awayWin += prob;

      const total = h + a;
      if (total <= 0) under05 += prob;
      if (total <= 1) under15 += prob;
      if (total <= 2) under25 += prob;
      if (total <= 3) under35 += prob;
      if (h > 0 && a > 0) bttsYes += prob;
      if (a === 0) homeCleanSheet += prob;
      if (h === 0) awayCleanSheet += prob;

      scorelines.push({ homeGoals: h, awayGoals: a, probability: prob });
    }
  }

  // Normalize in case of truncation >8 goals
  const matrixSum = homeWin + draw + awayWin;
  if (matrixSum > 0) {
    homeWin /= matrixSum;
    draw /= matrixSum;
    awayWin /= matrixSum;
    under05 /= matrixSum;
    under15 /= matrixSum;
    under25 /= matrixSum;
    under35 /= matrixSum;
    bttsYes /= matrixSum;
    homeCleanSheet /= matrixSum;
    awayCleanSheet /= matrixSum;
  }

  const topScorelines = scorelines
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 5)
    .map((s) => ({
      homeGoals: s.homeGoals,
      awayGoals: s.awayGoals,
      probability: roundPct(s.probability / (matrixSum || 1)),
    }));

  // First-Half Poisson model (strictly requires 1st half goals data on both teams)
  let htAvailable = false;
  let htHomeWinProb: number | null = null;
  let htDrawProb: number | null = null;
  let htAwayWinProb: number | null = null;
  let htOver05Prob: number | null = null;
  let htOver15Prob: number | null = null;

  if (isNum(home.firstHalfGoals) && isNum(away.firstHalfGoals)) {
    htAvailable = true;
    const home1HRatio =
      isNum(home.goalsScored) && home.goalsScored > 0
        ? clamp(home.firstHalfGoals / home.goalsScored, 0.25, 0.7)
        : 0.44;
    const away1HRatio =
      isNum(away.goalsScored) && away.goalsScored > 0
        ? clamp(away.firstHalfGoals / away.goalsScored, 0.25, 0.7)
        : 0.44;

    const home1HAtk = isNum(away.firstHalfConceded)
      ? (home.firstHalfGoals + away.firstHalfConceded) / 2
      : home.firstHalfGoals;
    const away1HAtk = isNum(home.firstHalfConceded)
      ? (away.firstHalfGoals + home.firstHalfConceded) / 2
      : away.firstHalfGoals;

    const htLambdaHome = clamp((lambdaHome * home1HRatio + home1HAtk) / 2, 0.1, 2.2);
    const htLambdaAway = clamp((lambdaAway * away1HRatio + away1HAtk) / 2, 0.1, 2.2);

    let htH = 0;
    let htD = 0;
    let htA = 0;
    let htU05 = 0;
    let htU15 = 0;
    for (let h = 0; h <= 5; h++) {
      for (let a = 0; a <= 5; a++) {
        const p = poissonPmf(h, htLambdaHome) * poissonPmf(a, htLambdaAway);
        if (h > a) htH += p;
        else if (h === a) htD += p;
        else htA += p;
        if (h + a === 0) htU05 += p;
        if (h + a <= 1) htU15 += p;
      }
    }
    const htSum = htH + htD + htA || 1;
    htHomeWinProb = roundPct(htH / htSum);
    htDrawProb = roundPct(htD / htSum);
    htAwayWinProb = roundPct(htA / htSum);
    htOver05Prob = roundPct(1 - htU05 / htSum);
    htOver15Prob = roundPct(1 - htU15 / htSum);
  }

  // Corners Poisson model (strictly requires cornersFor & cornersAgainst on both teams)
  let cornersAvailable = false;
  let expectedHomeCorners: number | null = null;
  let expectedAwayCorners: number | null = null;
  let expectedTotalCorners: number | null = null;
  let cornersOver95Prob: number | null = null;
  let cornersUnder95Prob: number | null = null;

  if (
    isNum(home.cornersFor) &&
    isNum(home.cornersAgainst) &&
    isNum(away.cornersFor) &&
    isNum(away.cornersAgainst)
  ) {
    cornersAvailable = true;
    expectedHomeCorners = Number(((home.cornersFor + away.cornersAgainst) / 2).toFixed(2));
    expectedAwayCorners = Number(((away.cornersFor + home.cornersAgainst) / 2).toFixed(2));
    expectedTotalCorners = Number((expectedHomeCorners + expectedAwayCorners).toFixed(2));

    let under95 = 0;
    for (let c = 0; c <= 9; c++) {
      under95 += poissonPmf(c, expectedTotalCorners);
    }
    cornersUnder95Prob = roundPct(clamp(under95, 0.01, 0.99));
    cornersOver95Prob = roundPct(clamp(1 - under95, 0.01, 0.99));
  }

  // Cards / Bookings Poisson model (requires cardsPerMatch for both teams)
  let cardsAvailable = false;
  let expectedHomeCards: number | null = null;
  let expectedAwayCards: number | null = null;
  let expectedTotalCards: number | null = null;
  let cardsOver35Prob: number | null = null;
  let cardsUnder45Prob: number | null = null;

  if (isNum(home.cardsPerMatch) && isNum(away.cardsPerMatch)) {
    cardsAvailable = true;
    const hCards = isNum(away.cardsAgainstPerMatch)
      ? (home.cardsPerMatch + away.cardsAgainstPerMatch) / 2
      : home.cardsPerMatch;
    const aCards = isNum(home.cardsAgainstPerMatch)
      ? (away.cardsPerMatch + home.cardsAgainstPerMatch) / 2
      : away.cardsPerMatch;
    expectedHomeCards = Number(clamp(hCards, 0.3, 5.5).toFixed(2));
    expectedAwayCards = Number(clamp(aCards, 0.3, 5.5).toFixed(2));
    expectedTotalCards = Number((expectedHomeCards + expectedAwayCards).toFixed(2));

    let under35Cards = 0;
    let under45Cards = 0;
    for (let c = 0; c <= 4; c++) {
      const p = poissonPmf(c, expectedTotalCards);
      if (c <= 3) under35Cards += p;
      under45Cards += p;
    }
    cardsOver35Prob = roundPct(clamp(1 - under35Cards, 0.01, 0.99));
    cardsUnder45Prob = roundPct(clamp(under45Cards, 0.01, 0.99));
  }

  const homeWinProb = roundPct(homeWin);
  const drawProb = roundPct(draw);
  const awayWinProb = roundPct(awayWin);

  const dnbDenom = homeWin + awayWin || 1;
  const dnbHomeProb = roundPct(homeWin / dnbDenom);
  const dnbAwayProb = roundPct(awayWin / dnbDenom);

  let predictedResult: PoissonPrediction['predictedResult'] = 'Draw';
  if (homeWinProb >= awayWinProb && homeWinProb >= drawProb) {
    predictedResult = 'Home Win';
  } else if (awayWinProb >= homeWinProb && awayWinProb >= drawProb) {
    predictedResult = 'Away Win';
  }

  // Evidence strength (based on multiple aligned metrics, not just raw 1X2 probability)
  let alignedCategories = 0;
  let checkedCategories = 0;
  const homeFavored = lambdaHome >= lambdaAway;

  if (isNum(home.xg) && isNum(away.xg)) {
    checkedCategories++;
    if ((home.xg > away.xg) === homeFavored) alignedCategories++;
  }
  if (isNum(home.xga) && isNum(away.xga)) {
    checkedCategories++;
    if ((home.xga < away.xga) === homeFavored) alignedCategories++;
  }
  if (isNum(home.pointsPerGame) && isNum(away.pointsPerGame)) {
    checkedCategories++;
    if ((home.pointsPerGame > away.pointsPerGame) === homeFavored) alignedCategories++;
  }
  if (homeForm !== null && awayForm !== null) {
    checkedCategories++;
    if ((homeForm > awayForm) === homeFavored) alignedCategories++;
  }
  if (isNum(home.bigChancesCreated) && isNum(away.bigChancesCreated)) {
    checkedCategories++;
    if ((home.bigChancesCreated > away.bigChancesCreated) === homeFavored) alignedCategories++;
  }
  if (isNum(home.shotsOnTarget) && isNum(away.shotsOnTarget)) {
    checkedCategories++;
    if ((home.shotsOnTarget > away.shotsOnTarget) === homeFavored) alignedCategories++;
  }
  if (isNum(home.gkSavePct) && isNum(away.gkSavePct)) {
    checkedCategories++;
    if ((home.gkSavePct > away.gkSavePct) === homeFavored) alignedCategories++;
  }

  const evidenceStrength =
    checkedCategories === 0
      ? 35
      : Math.round(clamp((alignedCategories / checkedCategories) * 80 + Math.min(20, Math.abs(lambdaHome - lambdaAway) * 20), 20, 100));

  const confidenceScore = Math.round(
    dataCompleteness * 0.35 +
      sampleAdequacy * 0.3 +
      consistencyScore * 0.2 +
      evidenceStrength * 0.15
  );

  let confidence: ConfidenceLevel = 'Low';
  if (confidenceScore >= 72 && minSamples >= 3 && dataCompleteness >= 60) {
    confidence = 'High';
  } else if (confidenceScore >= 46 && minSamples >= 1 && dataCompleteness >= 30) {
    confidence = 'Moderate';
  }

  const rawOver05Prob = roundPct(1 - under05);
  const rawOver15Prob = roundPct(1 - under15);
  const rawOver25Poisson = roundPct(1 - under25);
  const rawOver35Prob = roundPct(1 - under35);
  const blendedOver25Prob =
    isNum(home.over25Pct) && isNum(away.over25Pct)
      ? Number(
          clamp(
            rawOver25Poisson * 0.85 + ((home.over25Pct + away.over25Pct) / 2) * 0.15,
            rawOver35Prob,
            rawOver15Prob
          ).toFixed(1)
        )
      : rawOver25Poisson;
  const finalUnder25Prob = Number(clamp(100 - blendedOver25Prob, 0, 100).toFixed(1));

  const rawBttsYesProb = roundPct(bttsYes);
  const blendedBttsYesProb =
    isNum(home.bttsPct) && isNum(away.bttsPct)
      ? Number(
          clamp(
            rawBttsYesProb * 0.85 + ((home.bttsPct + away.bttsPct) / 2) * 0.15,
            0,
            100
          ).toFixed(1)
        )
      : rawBttsYesProb;
  const finalBttsNoProb = Number(clamp(100 - blendedBttsYesProb, 0, 100).toFixed(1));

  return {
    available: true,
    limitedReasons,
    smallSampleWarning,
    homeExpectedGoals: lambdaHome,
    awayExpectedGoals: lambdaAway,
    totalExpectedGoals,
    homeWinProb,
    drawProb,
    awayWinProb,
    doubleChance1X: roundPct(homeWin + draw),
    doubleChanceX2: roundPct(awayWin + draw),
    doubleChance12: roundPct(homeWin + awayWin),
    over05Prob: rawOver05Prob,
    over15Prob: rawOver15Prob,
    over25Prob: blendedOver25Prob,
    over35Prob: rawOver35Prob,
    under15Prob: roundPct(under15),
    under25Prob: finalUnder25Prob,
    under35Prob: roundPct(under35),
    bttsYesProb: blendedBttsYesProb,
    bttsNoProb: finalBttsNoProb,
    htAvailable,
    htHomeWinProb,
    htDrawProb,
    htAwayWinProb,
    htOver05Prob,
    htOver15Prob,
    cornersAvailable,
    expectedHomeCorners,
    expectedAwayCorners,
    expectedTotalCorners,
    cornersOver95Prob,
    cornersUnder95Prob,
    cardsAvailable,
    expectedHomeCards,
    expectedAwayCards,
    expectedTotalCards,
    cardsOver35Prob,
    cardsUnder45Prob,
    homeToScoreProb: roundPct(1 - awayCleanSheet),
    awayToScoreProb: roundPct(1 - homeCleanSheet),
    homeCleanSheetProb: roundPct(homeCleanSheet),
    awayCleanSheetProb: roundPct(awayCleanSheet),
    dnbHomeProb,
    dnbAwayProb,
    topScorelines,
    predictedResult,
    confidence,
    confidenceScore,
    confidenceBreakdown: {
      dataCompleteness,
      sampleAdequacy,
      statisticalConsistency: consistencyScore,
      evidenceStrength,
    },
  };
}
