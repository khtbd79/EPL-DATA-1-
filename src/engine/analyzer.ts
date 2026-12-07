import type { AggregatedTeamProfile, EngineFindings, FormToken, PoissonPrediction } from '../types/epl';

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function formPoints(tokens: [FormToken, FormToken, FormToken, FormToken, FormToken] | null): number | null {
  if (!tokens) return null;
  const valid = tokens.filter((t): t is 'W' | 'D' | 'L' => t === 'W' || t === 'D' || t === 'L');
  if (valid.length === 0) return null;
  return valid.reduce((sum, t) => sum + (t === 'W' ? 3 : t === 'D' ? 1 : 0), 0);
}

export function runFootballAnalysisEngine(
  home: AggregatedTeamProfile,
  away: AggregatedTeamProfile,
  prediction: PoissonPrediction
): EngineFindings {
  const missingInformation: string[] = [];
  const potentialRisks: string[] = [];
  const statisticalContradictions: string[] = [];
  const importantMissingPlayers: string[] = [];
  const categorySummaries: EngineFindings['categorySummaries'] = [];

  if (home.sampleSize === 0) missingInformation.push(`No entered statistical records for ${home.team}.`);
  if (away.sampleSize === 0) missingInformation.push(`No entered statistical records for ${away.team}.`);

  // Check missing key categories
  const checkMissing = (team: AggregatedTeamProfile) => {
    if (team.sampleSize === 0) return;
    if (team.xg === null && team.goalsScored === null) missingInformation.push(`${team.team}: xG / Goals Scored missing`);
    if (team.xga === null && team.goalsConceded === null) missingInformation.push(`${team.team}: xGA / Goals Conceded missing`);
    if (team.npXg === null) missingInformation.push(`${team.team}: NP-xG missing`);
    if (team.shotsOnTarget === null) missingInformation.push(`${team.team}: Shots on Target (SOT) missing`);
    if (team.shotsOnTargetAgainst === null) missingInformation.push(`${team.team}: SOT Against (SOTA) missing`);
    if (team.xpts === null) missingInformation.push(`${team.team}: xPTS missing`);
    if (team.bigChancesCreated === null) missingInformation.push(`${team.team}: Big Chances Created missing`);
    if (team.gkSavePct === null) missingInformation.push(`${team.team}: GK Save % missing`);
    if (team.ppda === null) missingInformation.push(`${team.team}: PPDA pressing data missing`);
    if (team.possessionPct === null) missingInformation.push(`${team.team}: Possession % missing`);
    if (team.restDays === null) missingInformation.push(`${team.team}: Rest days missing`);
    if (!team.confirmedStartingXI) missingInformation.push(`${team.team}: Confirmed Starting XI not entered`);
  };
  checkMissing(home);
  checkMissing(away);

  if (home.sampleSize > 0 && home.sampleSize < 3) {
    potentialRisks.push(`${home.team} sample size is small (${home.sampleSize} match${home.sampleSize === 1 ? '' : 'es'}), increasing variance.`);
  }
  if (away.sampleSize > 0 && away.sampleSize < 3) {
    potentialRisks.push(`${away.team} sample size is small (${away.sampleSize} match${away.sampleSize === 1 ? '' : 'es'}), increasing variance.`);
  }

  // 1. Recent Form
  const hFormPts = formPoints(home.last5Matches);
  const aFormPts = formPoints(away.last5Matches);
  let formAdvantage = 'Insufficient form data entered to compare recent results.';
  let formEdge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data' = 'Insufficient Data';

  if (hFormPts !== null && aFormPts !== null) {
    if (hFormPts > aFormPts + 1) {
      formAdvantage = `${home.team} holds the recent form advantage (${hFormPts} pts vs ${aFormPts} pts in last 5).`;
      formEdge = 'Home';
    } else if (aFormPts > hFormPts + 1) {
      formAdvantage = `${away.team} holds the recent form advantage (${aFormPts} pts vs ${hFormPts} pts in last 5).`;
      formEdge = 'Away';
    } else {
      formAdvantage = `Recent form is closely matched (${home.team} ${hFormPts} pts vs ${away.team} ${aFormPts} pts).`;
      formEdge = 'Balanced';
    }
  }
  categorySummaries.push({ category: 'Recent Form', assessment: formAdvantage, edge: formEdge });

  // 2. Home / Away Advantage
  let homeAdvantage = 'Insufficient venue-specific split data to quantify home/away edge.';
  let venueEdge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data' = 'Insufficient Data';

  if (isNum(home.goalsScoredVenue) && isNum(away.goalsScoredVenue) && isNum(home.goalsConcededVenue) && isNum(away.goalsConcededVenue)) {
    const homeNet = home.goalsScoredVenue - home.goalsConcededVenue;
    const awayNet = away.goalsScoredVenue - away.goalsConcededVenue;
    if (homeNet > awayNet + 0.35) {
      homeAdvantage = `${home.team} shows stronger venue-adjusted goal difference at home (${homeNet.toFixed(2)} vs ${away.team} away ${awayNet.toFixed(2)}).`;
      venueEdge = 'Home';
    } else if (awayNet > homeNet + 0.35) {
      homeAdvantage = `${away.team} performs strongly away (${awayNet.toFixed(2)} net goals/match vs ${home.team} home ${homeNet.toFixed(2)}).`;
      venueEdge = 'Away';
    } else {
      homeAdvantage = `Venue-adjusted goal differentials are balanced (Home ${homeNet.toFixed(2)} vs Away ${awayNet.toFixed(2)}).`;
      venueEdge = 'Balanced';
    }
  } else if (home.homeSampleSize > 0 || away.awaySampleSize > 0) {
    homeAdvantage = `Partial venue splits available (${home.homeSampleSize} home entries for ${home.team}, ${away.awaySampleSize} away entries for ${away.team}).`;
    venueEdge = 'Balanced';
  }
  categorySummaries.push({ category: 'Home & Away Split', assessment: homeAdvantage, edge: venueEdge });

  // 3. Attacking Strength (xG, xGOT, Shot quality, Big Chances)
  let attackingAdvantage = 'Insufficient attacking metrics entered for both teams.';
  let atkEdge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data' = 'Insufficient Data';

  const hAtkMetric = isNum(home.xg) ? home.xg : home.goalsScored;
  const aAtkMetric = isNum(away.xg) ? away.xg : away.goalsScored;
  if (isNum(hAtkMetric) && isNum(aAtkMetric)) {
    const label = isNum(home.xg) && isNum(away.xg) ? 'xG' : 'Goals/match';
    const parts: string[] = [];
    if (hAtkMetric > aAtkMetric + 0.2) {
      atkEdge = 'Home';
      parts.push(`${home.team} holds the attacking edge (${hAtkMetric.toFixed(2)} vs ${aAtkMetric.toFixed(2)} ${label}).`);
    } else if (aAtkMetric > hAtkMetric + 0.2) {
      atkEdge = 'Away';
      parts.push(`${away.team} holds the attacking edge (${aAtkMetric.toFixed(2)} vs ${hAtkMetric.toFixed(2)} ${label}).`);
    } else {
      atkEdge = 'Balanced';
      parts.push(`Attacking output is similar (${home.team} ${hAtkMetric.toFixed(2)} vs ${away.team} ${aAtkMetric.toFixed(2)} ${label}).`);
    }
    if (isNum(home.npXg) && isNum(away.npXg)) {
      parts.push(`NP-xG: ${home.npXg.toFixed(2)} vs ${away.npXg.toFixed(2)}.`);
    }
    if (isNum(home.shots) && isNum(away.shots)) {
      parts.push(`Shots: ${home.shots.toFixed(1)} vs ${away.shots.toFixed(1)}.`);
    }
    if (isNum(home.shotsOnTarget) && isNum(away.shotsOnTarget)) {
      const hAcc = isNum(home.shots) && home.shots > 0 ? ` (${Math.round((home.shotsOnTarget / home.shots) * 100)}%)` : '';
      const aAcc = isNum(away.shots) && away.shots > 0 ? ` (${Math.round((away.shotsOnTarget / away.shots) * 100)}%)` : '';
      parts.push(`SOT: ${home.shotsOnTarget.toFixed(1)}${hAcc} vs ${away.shotsOnTarget.toFixed(1)}${aAcc}.`);
    }
    if (isNum(home.xgot) && isNum(away.xgot)) {
      parts.push(`xGOT: ${home.xgot.toFixed(2)} vs ${away.xgot.toFixed(2)}.`);
    }
    if (isNum(home.bigChancesCreated) && isNum(away.bigChancesCreated)) {
      parts.push(`Big chances created: ${home.bigChancesCreated.toFixed(1)} vs ${away.bigChancesCreated.toFixed(1)}.`);
    }
    if (isNum(home.bigChancesMissed) && isNum(away.bigChancesMissed)) {
      parts.push(`Big chances missed: ${home.bigChancesMissed.toFixed(1)} vs ${away.bigChancesMissed.toFixed(1)}.`);
    }
    attackingAdvantage = parts.join(' ');
  }
  categorySummaries.push({ category: 'Attack & Shot Quality', assessment: attackingAdvantage, edge: atkEdge });

  // 4. Defensive Strength & Goalkeeping
  let defensiveAdvantage = 'Insufficient defensive metrics entered for both teams.';
  let defEdge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data' = 'Insufficient Data';

  const hDefMetric = isNum(home.xga) ? home.xga : home.goalsConceded;
  const aDefMetric = isNum(away.xga) ? away.xga : away.goalsConceded;
  if (isNum(hDefMetric) && isNum(aDefMetric)) {
    const label = isNum(home.xga) && isNum(away.xga) ? 'xGA' : 'Goals Conceded';
    const parts: string[] = [];
    if (hDefMetric < aDefMetric - 0.18) {
      defEdge = 'Home';
      parts.push(`${home.team} is stronger defensively (${hDefMetric.toFixed(2)} vs ${aDefMetric.toFixed(2)} ${label}).`);
    } else if (aDefMetric < hDefMetric - 0.18) {
      defEdge = 'Away';
      parts.push(`${away.team} is stronger defensively (${aDefMetric.toFixed(2)} vs ${hDefMetric.toFixed(2)} ${label}).`);
    } else {
      defEdge = 'Balanced';
      parts.push(`Defensive concession rates are comparable (${hDefMetric.toFixed(2)} vs ${aDefMetric.toFixed(2)} ${label}).`);
    }
    if (isNum(home.shotsOnTargetAgainst) && isNum(away.shotsOnTargetAgainst)) {
      parts.push(`SOTA: ${home.shotsOnTargetAgainst.toFixed(1)} vs ${away.shotsOnTargetAgainst.toFixed(1)}.`);
    }
    if (isNum(home.gkSavePct) && isNum(away.gkSavePct)) {
      parts.push(`GK Save %: ${home.gkSavePct.toFixed(1)}% vs ${away.gkSavePct.toFixed(1)}%.`);
    }
    if (isNum(home.gkPsxgGa) && isNum(away.gkPsxgGa)) {
      const fmtSigned = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)}`;
      parts.push(`GK PSxG-GA: ${home.team} ${fmtSigned(home.gkPsxgGa)} vs ${away.team} ${fmtSigned(away.gkPsxgGa)}.`);
    }
    if (isNum(home.failedToScore) && isNum(away.failedToScore)) {
      parts.push(`Failed to score: ${home.failedToScore} vs ${away.failedToScore} matches.`);
    }
    defensiveAdvantage = parts.join(' ');
  }
  categorySummaries.push({ category: 'Defense & Goalkeeping', assessment: defensiveAdvantage, edge: defEdge });

  // 5. Tactical Matchup (PPDA, Possession, Formation, Set Pieces)
  let tacticalAdvantage = 'Insufficient tactical data (PPDA, possession, or set pieces) entered.';
  let tacEdge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data' = 'Insufficient Data';

  const tacNotes: string[] = [];
  if (isNum(home.ppda) && isNum(away.ppda)) {
    const isIndexScale = Boolean(home.ppdaHigherIsBetter || away.ppdaHigherIsBetter);
    const homeStronger = isIndexScale ? home.ppda > away.ppda + 3 : home.ppda < away.ppda - 1.5;
    const awayStronger = isIndexScale ? away.ppda > home.ppda + 3 : away.ppda < home.ppda - 1.5;
    if (homeStronger) {
      tacEdge = 'Home';
      tacNotes.push(`${home.team} presses more aggressively (PPDA ${home.ppda.toFixed(1)} vs ${away.ppda.toFixed(1)}).`);
    } else if (awayStronger) {
      tacEdge = 'Away';
      tacNotes.push(`${away.team} presses more aggressively (PPDA ${away.ppda.toFixed(1)} vs ${home.ppda.toFixed(1)}).`);
    } else {
      tacEdge = 'Balanced';
      tacNotes.push(`Pressing intensity is similar (PPDA ${home.ppda.toFixed(1)} vs ${away.ppda.toFixed(1)}).`);
    }
  }
  if (isNum(home.possessionPct) && isNum(away.possessionPct)) {
    tacNotes.push(`Possession share: ${home.team} ${home.possessionPct}% vs ${away.team} ${away.possessionPct}%.`);
    if (tacEdge === 'Insufficient Data') tacEdge = 'Balanced';
  }
  if (home.formation || away.formation) {
    tacNotes.push(`Formations: ${home.formation ?? 'N/A'} vs ${away.formation ?? 'N/A'}.`);
  }
  if (isNum(home.setPieceGoals) && isNum(away.setPieceGoals)) {
    tacNotes.push(`Set-piece threat: ${home.setPieceGoals} vs ${away.setPieceGoals} goals.`);
  }
  if (tacNotes.length > 0) tacticalAdvantage = tacNotes.join(' ');
  categorySummaries.push({ category: 'Tactical Matchup', assessment: tacticalAdvantage, edge: tacEdge });

  // 6. Rest, Fatigue, Injuries, Suspended, H2H, Motivation, Starting XI, Odds
  const allAbsences = [...home.injuriesSuspensions, ...away.injuriesSuspensions];
  for (const abs of allAbsences) {
    if (abs.playerName.trim()) {
      const teamPrefix = abs.team ? `${abs.team}: ` : '';
      const note = abs.impactNote.trim() ? ` (${abs.impactNote.trim()})` : '';
      importantMissingPlayers.push(`${teamPrefix}${abs.playerName.trim()} — ${abs.status}${note}`);
      if (abs.status === 'Injured' || abs.status === 'Suspended') {
        potentialRisks.push(`Key availability concern: ${teamPrefix}${abs.playerName.trim()} (${abs.status}).`);
      }
    }
  }

  const allSuspended = [...home.suspendedPlayers, ...away.suspendedPlayers];
  for (const susp of allSuspended) {
    if (susp.playerName.trim()) {
      const teamPrefix = susp.team ? `${susp.team}: ` : '';
      const reason = susp.reason.trim() ? ` (${susp.reason.trim()})` : '';
      importantMissingPlayers.push(`${teamPrefix}${susp.playerName.trim()} — Suspended${reason}`);
      potentialRisks.push(`Suspended player: ${teamPrefix}${susp.playerName.trim()}${reason}.`);
    }
  }

  if (isNum(home.restDays) && isNum(away.restDays)) {
    const diff = home.restDays - away.restDays;
    if (Math.abs(diff) >= 2) {
      const rested = diff > 0 ? home.team : away.team;
      const fatigued = diff > 0 ? away.team : home.team;
      potentialRisks.push(`Fatigue asymmetry: ${fatigued} has ${Math.min(home.restDays, away.restDays)} rest days vs ${rested} with ${Math.max(home.restDays, away.restDays)} days.`);
    }
  }

  if (home.fixtureCongestion.length >= 3) {
    potentialRisks.push(`${home.team} has ${home.fixtureCongestion.length} recent congested fixtures logged.`);
  }
  if (away.fixtureCongestion.length >= 3) {
    potentialRisks.push(`${away.team} has ${away.fixtureCongestion.length} recent congested fixtures logged.`);
  }

  if (home.motivation && away.motivation && home.motivation !== away.motivation) {
    potentialRisks.push(`Motivation gap: ${home.team} (${home.motivation}) vs ${away.team} (${away.motivation}).`);
  }

  // Head-to-Head check
  const h2hEntries = home.headToHead.length > 0 ? home.headToHead : away.headToHead;
  if (h2hEntries.length > 0) {
    let hWins = 0;
    let aWins = 0;
    let draws = 0;
    for (const h2h of h2hEntries) {
      if (h2h.matchResult === 'Draw') draws++;
      else if (
        (h2h.matchResult === 'Home Win' && h2h.homeTeam === home.team) ||
        (h2h.matchResult === 'Away Win' && h2h.awayTeam === home.team)
      ) {
        hWins++;
      } else if (
        (h2h.matchResult === 'Home Win' && h2h.homeTeam === away.team) ||
        (h2h.matchResult === 'Away Win' && h2h.awayTeam === away.team)
      ) {
        aWins++;
      }
    }
    categorySummaries.push({
      category: 'Head-to-Head',
      assessment: `${h2hEntries.length} logged H2H meetings: ${home.team} ${hWins}W · ${draws}D · ${away.team} ${aWins}W.`,
      edge: hWins > aWins ? 'Home' : aWins > hWins ? 'Away' : 'Balanced',
    });
  }

  // Market Odds implied comparison if entered
  const odds = home.marketOdds ?? away.marketOdds;
  if (odds && isNum(odds.homeWin) && isNum(odds.draw) && isNum(odds.awayWin) && odds.homeWin > 1 && odds.draw > 1 && odds.awayWin > 1) {
    const rawH = 1 / odds.homeWin;
    const rawD = 1 / odds.draw;
    const rawA = 1 / odds.awayWin;
    const sum = rawH + rawD + rawA;
    const mktH = Number(((rawH / sum) * 100).toFixed(1));
    const mktD = Number(((rawD / sum) * 100).toFixed(1));
    const mktA = Number(((rawA / sum) * 100).toFixed(1));
    if (prediction.available && prediction.homeWinProb !== null && prediction.awayWinProb !== null) {
      if (Math.abs(prediction.homeWinProb - mktH) >= 12) {
        potentialRisks.push(
          `Model vs Market divergence on ${home.team}: Model ${prediction.homeWinProb}% vs Market implied ${mktH}%.`
        );
      }
    }
    categorySummaries.push({
      category: 'Market Odds Implied',
      assessment: `De-vigged implied probabilities: Home ${mktH}% · Draw ${mktD}% · Away ${mktA}%.`,
      edge: mktH > mktA + 5 ? 'Home' : mktA > mktH + 5 ? 'Away' : 'Balanced',
    });
  }

  // Statistical contradictions
  for (const team of [home, away]) {
    if (isNum(team.xg) && isNum(team.goalsScored)) {
      const diff = team.goalsScored - team.xg;
      if (diff >= 0.65) {
        statisticalContradictions.push(
          `${team.team} is overperforming xG (${team.goalsScored.toFixed(2)} goals vs ${team.xg.toFixed(2)} xG), signaling possible finishing regression.`
        );
      } else if (diff <= -0.65) {
        statisticalContradictions.push(
          `${team.team} is underperforming xG (${team.goalsScored.toFixed(2)} goals vs ${team.xg.toFixed(2)} xG), suggesting unrealized scoring potential.`
        );
      }
    }
    if (isNum(team.xga) && isNum(team.goalsConceded)) {
      const diff = team.goalsConceded - team.xga;
      if (diff >= 0.65) {
        statisticalContradictions.push(
          `${team.team} concedes more than xGA (${team.goalsConceded.toFixed(2)} conceded vs ${team.xga.toFixed(2)} xGA), often tied to goalkeeper variance or defensive errors.`
        );
      } else if (diff <= -0.65) {
        statisticalContradictions.push(
          `${team.team} concedes fewer than xGA (${team.goalsConceded.toFixed(2)} conceded vs ${team.xga.toFixed(2)} xGA), creating defensive regression risk.`
        );
      }
    }
    if (isNum(team.xg) && isNum(team.npXg) && team.xg - team.npXg >= 0.35) {
      statisticalContradictions.push(
        `${team.team} relies heavily on penalties (xG ${team.xg.toFixed(2)} vs NP-xG ${team.npXg.toFixed(2)}).`
      );
    }
    if (isNum(team.xg) && isNum(team.xgot)) {
      if (team.xgot - team.xg >= 0.25) {
        statisticalContradictions.push(
          `${team.team} shows strong shot placement (xGOT ${team.xgot.toFixed(2)} > xG ${team.xg.toFixed(2)}), boosting finishing efficiency.`
        );
      } else if (team.xg - team.xgot >= 0.3) {
        statisticalContradictions.push(
          `${team.team} generates chances with weak shot quality (xGOT ${team.xgot.toFixed(2)} vs xG ${team.xg.toFixed(2)}).`
        );
      }
    }
    if (
      isNum(team.bigChancesMissed) &&
      isNum(team.bigChancesCreated) &&
      team.bigChancesCreated > 0 &&
      team.bigChancesMissed >= 1.5 &&
      team.bigChancesMissed / team.bigChancesCreated >= 0.7
    ) {
      statisticalContradictions.push(
        `${team.team} wastes a high share of big chances (${team.bigChancesMissed.toFixed(1)} missed vs ${team.bigChancesCreated.toFixed(1)} created).`
      );
    }
    if (isNum(team.shots) && team.shots >= 14 && isNum(team.shotsOnTarget) && team.shotsOnTarget / team.shots < 0.28) {
      const accPct = Math.round((team.shotsOnTarget / team.shots) * 100);
      statisticalContradictions.push(
        `${team.team} generates high shot volume (${team.shots.toFixed(1)}/m) with low shot accuracy (${accPct}% on target).`
      );
    }
    if (isNum(team.gkSavePct) && team.gkSavePct >= 75 && isNum(team.xga) && team.xga >= 1.45) {
      statisticalContradictions.push(
        `${team.team} concedes high xGA (${team.xga.toFixed(2)}/m) but relies on elite goalkeeper save rate (${team.gkSavePct.toFixed(1)}%).`
      );
    }
    if (isNum(team.xpts) && isNum(team.pointsPerGame) && team.sampleSize > 0) {
      // Handle either per-match xPTS (<= 3.5) or season-total xPTS (> 3.5)
      const actualPts = team.xpts <= 3.5 ? team.pointsPerGame : team.pointsPerGame * team.sampleSize;
      const ptsGap = actualPts - team.xpts;
      if (team.xpts <= 3.5 ? ptsGap >= 0.4 : ptsGap >= 4.0) {
        statisticalContradictions.push(
          `${team.team} is outperforming xPTS (${actualPts.toFixed(1)} vs ${team.xpts.toFixed(1)} xPTS), indicating regression risk.`
        );
      } else if (team.xpts <= 3.5 ? ptsGap <= -0.4 : ptsGap <= -4.0) {
        statisticalContradictions.push(
          `${team.team} is underperforming xPTS (${actualPts.toFixed(1)} vs ${team.xpts.toFixed(1)} xPTS), suggesting stronger underlying form.`
        );
      }
    }
  }

  // Overall Stronger / Weaker Team
  let strongerTeam = 'Insufficient data to determine overall stronger team.';
  let weakerTeam = 'Insufficient data to determine weaker side.';

  if (prediction.available && prediction.homeWinProb !== null && prediction.awayWinProb !== null) {
    const gap = prediction.homeWinProb - prediction.awayWinProb;
    if (gap >= 8) {
      strongerTeam = `${home.team} projects as the stronger side (${prediction.homeWinProb}% win probability, ${prediction.homeExpectedGoals} xG projected).`;
      weakerTeam = `${away.team} projects as the underdog (${prediction.awayWinProb}% win probability).`;
    } else if (gap <= -8) {
      strongerTeam = `${away.team} projects as the stronger side (${prediction.awayWinProb}% win probability, ${prediction.awayExpectedGoals} xG projected).`;
      weakerTeam = `${home.team} projects as the underdog (${prediction.homeWinProb}% win probability).`;
    } else {
      strongerTeam = `No clear dominant side; matchup projects closely (${home.team} ${prediction.homeWinProb}% vs ${away.team} ${prediction.awayWinProb}%).`;
      weakerTeam = `Margins between ${home.team} and ${away.team} are narrow based on current data.`;
    }
  }

  return {
    strongerTeam,
    weakerTeam,
    attackingAdvantage,
    defensiveAdvantage,
    tacticalAdvantage,
    formAdvantage,
    homeAdvantage,
    importantMissingPlayers,
    potentialRisks,
    statisticalContradictions,
    missingInformation,
    categorySummaries,
  };
}
