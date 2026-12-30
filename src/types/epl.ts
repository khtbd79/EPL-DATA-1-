import type { EplTeam } from '../constants/teams';

export type NavSection =
  | 'dashboard'
  | 'standing'
  | 'formation'
  | 'data-entry'
  | 'fixtures'
  | 'match-analysis'
  | 'ai-team'
  | 'invest'
  | 'settings';

export interface UpcomingFixtureEntry {
  id: string;
  week: number;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  kickoffNote?: string;
}

export type HomeAway = 'Home' | 'Away';
export type MatchResultType = 'Upcoming' | 'Win' | 'Draw' | 'Loss';
export type OpponentStrength = 'Weak' | 'Average' | 'Strong';
export type MotivationLevel = 'High' | 'Medium' | 'Low';
export type FormToken = 'W' | 'D' | 'L' | '';
export type AbsenceStatus = 'Injured' | 'Suspended' | 'Doubtful' | 'Returning';
export type ConfidenceLevel = 'Low' | 'Moderate' | 'High';

export interface HeadToHeadEntry {
  id: string;
  matchDate: string;
  homeTeam: EplTeam | '';
  awayTeam: EplTeam | '';
  score: string;
  matchResult: 'Home Win' | 'Draw' | 'Away Win' | '';
}

export interface PlayerAbsence {
  id: string;
  playerName: string;
  team: EplTeam | '';
  status: AbsenceStatus;
  impactNote: string;
}

export interface FixtureCongestionEntry {
  id: string;
  matchDate: string;
  opponent: string;
  competition: string;
}

export interface MarketOdds {
  homeWin: number | null;
  draw: number | null;
  awayWin: number | null;
  over25: number | null;
  under25: number | null;
  bttsYes: number | null;
  bttsNo: number | null;
  doubleChance1X: number | null;
  doubleChanceX2: number | null;
  doubleChance12: number | null;
  cornersOverUnder: number | null;
}

export interface ConfirmedStartingXI {
  homePlayers: string[];
  awayPlayers: string[];
}

export interface SubstitutionEntry {
  id: string;
  team: EplTeam | '';
  playerName: string;
  roleNote: string;
}

export interface SuspendedPlayerEntry {
  id: string;
  team: EplTeam | '';
  playerName: string;
  reason: string;
}

export interface MatchRecord {
  id: string;
  season: string;
  team: EplTeam | '';
  matchDate: string;
  opponent: EplTeam | '';
  homeAway: HomeAway | '';
  matchResult: MatchResultType | '';

  // A. Team Performance
  last5Matches: [FormToken, FormToken, FormToken, FormToken, FormToken];
  homeAwayPerformance: HomeAway | '';
  goalsScored: number | null;
  goalsConceded: number | null;
  pointsPerGame: number | null;
  leaguePosition: number | null;
  opponentStrength: OpponentStrength | '';

  // B. Attacking Strength
  xg: number | null;
  homeXG?: number | null;
  awayXG?: number | null;
  npXg?: number | null;
  xgot: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  bigChancesCreated: number | null;
  bigChancesMissed: number | null;
  cornersFor: number | null;
  firstHalfGoals: number | null;
  secondHalfGoals: number | null;

  // C. Defensive Strength
  xga: number | null;
  homeXGA?: number | null;
  awayXGA?: number | null;
  xgotAgainst: number | null;
  shotsAgainst: number | null;
  shotsOnTargetAgainst?: number | null;
  cleanSheets: number | null;
  failedToScore: number | null;
  cornersAgainst: number | null;
  firstHalfConceded?: number | null;
  secondHalfConceded?: number | null;
  gkSavePct: number | null;
  gkPsxgGa?: number | null;
  defensiveErrors: number | null;

  // Betting Discipline & Hit Rates
  xpts?: number | null;
  cardsPerMatch?: number | null;
  cardsAgainstPerMatch?: number | null;
  bttsPct?: number | null;
  over25Pct?: number | null;

  // D. Tactical Strength
  ppda: number | null;
  opponentPpda: number | null;
  possessionPct: number | null;
  formation: string;
  opponentFormation?: string;
  setPieceGoals: number | null;

