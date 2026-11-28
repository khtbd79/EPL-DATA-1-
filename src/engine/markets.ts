import type {
  AggregatedTeamProfile,
  ConfidenceLevel,
  MarketAnalysisItem,
  PoissonPrediction,
} from '../types/epl';

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function dowgradeConfidence(base: ConfidenceLevel, hasSufficientSpecificData: boolean): ConfidenceLevel {
  if (!hasSufficientSpecificData) return 'Low';
  return base;
}

export function evaluateBettingMarkets(
  home: AggregatedTeamProfile,
  away: AggregatedTeamProfile,
  prediction: PoissonPrediction
): MarketAnalysisItem[] {
  const baseCompleteness = Math.round((home.completenessPct + away.completenessPct) / 2);
  const items: MarketAnalysisItem[] = [];

  const commonRisks: string[] = [];
  if (prediction.smallSampleWarning) {
    commonRisks.push(`Small sample size (${home.team}: ${home.sampleSize}, ${away.team}: ${away.sampleSize} matches).`);
  }
  if (home.injuriesSuspensions.length + away.injuriesSuspensions.length > 0) {
    commonRisks.push('Active player injuries or suspensions logged.');
  }
  if (!prediction.available) {
    commonRisks.push('Core attacking/defensive stats missing for one or both teams.');
  }

  const atkStats: string[] = [];
  if (isNum(home.xg) && isNum(away.xg)) atkStats.push(`xG: ${home.team} ${home.xg} vs ${away.team} ${away.xg}`);
  if (isNum(home.goalsScored) && isNum(away.goalsScored)) atkStats.push(`Goals/M: ${home.goalsScored} vs ${away.goalsScored}`);
  if (isNum(home.xga) && isNum(away.xga)) atkStats.push(`xGA: ${home.team} ${home.xga} vs ${away.team} ${away.xga}`);
  if (isNum(home.goalsConceded) && isNum(away.goalsConceded)) atkStats.push(`Conceded/M: ${home.goalsConceded} vs ${away.goalsConceded}`);

  // 1. Match Result
  items.push(
    {
      group: 'Match Result',
      market: `${home.team} Win (Home)`,
      probability: prediction.homeWinProb,
      supportingStats: [
        ...(prediction.homeExpectedGoals !== null ? [`Projected xG: ${prediction.homeExpectedGoals} vs ${prediction.awayExpectedGoals}`] : []),
        ...atkStats.slice(0, 2),
      ],
      riskFactors: [...commonRisks, ...(prediction.drawProb !== null && prediction.drawProb >= 26 ? [`Elevated draw probability (${prediction.drawProb}%).`] : [])],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Derived from Poisson score matrix using entered rates.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Match Result',
      market: 'Draw',
      probability: prediction.drawProb,
      supportingStats: [
        ...(prediction.totalExpectedGoals !== null ? [`Projected Total xG: ${prediction.totalExpectedGoals}`] : []),
        ...atkStats.slice(0, 2),
      ],
      riskFactors: [...commonRisks, 'Single goal swing strongly impacts draw outcomes.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Derived from Poisson score matrix equal-goal outcomes.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Match Result',
      market: `${away.team} Win (Away)`,
      probability: prediction.awayWinProb,
      supportingStats: [
        ...(prediction.awayExpectedGoals !== null ? [`Projected xG: ${prediction.awayExpectedGoals} vs ${prediction.homeExpectedGoals}`] : []),
        ...atkStats.slice(0, 2),
      ],
      riskFactors: [...commonRisks, 'Away travel and home venue advantage variance.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Derived from Poisson score matrix using entered rates.' : 'Insufficient data to estimate.',
    }
  );

  // 2. Double Chance
  items.push(
    {
      group: 'Double Chance',
      market: `1X (${home.team} or Draw)`,
      probability: prediction.doubleChance1X,
      supportingStats: prediction.homeWinProb !== null ? [`Home ${prediction.homeWinProb}% + Draw ${prediction.drawProb}%`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Combined non-loss probability for Home side.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Double Chance',
      market: `X2 (Draw or ${away.team})`,
      probability: prediction.doubleChanceX2,
      supportingStats: prediction.awayWinProb !== null ? [`Away ${prediction.awayWinProb}% + Draw ${prediction.drawProb}%`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Combined non-loss probability for Away side.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Double Chance',
      market: '12 (Either Team Wins)',
      probability: prediction.doubleChance12,
      supportingStats: prediction.homeWinProb !== null ? [`Home ${prediction.homeWinProb}% + Away ${prediction.awayWinProb}%`] : [],
      riskFactors: [...commonRisks, 'Low-tempo or tight defensive matches elevate draw risk.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Excludes draw outcomes.' : 'Insufficient data to estimate.',
    }
  );

  // 3. Goals Over/Under
  const goalMarkets: Array<[string, number | null]> = [
    ['Over 0.5 Goals', prediction.over05Prob],
    ['Over 1.5 Goals', prediction.over15Prob],
    ['Over 2.5 Goals', prediction.over25Prob],
    ['Over 3.5 Goals', prediction.over35Prob],
    ['Under 1.5 Goals', prediction.under15Prob],
    ['Under 2.5 Goals', prediction.under25Prob],
    ['Under 3.5 Goals', prediction.under35Prob],
  ];
  for (const [label, prob] of goalMarkets) {
    items.push({
      group: 'Goals',
      market: label,
      probability: prob,
      supportingStats: [
        ...(prediction.totalExpectedGoals !== null ? [`Combined Expected Goals: ${prediction.totalExpectedGoals}`] : []),
        ...atkStats.slice(0, 2),
      ],
      riskFactors: [...commonRisks, 'Finishing variance and early red cards can alter match tempo.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Poisson total goals distribution.' : 'Insufficient data to estimate.',
    });
  }

  // 4. BTTS
  items.push(
    {
      group: 'Both Teams to Score',
      market: 'BTTS Yes',
      probability: prediction.bttsYesProb,
      supportingStats: [
        ...(prediction.homeToScoreProb !== null ? [`${home.team} to score: ${prediction.homeToScoreProb}% · ${away.team} to score: ${prediction.awayToScoreProb}%`] : []),
        ...(isNum(home.failedToScore) && isNum(away.failedToScore) ? [`Failed to score: ${home.failedToScore} vs ${away.failedToScore}`] : []),
      ],
      riskFactors: [...commonRisks, 'Dependent on both teams converting chances independently.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Product of independent scoring probabilities.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Both Teams to Score',
      market: 'BTTS No',
      probability: prediction.bttsNoProb,
      supportingStats: [
        ...(prediction.homeCleanSheetProb !== null ? [`Clean sheet probs: ${home.team} ${prediction.homeCleanSheetProb}% · ${away.team} ${prediction.awayCleanSheetProb}%`] : []),
        ...(isNum(home.cleanSheets) && isNum(away.cleanSheets) ? [`Clean sheets logged: ${home.cleanSheets} vs ${away.cleanSheets}`] : []),
      ],
      riskFactors: [...commonRisks, 'Set-piece or late consolation goal risk.'],
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'At least one team fails to score.' : 'Insufficient data to estimate.',
    }
  );

  // 5. Half-Time
  const htCompleteness = isNum(home.firstHalfGoals) && isNum(away.firstHalfGoals) ? baseCompleteness : Math.min(baseCompleteness, 35);
  const htConfidence: ConfidenceLevel = prediction.htAvailable
    ? prediction.confidence === 'High'
      ? 'Moderate'
      : prediction.confidence
    : 'Low';
  const htStats =
    isNum(home.firstHalfGoals) && isNum(away.firstHalfGoals)
      ? [`1H Goals avg: ${home.team} ${home.firstHalfGoals} vs ${away.team} ${away.firstHalfGoals}`]
      : ['1st Half Goals missing for one or both teams.'];

  const htMarkets: Array<[string, number | null]> = [
    [`Half-Time ${home.team} Win`, prediction.htHomeWinProb],
    ['Half-Time Draw', prediction.htDrawProb],
    [`Half-Time ${away.team} Win`, prediction.htAwayWinProb],
    ['First Half Over 0.5 Goals', prediction.htOver05Prob],
    ['First Half Over 1.5 Goals', prediction.htOver15Prob],
  ];
  for (const [label, prob] of htMarkets) {
    items.push({
      group: 'Half-Time',
      market: label,
      probability: prob,
      supportingStats: htStats,
      riskFactors: [...commonRisks, '45-minute sample window has higher randomness than full-time.'],
      dataCompleteness: htCompleteness,
      confidence: htConfidence,
      note: prediction.htAvailable ? 'Derived from entered 1st-half scoring splits.' : 'Withheld: requires 1st Half Goals for both teams.',
    });
  }

  // 6. Corners
  const cornerStats =
    prediction.cornersAvailable
      ? [
          `${home.team} Corners For/Against: ${home.cornersFor} / ${home.cornersAgainst}`,
          `${away.team} Corners For/Against: ${away.cornersFor} / ${away.cornersAgainst}`,
          `Expected Split: ${prediction.expectedHomeCorners} vs ${prediction.expectedAwayCorners} (Total ${prediction.expectedTotalCorners})`,
        ]
      : ['Corners For / Corners Against missing for one or both teams.'];

  const cornerCompleteness = prediction.cornersAvailable ? baseCompleteness : Math.min(baseCompleteness, 30);
  const cornerConfidence: ConfidenceLevel = prediction.cornersAvailable ? prediction.confidence : 'Low';

  items.push(
    {
      group: 'Corners',
      market: 'Total Corners Over 9.5',
      probability: prediction.cornersOver95Prob,
      supportingStats: cornerStats,
      riskFactors: [...commonRisks, 'Game state heavily influences late corner counts.'],
      dataCompleteness: cornerCompleteness,
      confidence: cornerConfidence,
      note: prediction.cornersAvailable ? `Projected total corners: ${prediction.expectedTotalCorners}` : 'Withheld: enter corners data for both teams.',
    },
    {
      group: 'Corners',
      market: 'Total Corners Under 9.5',
      probability: prediction.cornersUnder95Prob,
      supportingStats: cornerStats,
      riskFactors: [...commonRisks, 'Sustained pressure or blocked shots can spike corner volume.'],
      dataCompleteness: cornerCompleteness,
      confidence: cornerConfidence,
      note: prediction.cornersAvailable ? `Projected total corners: ${prediction.expectedTotalCorners}` : 'Withheld: enter corners data for both teams.',
    },
    {
      group: 'Corners',
      market: `${home.team} Team Corners (Projected)`,
      probability: prediction.cornersAvailable && prediction.expectedHomeCorners !== null && prediction.expectedTotalCorners
        ? Number(((prediction.expectedHomeCorners / prediction.expectedTotalCorners) * 100).toFixed(1))
        : null,
      supportingStats: cornerStats,
      riskFactors: commonRisks,
      dataCompleteness: cornerCompleteness,
      confidence: cornerConfidence,
      note: prediction.cornersAvailable ? `Projected ${prediction.expectedHomeCorners} corners (share of match corners).` : 'Withheld: enter corners data for both teams.',
    },
    {
      group: 'Corners',
      market: `${away.team} Team Corners (Projected)`,
      probability: prediction.cornersAvailable && prediction.expectedAwayCorners !== null && prediction.expectedTotalCorners
        ? Number(((prediction.expectedAwayCorners / prediction.expectedTotalCorners) * 100).toFixed(1))
        : null,
      supportingStats: cornerStats,
      riskFactors: commonRisks,
      dataCompleteness: cornerCompleteness,
      confidence: cornerConfidence,
      note: prediction.cornersAvailable ? `Projected ${prediction.expectedAwayCorners} corners (share of match corners).` : 'Withheld: enter corners data for both teams.',
    }
  );

  // 6b. Cards / Bookings
  const cardStats = prediction.cardsAvailable
    ? [
        `${home.team} Cards/M: ${home.cardsPerMatch} · ${away.team} Cards/M: ${away.cardsPerMatch}`,
        `Expected Cards: ${prediction.expectedHomeCards} vs ${prediction.expectedAwayCards} (Total ${prediction.expectedTotalCards})`,
      ]
    : ['Cards / M missing for one or both teams.'];
  const cardCompleteness = prediction.cardsAvailable ? baseCompleteness : Math.min(baseCompleteness, 30);
  const cardConfidence: ConfidenceLevel = prediction.cardsAvailable ? prediction.confidence : 'Low';

  items.push(
    {
      group: 'Cards',
      market: 'Total Cards Over 3.5',
      probability: prediction.cardsOver35Prob,
      supportingStats: cardStats,
      riskFactors: [...commonRisks, 'Referee strictness and match tempo heavily affect bookings.'],
      dataCompleteness: cardCompleteness,
      confidence: cardConfidence,
      note: prediction.cardsAvailable ? `Projected total cards: ${prediction.expectedTotalCards}` : 'Withheld: enter Cards / M for both teams.',
    },
    {
      group: 'Cards',
      market: 'Total Cards Under 4.5',
      probability: prediction.cardsUnder45Prob,
      supportingStats: cardStats,
      riskFactors: [...commonRisks, 'Derby or high-stakes matches can raise card volume.'],
      dataCompleteness: cardCompleteness,
      confidence: cardConfidence,
      note: prediction.cardsAvailable ? `Projected total cards: ${prediction.expectedTotalCards}` : 'Withheld: enter Cards / M for both teams.',
    },
    {
      group: 'Cards',
      market: `${home.team} Team Cards (Projected)`,
      probability:
        prediction.cardsAvailable && prediction.expectedHomeCards !== null && prediction.expectedTotalCards
          ? Number(((prediction.expectedHomeCards / prediction.expectedTotalCards) * 100).toFixed(1))
          : null,
      supportingStats: cardStats,
      riskFactors: commonRisks,
      dataCompleteness: cardCompleteness,
      confidence: cardConfidence,
      note: prediction.cardsAvailable ? `Projected ${prediction.expectedHomeCards} cards.` : 'Withheld: enter Cards / M for both teams.',
    },
    {
      group: 'Cards',
      market: `${away.team} Team Cards (Projected)`,
      probability:
        prediction.cardsAvailable && prediction.expectedAwayCards !== null && prediction.expectedTotalCards
          ? Number(((prediction.expectedAwayCards / prediction.expectedTotalCards) * 100).toFixed(1))
          : null,
      supportingStats: cardStats,
      riskFactors: commonRisks,
      dataCompleteness: cardCompleteness,
      confidence: cardConfidence,
      note: prediction.cardsAvailable ? `Projected ${prediction.expectedAwayCards} cards.` : 'Withheld: enter Cards / M for both teams.',
    }
  );

  // 7. Other Markets (Team to Score, Clean Sheet, Draw No Bet)
  items.push(
    {
      group: 'Other Markets',
      market: `${home.team} to Score`,
      probability: prediction.homeToScoreProb,
      supportingStats: prediction.homeExpectedGoals !== null ? [`${home.team} projected xG: ${prediction.homeExpectedGoals}`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? '1 minus Away clean sheet probability.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Other Markets',
      market: `${away.team} to Score`,
      probability: prediction.awayToScoreProb,
      supportingStats: prediction.awayExpectedGoals !== null ? [`${away.team} projected xG: ${prediction.awayExpectedGoals}`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? '1 minus Home clean sheet probability.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Other Markets',
      market: `${home.team} Clean Sheet`,
      probability: prediction.homeCleanSheetProb,
      supportingStats: prediction.awayExpectedGoals !== null ? [`${away.team} projected xG: ${prediction.awayExpectedGoals}`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Poisson probability of conceding 0 goals.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Other Markets',
      market: `${away.team} Clean Sheet`,
      probability: prediction.awayCleanSheetProb,
      supportingStats: prediction.homeExpectedGoals !== null ? [`${home.team} projected xG: ${prediction.homeExpectedGoals}`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Poisson probability of conceding 0 goals.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Other Markets',
      market: `Draw No Bet — ${home.team}`,
      probability: prediction.dnbHomeProb,
      supportingStats: prediction.homeWinProb !== null ? [`Excludes Draw (${prediction.drawProb}%)`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Conditional win share excluding draw.' : 'Insufficient data to estimate.',
    },
    {
      group: 'Other Markets',
      market: `Draw No Bet — ${away.team}`,
      probability: prediction.dnbAwayProb,
      supportingStats: prediction.awayWinProb !== null ? [`Excludes Draw (${prediction.drawProb}%)`] : [],
      riskFactors: commonRisks,
      dataCompleteness: baseCompleteness,
      confidence: dowgradeConfidence(prediction.confidence, prediction.available),
      note: prediction.available ? 'Conditional win share excluding draw.' : 'Insufficient data to estimate.',
    }
  );

  return items;
}