  // E. Match Information
  coachName?: string;
  opponentCoachName?: string;
  headToHead: HeadToHeadEntry[];
  injuriesSuspensions: PlayerAbsence[];
  suspendedPlayers?: SuspendedPlayerEntry[];
  substitutions?: SubstitutionEntry[];
  confirmedStartingXI: ConfirmedStartingXI;
  restDays: number | null;
  fixtureCongestion: FixtureCongestionEntry[];
  referee: string;
  weather: string;
  motivation: MotivationLevel | '';
  marketOdds: MarketOdds;

  createdAt: string;
  updatedAt: string;
}

export interface AggregatedTeamProfile {
  team: EplTeam;
  sampleSize: number;
  homeSampleSize: number;
  awaySampleSize: number;
  exactMatchRecord: MatchRecord | null;
  latestRecord: MatchRecord | null;

  // Performance
  last5Matches: [FormToken, FormToken, FormToken, FormToken, FormToken] | null;
  homeAwayPerformance: HomeAway | null;
  goalsScored: number | null;
  goalsConceded: number | null;
  goalsScoredVenue: number | null;
  goalsConcededVenue: number | null;
  pointsPerGame: number | null;
  leaguePosition: number | null;
  opponentStrength: OpponentStrength | null;

  // Attacking
  xg: number | null;
  homeXG?: number | null;
  awayXG?: number | null;
  npXg: number | null;
  xgVenue: number | null;
  xgot: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  bigChancesCreated: number | null;
  bigChancesMissed: number | null;
  cornersFor: number | null;
  firstHalfGoals: number | null;
  secondHalfGoals: number | null;

  // Defensive
  xga: number | null;
  homeXGA?: number | null;
  awayXGA?: number | null;
  xgd: number | null;
  xgaVenue: number | null;
  xgotAgainst: number | null;
  shotsAgainst: number | null;
  shotsOnTargetAgainst: number | null;
  cleanSheets: number | null;
  failedToScore: number | null;
  cornersAgainst: number | null;
  firstHalfConceded: number | null;
  secondHalfConceded: number | null;
  gkSavePct: number | null;
  gkPsxgGa: number | null;
  defensiveErrors: number | null;

  // Discipline & Betting Rates
  xpts: number | null;
  cardsPerMatch: number | null;
  cardsAgainstPerMatch: number | null;
  bttsPct: number | null;
  over25Pct: number | null;

  // Tactical
  ppda: number | null;
  ppdaHigherIsBetter?: boolean;
  opponentPpda: number | null;
  possessionPct: number | null;
  formation: string | null;
  setPieceGoals: number | null;

  // Match Info
  coachName: string | null;
  headToHead: HeadToHeadEntry[];
  injuriesSuspensions: PlayerAbsence[];
  suspendedPlayers: SuspendedPlayerEntry[];
  substitutions: SubstitutionEntry[];
  confirmedStartingXI: ConfirmedStartingXI | null;
  restDays: number | null;
  fixtureCongestion: FixtureCongestionEntry[];
  referee: string | null;
  weather: string | null;
  motivation: MotivationLevel | null;
  marketOdds: MarketOdds | null;

  completenessPct: number;
  populatedFieldsCount: number;
  totalTrackedFields: number;
}

export interface ScorelineProbability {
  homeGoals: number;
  awayGoals: number;
  probability: number;
}

export interface PoissonPrediction {
  available: boolean;
  limitedReasons: string[];
  smallSampleWarning: boolean;
  homeExpectedGoals: number | null;
  awayExpectedGoals: number | null;
  totalExpectedGoals: number | null;
  homeWinProb: number | null;
  drawProb: number | null;
  awayWinProb: number | null;
  doubleChance1X: number | null;
  doubleChanceX2: number | null;
  doubleChance12: number | null;
  over05Prob: number | null;
  over15Prob: number | null;
  over25Prob: number | null;
  over35Prob: number | null;
  under15Prob: number | null;
  under25Prob: number | null;
  under35Prob: number | null;
  bttsYesProb: number | null;
  bttsNoProb: number | null;
  htAvailable: boolean;
  htHomeWinProb: number | null;
  htDrawProb: number | null;
  htAwayWinProb: number | null;
  htOver05Prob: number | null;
  htOver15Prob: number | null;
  cornersAvailable: boolean;
  expectedHomeCorners: number | null;
  expectedAwayCorners: number | null;
  expectedTotalCorners: number | null;
  cornersOver95Prob: number | null;
  cornersUnder95Prob: number | null;
  cardsAvailable: boolean;
  expectedHomeCards: number | null;
  expectedAwayCards: number | null;
  expectedTotalCards: number | null;
  cardsOver35Prob: number | null;
  cardsUnder45Prob: number | null;
  homeToScoreProb: number | null;
  awayToScoreProb: number | null;
  homeCleanSheetProb: number | null;
  awayCleanSheetProb: number | null;
  dnbHomeProb: number | null;
  dnbAwayProb: number | null;
  topScorelines: ScorelineProbability[];
  predictedResult: 'Home Win' | 'Draw' | 'Away Win' | 'Insufficient Data';
  confidence: ConfidenceLevel;
  confidenceScore: number;
  confidenceBreakdown: {
    dataCompleteness: number;
    sampleAdequacy: number;
    statisticalConsistency: number;
    evidenceStrength: number;
  };
}

export interface EngineFindings {
  strongerTeam: string;
  weakerTeam: string;
  attackingAdvantage: string;
  defensiveAdvantage: string;
  tacticalAdvantage: string;
  formAdvantage: string;
  homeAdvantage: string;
  importantMissingPlayers: string[];
  potentialRisks: string[];
  statisticalContradictions: string[];
  missingInformation: string[];
  categorySummaries: Array<{
    category: string;
    assessment: string;
    edge: 'Home' | 'Away' | 'Balanced' | 'Insufficient Data';
  }>;
}

export interface MarketAnalysisItem {
  group:
    | 'Match Result'
    | 'Double Chance'
    | 'Goals'
    | 'Both Teams to Score'
    | 'Half-Time'
    | 'Corners'
    | 'Cards'
    | 'Other Markets';
  market: string;
  probability: number | null;
  supportingStats: string[];
  riskFactors: string[];
  dataCompleteness: number;
  confidence: ConfidenceLevel;
  note: string;
}

export interface SavedAnalysis {
  id: string;
  season: string;
  matchDate: string;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  homeProfileSnapshot: AggregatedTeamProfile;
  awayProfileSnapshot: AggregatedTeamProfile;
  prediction: PoissonPrediction;
  findings: EngineFindings;
  markets: MarketAnalysisItem[];
  actualResultNote: string;
  userNotes: string;
  createdAt: string;
  updatedAt: string;
}

export type StandingSplitKey = 'overall' | 'home' | 'away';

export interface StandingSplit {
  played: number | null;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDifference: number | null;
  points: number | null;
  recentForm: [FormToken, FormToken, FormToken, FormToken, FormToken];
}

export interface TeamPointsEntry {
  team: EplTeam;
  points: number | null;
  played: number | null;
  goalDifference: number | null;
  won?: number | null;
  drawn?: number | null;
  lost?: number | null;
  goalsFor?: number | null;
  goalsAgainst?: number | null;
  recentForm?: [FormToken, FormToken, FormToken, FormToken, FormToken];
  home?: StandingSplit;
  away?: StandingSplit;
  updatedAt: string;
}

export interface WeeklyMatchEntry {
  id: string;
  week: number;
  team: EplTeam;
  opponent: EplTeam;
  homeAway: HomeAway;
  teamGoals: number;
  opponentGoals: number;
  createdAt: string;
}

export interface ExportBundle {
  app: 'EPL ANALYSIS';
  version: number;
  exportedAt: string;
  matchRecords: MatchRecord[];
  savedAnalyses: SavedAnalysis[];
  teamStandings?: TeamPointsEntry[];
  weeklyMatches?: WeeklyMatchEntry[];
}
