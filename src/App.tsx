/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AiTeamView,
  detectUpcomingTargetWeek,
  getTopFiveAiMatches,
} from './components/AiTeamView';
import { DashboardView } from './components/DashboardView';
import { DataEntryView, type FormationSeedRequest, type WorkspaceSection } from './components/DataEntryView';
import { FixturesView } from './components/FixturesView';
import { InvestView } from './components/InvestView';
import { MatchAnalysisView } from './components/MatchAnalysisView';
import { Navbar } from './components/Navbar';
import { PageWatermark } from './components/FootballGraphic';
import { SettingsView } from './components/SettingsView';
import {
  AI_TEAM_SNAPSHOTS_KEY,
  loadPreMatchAiSnapshots,
  syncPreMatchAiSnapshots,
} from './engine/accuracy';
import { DEFAULT_FULL_BACKUP_SEED } from './constants/defaultBackupSeed';
import {
  DATAGAFFER_PPDA_SEED,
  DATAGAFFER_PPDA_W12_SEED,
  DATAGAFFER_PPDA_W14_SEED,
  DATAGAFFER_PPDA_W15_SEED,
  DATAGAFFER_PPDA_W17_SEED,
} from './constants/ppdaSeed';
import {
  FOOTYSTATS_SPLIT_XG_W17_SEED,
  FOOTYSTATS_XPTS_SEED,
  FOOTYSTATS_XPTS_W12_SEED,
  FOOTYSTATS_XPTS_W15_SEED,
  FOOTYSTATS_XPTS_W17_SEED,
} from './constants/footystatsSeed';
import {
  FBREF_POSSESSION_W14_SEED,
  FBREF_SAVE_PCT_W14_SEED,
  FBREF_SHOTS_TOTAL_W14_SEED,
  FBREF_SOTA_TOTAL_W14_SEED,
  FBREF_SOT_TOTAL_W14_SEED,
  FBREF_POSSESSION_W15_SEED,
  FBREF_POSSESSION_W17_SEED,
  FBREF_SAVE_PCT_W17_SEED,
  FBREF_SHOTS_TOTAL_W17_SEED,
  FBREF_SOTA_TOTAL_W17_SEED,
  FBREF_SOT_TOTAL_W17_SEED,
  FBREF_CARDS_PER_MATCH_W17_SEED,
} from './constants/fbrefSeed';
import {
  FOTMOB_BCC_TOTAL_W12_SEED,
  FOTMOB_BCC_TOTAL_W14_SEED,
  FOTMOB_BCM_TOTAL_SEED,
  FOTMOB_BCM_TOTAL_W12_SEED,
  FOTMOB_CORNERS_FOR_TOTAL_W14_SEED,
  FOTMOB_XG_TOTAL_W14_SEED,
  FOTMOB_XGA_TOTAL_W12_SEED,
  FOTMOB_XGA_TOTAL_W14_SEED,
  FOTMOB_XPTS_W14_SEED,
  FOTMOB_XG_TOTAL_W17_SEED,
  FOTMOB_XGA_TOTAL_W17_SEED,
  STATZ_BCM_TOTAL_W14_SEED,
  STATZ_CORNERS_AGAINST_W14_SEED,
  STATZ_CORNERS_FOR_W15_SEED,
  STATZ_CORNERS_AGAINST_W15_SEED,
  STATZ_CORNERS_FOR_W17_SEED,
  STATZ_CORNERS_AGAINST_W17_SEED,
  FOTMOB_BCM_TOTAL_W15_SEED,
  FOTMOB_BCC_TOTAL_W15_SEED,
  FOTMOB_BCM_TOTAL_W17_SEED,
  FOTMOB_BCC_TOTAL_W17_SEED,
} from './constants/fotmobSeed';
import { OPTA_NP_XG_TOTAL_W12_SEED, OPTA_NP_XG_TOTAL_W13_SEED, OPTA_NP_XG_TOTAL_W17_SEED, OPTA_SHOTS_TOTAL_W13_SEED, OPTA_SOT_TOTAL_W13_SEED, OPTA_SP_GOALS_W13_SEED } from './constants/optaSeed';
import {
  W15_REST_DAYS_BATCH1_SEED,
  W15_REST_DAYS_BATCH2_SEED,
  W15_REST_DAYS_BATCH3_SEED,
  W15_REST_DAYS_BATCH4_SEED,
  W16_REST_DAYS_BATCH1_SEED,
  W16_REST_DAYS_BATCH2_SEED,
  W18_REST_DAYS_SEED,
} from './constants/restSeed';
import {
  buildW15CovAvlFormationRecord,
  buildW15CryMunFormationRecord,
  buildW15FulBreFormationRecord,
  buildW15IpsNewFormationRecord,
  buildW15MciCheFormationRecord,
  W16_FORMATION_BUILDERS,
  W18_FORMATION_BUILDERS_BATCH1,
} from './constants/formationSeed';
import {
  STATSNEXT_ADVANCED_SEED,
  STATSNEXT_ADVANCED_DEC19_SEED,
  STATSNEXT_ATTACK_W15_SEED,
  STATSNEXT_CHANCE_QUALITY_W15_SEED,
  STATSNEXT_RESULTS_XG_W15_SEED,
  STATSNEXT_DEFENCE_W15_SEED,
} from './constants/statsnextSeed';
import {
  getWeekDataEntryReadiness,
  SHEET_COLUMN_EDITS_KEY,
  SHEET_COLUMN_WEEKS_KEY,
  syncSheetColumnWeeksFromSeeds,
} from './constants/sheetStatus';
import { EPL_TEAMS, SEASONS, type EplTeam } from './constants/teams';
import {
  CUSTOM_UPCOMING_FIXTURES_KEY,
  loadCustomUpcomingFixtures,
  saveCustomUpcomingFixtures,
} from './constants/upcomingFixtures';
import { WEEK_12_MATCHES_SEED } from './constants/week12Seed';
import { WEEK_13_MATCHES_SEED } from './constants/week13Seed';
import { WEEK_14_MATCHES_SEED } from './constants/week14Seed';
import { WEEK_15_MATCHES_SEED } from './constants/week15Seed';
import { WEEK_16_MATCHES_SEED } from './constants/week16Seed';
import { WEEK_17_MATCHES_SEED } from './constants/week17Seed';
import {
  WHOSCORED_NP_XG_TOTAL_W14_SEED,
  WHOSCORED_SET_PIECE_SEED,
  WHOSCORED_SET_PIECE_W12_SEED,
  WHOSCORED_SET_PIECE_W14_SEED,
  WHOSCORED_SET_PIECE_W15_SEED,
  WHOSCORED_SET_PIECE_W17_SEED,
  WHOSCORED_SHOTS_TOTAL_W14_SEED,
  WHOSCORED_SHOTS_AGAINST_TOTAL_W15_SEED,
  WHOSCORED_XG_TOTAL_SEED,
  WHOSCORED_XG_TOTAL_W12_SEED,
  WHOSCORED_XG_TOTAL_W14_SEED,
} from './constants/whoscoredSeed';
import { buildTeamProfile } from './engine/aggregator';
import { runFootballAnalysisEngine } from './engine/analyzer';
import { evaluateBettingMarkets } from './engine/markets';
import { calculatePoissonPrediction } from './engine/poisson';
import { applyScoreToSplit, applySplitToEntry, readSplitFromEntry } from './engine/standings';
import {
  clearAllDatabaseData,
  deleteAnalysis,
  deleteMatchRecord,
  deleteWeeklyMatch,
  getAllMatchRecords,
  getAllSavedAnalyses,
  getAllTeamStandings,
  getAllWeeklyMatches,
  importDatabaseBundle,
  saveAnalysis,
  saveMatchRecord,
  saveTeamStanding,
  saveWeeklyMatch,
  validateExportBundle,
} from './db/indexedDb';
import type {
  ExportBundle,
  MatchRecord,
  NavSection,
  SavedAnalysis,
  TeamPointsEntry,
  UpcomingFixtureEntry,
  WeeklyMatchEntry,
} from './types/epl';

interface EmbeddedSeedWindow extends Window {
  __EPL_EMBEDDED_BACKUP__?: unknown;
  __EPL_EMBEDDED_SEED_ID__?: string;
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [records, setRecords] = useState<MatchRecord[]>([]);
  const [analyses, setAnalyses] = useState<SavedAnalysis[]>([]);
  const [standings, setStandings] = useState<TeamPointsEntry[]>([]);
  const [weeklyMatches, setWeeklyMatches] = useState<WeeklyMatchEntry[]>([]);
  const [customFixturesByWeek, setCustomFixturesByWeek] = useState<Record<number, UpcomingFixtureEntry[]>>(() =>
    loadCustomUpcomingFixtures()
  );
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  // Match Analysis selection state
  const [selectedHomeTeam, setSelectedHomeTeam] = useState<EplTeam | ''>('');
  const [selectedAwayTeam, setSelectedAwayTeam] = useState<EplTeam | ''>('');
  const [selectedMatchDate, setSelectedMatchDate] = useState<string>('');
  const [editingAnalysis, setEditingAnalysis] = useState<SavedAnalysis | null>(null);
  const [formationSeed, setFormationSeed] = useState<FormationSeedRequest | null>(null);

  const loadAllData = useCallback(async () => {
    try {
      setDbError(null);
      let [loadedRecords, loadedAnalyses, loadedStandings, loadedWeekly] = await Promise.all([
        getAllMatchRecords(),
        getAllSavedAnalyses(),
        getAllTeamStandings(),
        getAllWeeklyMatches(),
      ]);

      if (typeof window !== 'undefined') {
        const win = window as EmbeddedSeedWindow;
        const seedId = win.__EPL_EMBEDDED_SEED_ID__;
        const rawBackup = win.__EPL_EMBEDDED_BACKUP__;
        const isEmptyDb =
          loadedRecords.length === 0 &&
          loadedAnalyses.length === 0 &&
          loadedStandings.length === 0 &&
          loadedWeekly.length === 0;
        const alreadySeeded = seedId
          ? window.localStorage.getItem('epl_offline_seed_id') === seedId
          : false;

        const HISTORICAL_SEED_FLAGS = [
          'epl_datagaffer_ppda_v1',
          'epl_datagaffer_ppda_w12_v1',
          'epl_datagaffer_ppda_w14_v1',
          'epl_whoscored_xg_v1',
          'epl_whoscored_xg_w12_v1',
          'epl_whoscored_w14_v1',
          'epl_whoscored_sp_v1',
          'epl_whoscored_sp_w12_v1',
          'epl_whoscored_npxg_w14_v1',
          'epl_statsnext_advanced_v1',
          'epl_statsnext_shots_v1',
          'epl_footystats_xpts_v1',
          'epl_footystats_xpts_w12_v1',
          'epl_fotmob_bcm_v1',
          'epl_fotmob_bcm_w12_v1',
          'epl_fotmob_xg_table_w14_v1',
          'epl_fotmob_xga_w12_v1',
          'epl_fotmob_bcc_w12_v1',
          'epl_fotmob_bcc_w14_v1',
          'epl_fotmob_corners_for_w14_v1',
          'epl_statz_bcm_w14_v1',
          'epl_statz_corners_against_w14_v1',
          'epl_opta_npxg_w12_v1',
          'epl_opta_attack_w13_v1',
          'epl_fbref_w14_v1',
          'epl_week12_matches_v1',
          'epl_week13_matches_v1',
          'epl_week14_matches_v1',
          'epl_w15_rest_batch1_v1',
          'epl_w15_rest_batch2_v1',
          'epl_w15_rest_batch3_v1',
          'epl_w15_rest_batch4_v1',
          'epl_w15_ips_new_formation_v1',
        ];

        if (rawBackup && isEmptyDb && !alreadySeeded) {
          try {
            const bundle = validateExportBundle(rawBackup);
            await importDatabaseBundle(bundle, 'merge');
            if (seedId) {
              window.localStorage.setItem('epl_offline_seed_id', seedId);
            }
            if ((bundle.weeklyMatches?.length ?? 0) > 0 || bundle.matchRecords.length > 0) {
              window.localStorage.setItem('epl_default_backup_seed_v1', '1');
              for (const flag of HISTORICAL_SEED_FLAGS) {
                window.localStorage.setItem(flag, '1');
              }
            }
            [loadedRecords, loadedAnalyses, loadedStandings, loadedWeekly] = await Promise.all([
              getAllMatchRecords(),
              getAllSavedAnalyses(),
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          } catch {
            // Ignore malformed embedded seed
          }
        } else if (
          window.localStorage.getItem('epl_default_backup_seed_v1') !== '1' &&
          (isEmptyDb || !loadedWeekly.some((w) => w.week <= 11))
        ) {
          try {
            const bundle = validateExportBundle(DEFAULT_FULL_BACKUP_SEED);
            await importDatabaseBundle(bundle, 'replace');
            window.localStorage.setItem('epl_default_backup_seed_v1', '1');
            [loadedRecords, loadedAnalyses, loadedStandings, loadedWeekly] = await Promise.all([
              getAllMatchRecords(),
              getAllSavedAnalyses(),
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
            for (const flag of HISTORICAL_SEED_FLAGS) {
              window.localStorage.setItem(flag, '1');
            }
          } catch {
            // Ignore malformed default backup seed
          }
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_datagaffer_ppda_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedAny = false;

          for (const club of EPL_TEAMS) {
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const alreadyHasPpda = clubRecords.some((r) => r.ppda !== null && r.ppda !== undefined);
            if (alreadyHasPpda) continue;

            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );
            const ppdaVal = DATAGAFFER_PPDA_SEED[club];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                ppda: ppdaVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ppda_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: ppdaVal,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedAny = true;
          }

          window.localStorage.setItem('epl_datagaffer_ppda_v1', '1');
          if (updatedAny) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore PPDA seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_xg_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXg = false;

          for (const club of EPL_TEAMS) {
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const alreadyHasXg = clubRecords.some((r) => r.xg !== null && r.xg !== undefined);
            if (alreadyHasXg) continue;

            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 11;
            const perMatchXg = Number((WHOSCORED_XG_TOTAL_SEED[club] / matchesPlayed).toFixed(2));

            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: perMatchXg,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `xg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: perMatchXg,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXg = true;
          }

          window.localStorage.setItem('epl_whoscored_xg_v1', '1');
          if (updatedXg) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore xG seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statsnext_advanced_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedStats = false;

          for (const club of EPL_TEAMS) {
            const sn = STATSNEXT_ADVANCED_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 11;
            const whoscoredVal = Number((WHOSCORED_XG_TOTAL_SEED[club] / matchesPlayed).toFixed(2));
            const standingGaPerMatch =
              standing?.played && standing.played > 0 && typeof standing.goalsAgainst === 'number'
                ? standing.goalsAgainst / standing.played
                : null;
            const computedPsxgGa =
              standingGaPerMatch !== null
                ? Number((sn.xgotAgainst - standingGaPerMatch).toFixed(2))
                : null;

            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );

            if (existingSheetRec) {
              const shouldSetXg =
                existingSheetRec.xg === null ||
                existingSheetRec.xg === undefined ||
                existingSheetRec.xg === whoscoredVal;
              const nextXg = shouldSetXg ? sn.xg : existingSheetRec.xg;
              const nextXga = existingSheetRec.xga ?? sn.xga;
              const nextNpXg = existingSheetRec.npXg ?? sn.npXg;
              const nextXgot = existingSheetRec.xgot ?? sn.xgot;
              const nextBcc = existingSheetRec.bigChancesCreated ?? sn.bigChancesCreated;
              const nextXgotAgainst = existingSheetRec.xgotAgainst ?? sn.xgotAgainst;
              const nextGkSavePct = existingSheetRec.gkSavePct ?? sn.gkSavePct;
              const nextPoss = existingSheetRec.possessionPct ?? sn.possessionPct;
              const nextPsxgGa = existingSheetRec.gkPsxgGa ?? computedPsxgGa;

              await saveMatchRecord({
                ...existingSheetRec,
                xg: nextXg,
                xga: nextXga,
                npXg: nextNpXg,
                xgot: nextXgot,
                bigChancesCreated: nextBcc,
                xgotAgainst: nextXgotAgainst,
                gkSavePct: nextGkSavePct,
                possessionPct: nextPoss,
                gkPsxgGa: nextPsxgGa,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: sn.xg,
                npXg: sn.npXg,
                xgot: sn.xgot,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: sn.bigChancesCreated,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: sn.xga,
                xgotAgainst: sn.xgotAgainst,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: sn.gkSavePct,
                gkPsxgGa: computedPsxgGa,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: sn.possessionPct,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedStats = true;
          }

          window.localStorage.setItem('epl_statsnext_advanced_v1', '1');
          if (updatedStats) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore StatsNext seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_sp_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedSp = false;

          for (const club of EPL_TEAMS) {
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const alreadyHasSp = clubRecords.some(
              (r) => r.setPieceGoals !== null && r.setPieceGoals !== undefined
            );
            if (alreadyHasSp) continue;

            const spVal = WHOSCORED_SET_PIECE_SEED[club];
            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                setPieceGoals: spVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spVal,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedSp = true;
          }

          window.localStorage.setItem('epl_whoscored_sp_v1', '1');
          if (updatedSp) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore SP seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_footystats_xpts_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXpts = false;

          for (const club of EPL_TEAMS) {
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const alreadyHasXpts = clubRecords.some(
              (r) => r.xpts !== null && r.xpts !== undefined
            );
            if (alreadyHasXpts) continue;

            const xptsVal = FOOTYSTATS_XPTS_SEED[club];
            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xpts: xptsVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `xpts_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: xptsVal,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXpts = true;
          }

          window.localStorage.setItem('epl_footystats_xpts_v1', '1');
          if (updatedXpts) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore xPTS seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_bcm_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBcm = false;

          for (const club of EPL_TEAMS) {
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const alreadyHasBcm = clubRecords.some(
              (r) => r.bigChancesMissed !== null && r.bigChancesMissed !== undefined
            );
            if (alreadyHasBcm) continue;

            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 11;
            const perMatchBcm = Number((FOTMOB_BCM_TOTAL_SEED[club] / matchesPlayed).toFixed(2));

            const existingSheetRec = clubRecords.find(
              (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
            );

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesMissed: perMatchBcm,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: perMatchBcm,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBcm = true;
          }

          window.localStorage.setItem('epl_fotmob_bcm_v1', '1');
          if (updatedBcm) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore BCM seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week12_matches_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week12Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 12) {
              week12Teams.add(wm.team);
              week12Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek12 = false;
          for (let idx = 0; idx < WEEK_12_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_12_MATCHES_SEED[idx];
            if (week12Teams.has(match.home) || week12Teams.has(match.away)) {
              continue;
            }

            const entryId = `week12_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 12,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week12Teams.add(match.home);
            week12Teams.add(match.away);
            addedAnyWeek12 = true;
          }

          window.localStorage.setItem('epl_week12_matches_v1', '1');
          if (addedAnyWeek12) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 12 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_xg_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXgW12 = false;

          for (const club of EPL_TEAMS) {
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 12;
            const perMatchXg = Number((WHOSCORED_XG_TOTAL_W12_SEED[club] / matchesPlayed).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: perMatchXg,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `xg_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: perMatchXg,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXgW12 = true;
          }

          window.localStorage.setItem('epl_whoscored_xg_w12_v1', '1');
          if (updatedXgW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 xG update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_sp_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedSpW12 = false;

          for (const club of EPL_TEAMS) {
            const spVal = WHOSCORED_SET_PIECE_W12_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                setPieceGoals: spVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sp_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spVal,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedSpW12 = true;
          }

          window.localStorage.setItem('epl_whoscored_sp_w12_v1', '1');
          if (updatedSpW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 Set-Piece update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statsnext_shots_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          let updatedShots = false;

          for (const club of EPL_TEAMS) {
            const sn = STATSNEXT_ADVANCED_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                shots: existingSheetRec.shots ?? sn.shots,
                shotsOnTarget: existingSheetRec.shotsOnTarget ?? sn.shotsOnTarget,
                shotsAgainst: existingSheetRec.shotsAgainst ?? sn.shotsAgainst,
                shotsOnTargetAgainst:
                  existingSheetRec.shotsOnTargetAgainst ?? sn.shotsOnTargetAgainst,
                updatedAt: nowIso,
              });
              updatedShots = true;
            }
          }

          window.localStorage.setItem('epl_statsnext_shots_v1', '1');
          if (updatedShots) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore StatsNext shots update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_datagaffer_ppda_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedPpdaW12 = false;

          for (const club of EPL_TEAMS) {
            const ppdaVal = DATAGAFFER_PPDA_W12_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                ppda: ppdaVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ppda_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: ppdaVal,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedPpdaW12 = true;
          }

          window.localStorage.setItem('epl_datagaffer_ppda_w12_v1', '1');
          if (updatedPpdaW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 PPDA update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_footystats_xpts_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXptsW12 = false;

          for (const club of EPL_TEAMS) {
            const xptsVal = FOOTYSTATS_XPTS_W12_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xpts: xptsVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `xpts_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: xptsVal,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXptsW12 = true;
          }

          window.localStorage.setItem('epl_footystats_xpts_w12_v1', '1');
          if (updatedXptsW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 xPTS update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_bcm_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBcmW12 = false;

          for (const club of EPL_TEAMS) {
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 12;
            const perMatchBcm = Number((FOTMOB_BCM_TOTAL_W12_SEED[club] / matchesPlayed).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesMissed: perMatchBcm,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcm_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: perMatchBcm,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBcmW12 = true;
          }

          window.localStorage.setItem('epl_fotmob_bcm_w12_v1', '1');
          if (updatedBcmW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 BCM update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_xga_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXgaW12 = false;

          for (const club of EPL_TEAMS) {
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 12;
            const perMatchXga = Number((FOTMOB_XGA_TOTAL_W12_SEED[club] / matchesPlayed).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xga: perMatchXga,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `xga_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: perMatchXga,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXgaW12 = true;
          }

          window.localStorage.setItem('epl_fotmob_xga_w12_v1', '1');
          if (updatedXgaW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 xGA update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_bcc_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBccW12 = false;

          for (const club of EPL_TEAMS) {
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 12;
            const perMatchBcc = Number((FOTMOB_BCC_TOTAL_W12_SEED[club] / matchesPlayed).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesCreated: perMatchBcc,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcc_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: perMatchBcc,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBccW12 = true;
          }

          window.localStorage.setItem('epl_fotmob_bcc_w12_v1', '1');
          if (updatedBccW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 BCC update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_opta_npxg_w12_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedNpXgW12 = false;

          for (const club of EPL_TEAMS) {
            const standing = loadedStandings.find((s) => s.team === club);
            const matchesPlayed = standing?.played && standing.played > 0 ? standing.played : 12;
            const perMatchNpXg = Number((OPTA_NP_XG_TOTAL_W12_SEED[club] / matchesPlayed).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                npXg: perMatchNpXg,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `npxg_w12_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: perMatchNpXg,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedNpXgW12 = true;
          }

          window.localStorage.setItem('epl_opta_npxg_w12_v1', '1');
          if (updatedNpXgW12) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 12 NP-xG update failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week13_matches_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week13Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 13) {
              week13Teams.add(wm.team);
              week13Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek13 = false;
          for (let idx = 0; idx < WEEK_13_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_13_MATCHES_SEED[idx];
            if (week13Teams.has(match.home) || week13Teams.has(match.away)) {
              continue;
            }

            const entryId = `week13_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 13,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week13Teams.add(match.home);
            week13Teams.add(match.away);
            addedAnyWeek13 = true;
          }

          window.localStorage.setItem('epl_week13_matches_v1', '1');
          if (addedAnyWeek13) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 13 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week14_matches_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week14Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 14) {
              week14Teams.add(wm.team);
              week14Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek14 = false;
          for (let idx = 0; idx < WEEK_14_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_14_MATCHES_SEED[idx];
            if (week14Teams.has(match.home) || week14Teams.has(match.away)) {
              continue;
            }

            const entryId = `week14_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 14,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week14Teams.add(match.home);
            week14Teams.add(match.away);
            addedAnyWeek14 = true;
          }

          window.localStorage.setItem('epl_week14_matches_v1', '1');
          if (addedAnyWeek14) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 14 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_xg_table_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedW14XgTable = false;

          for (const club of EPL_TEAMS) {
            const perMatchXg = Number((FOTMOB_XG_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const perMatchXga = Number((FOTMOB_XGA_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const xptsVal = FOTMOB_XPTS_W14_SEED[club];

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: perMatchXg,
                xga: perMatchXga,
                xpts: xptsVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `fotmob_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: perMatchXg,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: perMatchXga,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: xptsVal,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedW14XgTable = true;
          }

          window.localStorage.setItem('epl_fotmob_xg_table_w14_v1', '1');
          if (updatedW14XgTable) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 FotMob xG table seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_opta_attack_w13_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedOptaW13 = false;

          for (const club of EPL_TEAMS) {
            const perMatchNpXg = Number((OPTA_NP_XG_TOTAL_W13_SEED[club] / 13).toFixed(2));
            const perMatchShots = Number((OPTA_SHOTS_TOTAL_W13_SEED[club] / 13).toFixed(1));
            const perMatchSot = Number((OPTA_SOT_TOTAL_W13_SEED[club] / 13).toFixed(1));
            const spGoals = OPTA_SP_GOALS_W13_SEED[club];

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                npXg: perMatchNpXg,
                shots: perMatchShots,
                shotsOnTarget: perMatchSot,
                setPieceGoals: spGoals,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `opta_w13_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: perMatchNpXg,
                xgot: null,
                shots: perMatchShots,
                shotsOnTarget: perMatchSot,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spGoals,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedOptaW13 = true;
          }

          window.localStorage.setItem('epl_opta_attack_w13_v1', '1');
          if (updatedOptaW13) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 13 Opta attacking seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_bcc_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBccW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchBcc = Number((FOTMOB_BCC_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesCreated: perMatchBcc,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcc_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: perMatchBcc,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBccW14 = true;
          }

          window.localStorage.setItem('epl_fotmob_bcc_w14_v1', '1');
          if (updatedBccW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 BCC seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_datagaffer_ppda_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedPpdaW14 = false;

          for (const club of EPL_TEAMS) {
            const ppdaVal = DATAGAFFER_PPDA_W14_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                ppda: ppdaVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ppda_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: ppdaVal,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedPpdaW14 = true;
          }

          window.localStorage.setItem('epl_datagaffer_ppda_w14_v1', '1');
          if (updatedPpdaW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 PPDA seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedWhoScoredW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchXg = Number((WHOSCORED_XG_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const perMatchShots = Number((WHOSCORED_SHOTS_TOTAL_W14_SEED[club] / 14).toFixed(1));
            const spGoals = WHOSCORED_SET_PIECE_W14_SEED[club];

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: perMatchXg,
                shots: perMatchShots,
                setPieceGoals: spGoals,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ws_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: perMatchXg,
                npXg: null,
                xgot: null,
                shots: perMatchShots,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spGoals,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedWhoScoredW14 = true;
          }

          window.localStorage.setItem('epl_whoscored_w14_v1', '1');
          if (updatedWhoScoredW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 WhoScored seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fbref_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedFbrefW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchShots = Number((FBREF_SHOTS_TOTAL_W14_SEED[club] / 14).toFixed(1));
            const perMatchSot = Number((FBREF_SOT_TOTAL_W14_SEED[club] / 14).toFixed(1));
            const perMatchSota = Number((FBREF_SOTA_TOTAL_W14_SEED[club] / 14).toFixed(1));
            const savePctVal = FBREF_SAVE_PCT_W14_SEED[club];
            const possVal = FBREF_POSSESSION_W14_SEED[club];

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                shots: perMatchShots,
                shotsOnTarget: perMatchSot,
                shotsOnTargetAgainst: perMatchSota,
                gkSavePct: savePctVal,
                possessionPct: possVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `fbref_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: perMatchShots,
                shotsOnTarget: perMatchSot,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: perMatchSota,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: savePctVal,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: possVal,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedFbrefW14 = true;
          }

          window.localStorage.setItem('epl_fbref_w14_v1', '1');
          if (updatedFbrefW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 FBref seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statz_bcm_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBcmW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchBcm = Number((STATZ_BCM_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesMissed: perMatchBcm,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcm_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: perMatchBcm,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBcmW14 = true;
          }

          window.localStorage.setItem('epl_statz_bcm_w14_v1', '1');
          if (updatedBcmW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 BCM seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_npxg_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedNpXgW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchNpXg = Number((WHOSCORED_NP_XG_TOTAL_W14_SEED[club] / 14).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                npXg: perMatchNpXg,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `npxg_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: perMatchNpXg,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedNpXgW14 = true;
          }

          window.localStorage.setItem('epl_whoscored_npxg_w14_v1', '1');
          if (updatedNpXgW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 WhoScored NP-xG seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_fotmob_corners_for_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedCornersForW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchCor = Number((FOTMOB_CORNERS_FOR_TOTAL_W14_SEED[club] / 14).toFixed(1));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                cornersFor: perMatchCor,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `cor_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: perMatchCor,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedCornersForW14 = true;
          }

          window.localStorage.setItem('epl_fotmob_corners_for_w14_v1', '1');
          if (updatedCornersForW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 Corners For seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statz_corners_against_w14_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedCornersAgainstW14 = false;

          for (const club of EPL_TEAMS) {
            const perMatchCorA = STATZ_CORNERS_AGAINST_W14_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                cornersAgainst: perMatchCorA,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `cora_w14_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: perMatchCorA,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedCornersAgainstW14 = true;
          }

          window.localStorage.setItem('epl_statz_corners_against_w14_v1', '1');
          if (updatedCornersAgainstW14) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 14 Corners Against seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_rest_batch1_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedRestBatch1 = false;

          for (const [clubKey, restVal] of Object.entries(W15_REST_DAYS_BATCH1_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedRestBatch1 = true;
          }

          window.localStorage.setItem('epl_w15_rest_batch1_v1', '1');
          if (updatedRestBatch1) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore W15 rest batch 1 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_rest_batch2_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedRestBatch2 = false;

          for (const [clubKey, restVal] of Object.entries(W15_REST_DAYS_BATCH2_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w15_b2_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedRestBatch2 = true;
          }

          window.localStorage.setItem('epl_w15_rest_batch2_v1', '1');
          if (updatedRestBatch2) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore W15 rest batch 2 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_rest_batch3_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedRestBatch3 = false;

          for (const [clubKey, restVal] of Object.entries(W15_REST_DAYS_BATCH3_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w15_b3_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedRestBatch3 = true;
          }

          window.localStorage.setItem('epl_w15_rest_batch3_v1', '1');
          if (updatedRestBatch3) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore W15 rest batch 3 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_rest_batch4_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedRestBatch4 = false;

          for (const [clubKey, restVal] of Object.entries(W15_REST_DAYS_BATCH4_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w15_b4_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedRestBatch4 = true;
          }

          window.localStorage.setItem('epl_w15_rest_batch4_v1', '1');
          if (updatedRestBatch4) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore W15 rest batch 4 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_ips_new_formation_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const existingMatchup = loadedRecords.find(
            (r) =>
              ((r.team === 'Ipswich Town' && r.opponent === 'Newcastle United') ||
                (r.team === 'Newcastle United' && r.opponent === 'Ipswich Town')) &&
              r.matchDate === '2026-12-12'
          );

          if (
            !existingMatchup ||
            (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
          ) {
            const seedRecord = buildW15IpsNewFormationRecord(nowIso);
            if (existingMatchup) {
              await saveMatchRecord({
                ...existingMatchup,
                team: 'Ipswich Town',
                opponent: 'Newcastle United',
                homeAway: 'Home',
                matchDate: '2026-12-12',
                formation: seedRecord.formation,
                opponentFormation: seedRecord.opponentFormation,
                coachName: seedRecord.coachName,
                opponentCoachName: seedRecord.opponentCoachName,
                injuriesSuspensions: seedRecord.injuriesSuspensions,
                suspendedPlayers: seedRecord.suspendedPlayers,
                substitutions: seedRecord.substitutions,
                confirmedStartingXI: seedRecord.confirmedStartingXI,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord(seedRecord);
            }
            loadedRecords = await getAllMatchRecords();
          }

          window.localStorage.setItem('epl_w15_ips_new_formation_v1', '1');
        } catch {
          // Ignore W15 Ipswich vs Newcastle formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_mci_che_formation_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const existingMatchup = loadedRecords.find(
            (r) =>
              ((r.team === 'Manchester City' && r.opponent === 'Chelsea') ||
                (r.team === 'Chelsea' && r.opponent === 'Manchester City')) &&
              r.matchDate === '2026-12-12'
          );

          if (
            !existingMatchup ||
            (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
          ) {
            const seedRecord = buildW15MciCheFormationRecord(nowIso);
            if (existingMatchup) {
              await saveMatchRecord({
                ...existingMatchup,
                team: 'Manchester City',
                opponent: 'Chelsea',
                homeAway: 'Home',
                matchDate: '2026-12-12',
                formation: seedRecord.formation,
                opponentFormation: seedRecord.opponentFormation,
                coachName: seedRecord.coachName,
                opponentCoachName: seedRecord.opponentCoachName,
                injuriesSuspensions: seedRecord.injuriesSuspensions,
                suspendedPlayers: seedRecord.suspendedPlayers,
                substitutions: seedRecord.substitutions,
                confirmedStartingXI: seedRecord.confirmedStartingXI,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord(seedRecord);
            }
            loadedRecords = await getAllMatchRecords();
          }

          window.localStorage.setItem('epl_w15_mci_che_formation_v1', '1');
        } catch {
          // Ignore W15 Man City vs Chelsea formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_cov_avl_formation_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const existingMatchup = loadedRecords.find(
            (r) =>
              ((r.team === 'Coventry City' && r.opponent === 'Aston Villa') ||
                (r.team === 'Aston Villa' && r.opponent === 'Coventry City')) &&
              r.matchDate === '2026-12-13'
          );

          if (
            !existingMatchup ||
            (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
          ) {
            const seedRecord = buildW15CovAvlFormationRecord(nowIso);
            if (existingMatchup) {
              await saveMatchRecord({
                ...existingMatchup,
                team: 'Coventry City',
                opponent: 'Aston Villa',
                homeAway: 'Home',
                matchDate: '2026-12-13',
                formation: seedRecord.formation,
                opponentFormation: seedRecord.opponentFormation,
                coachName: seedRecord.coachName,
                opponentCoachName: seedRecord.opponentCoachName,
                injuriesSuspensions: seedRecord.injuriesSuspensions,
                suspendedPlayers: seedRecord.suspendedPlayers,
                substitutions: seedRecord.substitutions,
                confirmedStartingXI: seedRecord.confirmedStartingXI,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord(seedRecord);
            }
            loadedRecords = await getAllMatchRecords();
          }

          window.localStorage.setItem('epl_w15_cov_avl_formation_v1', '1');
        } catch {
          // Ignore W15 Coventry vs Aston Villa formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_ars_bou_remove_v2') !== '1') {
        try {
          const arsBouRecords = loadedRecords.filter(
            (r) =>
              r.id === 'formation_w15_ars_bou_20261213' ||
              (((r.team === 'Arsenal' && r.opponent === 'Bournemouth') ||
                (r.team === 'Bournemouth' && r.opponent === 'Arsenal')) &&
                (r.matchResult === 'Upcoming' || !r.matchDate || r.matchDate === '2026-12-13'))
          );
          let removedAny = false;
          for (const rec of arsBouRecords) {
            await deleteMatchRecord(rec.id);
            removedAny = true;
          }
          if (removedAny) {
            loadedRecords = await getAllMatchRecords();
          }

          const arsBouAnalyses = loadedAnalyses.filter(
            (a) =>
              (a.homeTeam === 'Arsenal' && a.awayTeam === 'Bournemouth') ||
              (a.homeTeam === 'Bournemouth' && a.awayTeam === 'Arsenal')
          );
          let removedAnalysis = false;
          for (const an of arsBouAnalyses) {
            await deleteAnalysis(an.id);
            removedAnalysis = true;
          }
          if (removedAnalysis) {
            loadedAnalyses = await getAllSavedAnalyses();
          }

          window.localStorage.removeItem('epl_w15_ars_bou_formation_v1');
          window.localStorage.setItem('epl_w15_ars_bou_remove_v2', '1');
        } catch {
          // Ignore W15 Arsenal vs Bournemouth removal failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_ful_bre_formation_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const existingMatchup = loadedRecords.find(
            (r) =>
              ((r.team === 'Fulham' && r.opponent === 'Brentford') ||
                (r.team === 'Brentford' && r.opponent === 'Fulham')) &&
              r.matchDate === '2026-12-12'
          );

          if (
            !existingMatchup ||
            (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
          ) {
            const seedRecord = buildW15FulBreFormationRecord(nowIso);
            if (existingMatchup) {
              await saveMatchRecord({
                ...existingMatchup,
                team: 'Fulham',
                opponent: 'Brentford',
                homeAway: 'Home',
                matchDate: '2026-12-12',
                formation: seedRecord.formation,
                opponentFormation: seedRecord.opponentFormation,
                coachName: seedRecord.coachName,
                opponentCoachName: seedRecord.opponentCoachName,
                injuriesSuspensions: seedRecord.injuriesSuspensions,
                suspendedPlayers: seedRecord.suspendedPlayers,
                substitutions: seedRecord.substitutions,
                confirmedStartingXI: seedRecord.confirmedStartingXI,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord(seedRecord);
            }
            loadedRecords = await getAllMatchRecords();
          }

          window.localStorage.setItem('epl_w15_ful_bre_formation_v1', '1');
        } catch {
          // Ignore W15 Fulham vs Brentford formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w15_cry_mun_formation_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const existingMatchup = loadedRecords.find(
            (r) =>
              ((r.team === 'Crystal Palace' && r.opponent === 'Manchester United') ||
                (r.team === 'Manchester United' && r.opponent === 'Crystal Palace')) &&
              r.matchDate === '2026-12-14'
          );

          if (
            !existingMatchup ||
            (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
          ) {
            const seedRecord = buildW15CryMunFormationRecord(nowIso);
            if (existingMatchup) {
              await saveMatchRecord({
                ...existingMatchup,
                team: 'Crystal Palace',
                opponent: 'Manchester United',
                homeAway: 'Home',
                matchDate: '2026-12-14',
                formation: seedRecord.formation,
                opponentFormation: seedRecord.opponentFormation,
                coachName: seedRecord.coachName,
                opponentCoachName: seedRecord.opponentCoachName,
                injuriesSuspensions: seedRecord.injuriesSuspensions,
                suspendedPlayers: seedRecord.suspendedPlayers,
                substitutions: seedRecord.substitutions,
                confirmedStartingXI: seedRecord.confirmedStartingXI,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord(seedRecord);
            }
            loadedRecords = await getAllMatchRecords();
          }

          window.localStorage.setItem('epl_w15_cry_mun_formation_v1', '1');
        } catch {
          // Ignore W15 Crystal Palace vs Manchester United formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week15_matches_v1') !== '1') {
        try {
          const existingSnapshots = loadPreMatchAiSnapshots();
          if (!existingSnapshots.some((s) => s.week === 15)) {
            const preMatchW15Top5 = getTopFiveAiMatches(
              15,
              loadedRecords,
              loadedStandings,
              loadedWeekly
            );
            syncPreMatchAiSnapshots(15, preMatchW15Top5, loadedWeekly);
          }

          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week15Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 15) {
              week15Teams.add(wm.team);
              week15Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek15 = false;
          for (let idx = 0; idx < WEEK_15_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_15_MATCHES_SEED[idx];
            if (week15Teams.has(match.home) || week15Teams.has(match.away)) {
              continue;
            }

            const entryId = `week15_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 15,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week15Teams.add(match.home);
            week15Teams.add(match.away);
            addedAnyWeek15 = true;
          }

          window.localStorage.setItem('epl_week15_matches_v1', '1');
          if (addedAnyWeek15) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 15 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statsnext_attack_w15_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedStatsnextW15 = false;

          for (const club of EPL_TEAMS) {
            const snAttack = STATSNEXT_ATTACK_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                shots: snAttack.shots,
                shotsOnTarget: snAttack.shotsOnTarget,
                bigChancesCreated: snAttack.bigChancesCreated,
                npXg: snAttack.npXg,
                xgot: snAttack.xgot,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_attack_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: snAttack.npXg,
                xgot: snAttack.xgot,
                shots: snAttack.shots,
                shotsOnTarget: snAttack.shotsOnTarget,
                bigChancesCreated: snAttack.bigChancesCreated,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedStatsnextW15 = true;
          }

          window.localStorage.setItem('epl_statsnext_attack_w15_v1', '1');
          if (updatedStatsnextW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 StatsNext Attack seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_statsnext_chance_quality_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedCqW15 = false;

          for (const club of EPL_TEAMS) {
            const snCq = STATSNEXT_CHANCE_QUALITY_W15_SEED[club];
            const standing = loadedStandings.find((s) => s.team === club);
            const standingGaPerMatch =
              standing?.played && standing.played > 0 && typeof standing.goalsAgainst === 'number'
                ? standing.goalsAgainst / standing.played
                : null;
            const computedPsxgGa =
              standingGaPerMatch !== null
                ? Number((snCq.xgotAgainst - standingGaPerMatch).toFixed(2))
                : null;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xgot: snCq.xgot,
                xgotAgainst: snCq.xgotAgainst,
                gkPsxgGa: computedPsxgGa ?? existingSheetRec.gkPsxgGa,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_cq_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: snCq.xgot,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: snCq.xgotAgainst,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: computedPsxgGa,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedCqW15 = true;
          }

          window.localStorage.setItem('epl_statsnext_chance_quality_w15_v1', '1');
          if (updatedCqW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 StatsNext Chance Quality seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statsnext_xg_w15_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXgW15 = false;

          for (const club of EPL_TEAMS) {
            const snXg = STATSNEXT_RESULTS_XG_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: snXg.xg,
                xga: snXg.xga,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_xg_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: snXg.xg,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: snXg.xga,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXgW15 = true;
          }

          window.localStorage.setItem('epl_statsnext_xg_w15_v1', '1');
          if (updatedXgW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 StatsNext xG/xGA seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_datagaffer_ppda_w15_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedPpdaW15 = false;

          for (const club of EPL_TEAMS) {
            const ppdaVal = DATAGAFFER_PPDA_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                ppda: ppdaVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ppda_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: ppdaVal,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedPpdaW15 = true;
          }

          window.localStorage.setItem('epl_datagaffer_ppda_w15_v1', '1');
          if (updatedPpdaW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 DataGaffer PPDA seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_whoscored_shots_against_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedShotsAgainstW15 = false;

          for (const club of EPL_TEAMS) {
            const perMatchShotsAgainst = Number(
              (WHOSCORED_SHOTS_AGAINST_TOTAL_W15_SEED[club] / 15).toFixed(1)
            );
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                shotsAgainst: perMatchShotsAgainst,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ws_sa_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: perMatchShotsAgainst,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedShotsAgainstW15 = true;
          }

          window.localStorage.setItem('epl_whoscored_shots_against_w15_v1', '1');
          if (updatedShotsAgainstW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 WhoScored Shots Against seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_whoscored_sp_w15_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedSpW15 = false;

          for (const club of EPL_TEAMS) {
            const spGoals = WHOSCORED_SET_PIECE_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                setPieceGoals: spGoals,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ws_sp_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spGoals,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedSpW15 = true;
          }

          window.localStorage.setItem('epl_whoscored_sp_w15_v1', '1');
          if (updatedSpW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 WhoScored Set-Piece seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_statz_corners_w15_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedCornersW15 = false;

          for (const club of EPL_TEAMS) {
            const perMatchCor = STATZ_CORNERS_FOR_W15_SEED[club];
            const perMatchCorA = STATZ_CORNERS_AGAINST_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                cornersFor: perMatchCor,
                cornersAgainst: perMatchCorA,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `statz_cor_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: perMatchCor,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: perMatchCorA,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedCornersW15 = true;
          }

          window.localStorage.setItem('epl_statz_corners_w15_v1', '1');
          if (updatedCornersW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 Statz.ai Corners seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_fotmob_big_chances_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBigChancesW15 = false;

          for (const club of EPL_TEAMS) {
            const perMatchBcc = Number((FOTMOB_BCC_TOTAL_W15_SEED[club] / 15).toFixed(2));
            const perMatchBcm = Number((FOTMOB_BCM_TOTAL_W15_SEED[club] / 15).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesCreated: perMatchBcc,
                bigChancesMissed: perMatchBcm,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `fm_bc_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: perMatchBcc,
                bigChancesMissed: perMatchBcm,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBigChancesW15 = true;
          }

          window.localStorage.setItem('epl_fotmob_big_chances_w15_v1', '1');
          if (updatedBigChancesW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 FotMob Big Chances seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_statsnext_defence_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedDefenceW15 = false;

          for (const club of EPL_TEAMS) {
            const snDef = STATSNEXT_DEFENCE_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                shotsAgainst: snDef.shotsAgainst,
                shotsOnTargetAgainst: snDef.shotsOnTargetAgainst,
                gkSavePct: snDef.gkSavePct,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_def_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: snDef.shotsAgainst,
                shotsOnTargetAgainst: snDef.shotsOnTargetAgainst,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: snDef.gkSavePct,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedDefenceW15 = true;
          }

          window.localStorage.setItem('epl_statsnext_defence_w15_v1', '1');
          if (updatedDefenceW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 StatsNext Defence seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w16_rest_batch1_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedW16Rest1 = false;

          for (const [clubKey, restVal] of Object.entries(W16_REST_DAYS_BATCH1_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w16_b1_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedW16Rest1 = true;
          }

          window.localStorage.setItem('epl_w16_rest_batch1_v1', '1');
          if (updatedW16Rest1) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 16 Rest Batch 1 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_w16_rest_batch2_v1') !== '1') {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedW16Rest2 = false;

          for (const [clubKey, restVal] of Object.entries(W16_REST_DAYS_BATCH2_SEED)) {
            const club = clubKey as EplTeam;
            if (typeof restVal !== 'number') continue;

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w16_b2_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedW16Rest2 = true;
          }

          window.localStorage.setItem('epl_w16_rest_batch2_v1', '1');
          if (updatedW16Rest2) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 16 Rest Batch 2 seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_footystats_xpts_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedXptsW15 = false;

          for (const club of EPL_TEAMS) {
            const xptsVal = FOOTYSTATS_XPTS_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xpts: xptsVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `fs_xpts_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: xptsVal,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedXptsW15 = true;
          }

          window.localStorage.setItem('epl_footystats_xpts_w15_v1', '1');
          if (updatedXptsW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 FootyStats xPTS seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_fbref_possession_w15_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedPossW15 = false;

          for (const club of EPL_TEAMS) {
            const possVal = FBREF_POSSESSION_W15_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                possessionPct: possVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `fbref_poss_w15_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: possVal,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedPossW15 = true;
          }

          window.localStorage.setItem('epl_fbref_possession_w15_v1', '1');
          if (updatedPossW15) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 15 FBref Possession seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_w16_formations_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          let updatedW16Formations = false;
          let updatedW16Analyses = false;

          for (const buildSeed of W16_FORMATION_BUILDERS) {
            const seedRecord = buildSeed(nowIso);
            const existingMatchup = loadedRecords.find(
              (r) =>
                ((r.team === seedRecord.team && r.opponent === seedRecord.opponent) ||
                  (r.team === seedRecord.opponent && r.opponent === seedRecord.team)) &&
                r.matchDate === seedRecord.matchDate
            );

            if (
              !existingMatchup ||
              (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
            ) {
              if (existingMatchup) {
                await saveMatchRecord({
                  ...existingMatchup,
                  team: seedRecord.team,
                  opponent: seedRecord.opponent,
                  homeAway: 'Home',
                  matchDate: seedRecord.matchDate,
                  formation: seedRecord.formation,
                  opponentFormation: seedRecord.opponentFormation,
                  coachName: seedRecord.coachName,
                  opponentCoachName: seedRecord.opponentCoachName,
                  injuriesSuspensions: seedRecord.injuriesSuspensions,
                  suspendedPlayers: seedRecord.suspendedPlayers,
                  substitutions: seedRecord.substitutions,
                  confirmedStartingXI: seedRecord.confirmedStartingXI,
                  updatedAt: nowIso,
                });
              } else {
                await saveMatchRecord(seedRecord);
              }
              updatedW16Formations = true;
            }
          }

          if (updatedW16Formations) {
            loadedRecords = await getAllMatchRecords();
          }

          const readinessW16 = getWeekDataEntryReadiness(16, loadedWeekly, loadedRecords);
          if (readinessW16.isReady) {
            for (let idx = 0; idx < W16_FORMATION_BUILDERS.length; idx += 1) {
              const seedRecord = W16_FORMATION_BUILDERS[idx](nowIso);
              const homeTeam = seedRecord.team as EplTeam;
              const awayTeam = seedRecord.opponent as EplTeam;
              const matchDate = seedRecord.matchDate;

              const homeProfile = buildTeamProfile(
                homeTeam,
                'Home',
                matchDate,
                awayTeam,
                loadedRecords,
                loadedStandings,
                loadedWeekly
              );
              const awayProfile = buildTeamProfile(
                awayTeam,
                'Away',
                matchDate,
                homeTeam,
                loadedRecords,
                loadedStandings,
                loadedWeekly
              );
              const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
              const findings = runFootballAnalysisEngine(homeProfile, awayProfile, prediction);
              const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

              const existingAnalysis = loadedAnalyses.find(
                (a) =>
                  a.homeTeam === homeTeam &&
                  a.awayTeam === awayTeam &&
                  a.matchDate === matchDate
              );
              const analysisTime = new Date(Date.now() + idx).toISOString();

              await saveAnalysis({
                id: existingAnalysis ? existingAnalysis.id : `analysis_w16_${seedRecord.id}`,
                season: SEASONS[0],
                matchDate,
                homeTeam,
                awayTeam,
                homeProfileSnapshot: homeProfile,
                awayProfileSnapshot: awayProfile,
                prediction,
                findings,
                markets,
                actualResultNote: existingAnalysis?.actualResultNote ?? '',
                userNotes: existingAnalysis?.userNotes ?? '',
                createdAt: existingAnalysis ? existingAnalysis.createdAt : analysisTime,
                updatedAt: analysisTime,
              });
              updatedW16Analyses = true;
            }

            if (updatedW16Analyses) {
              loadedAnalyses = await getAllSavedAnalyses();
            }
          }

          window.localStorage.setItem('epl_w16_formations_v1', '1');
        } catch {
          // Ignore Week 16 formation seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week16_matches_v1') !== '1') {
        try {
          const existingSnapshots = loadPreMatchAiSnapshots();
          if (!existingSnapshots.some((s) => s.week === 16)) {
            const preMatchW16Top5 = getTopFiveAiMatches(
              16,
              loadedRecords,
              loadedStandings,
              loadedWeekly
            );
            syncPreMatchAiSnapshots(16, preMatchW16Top5, loadedWeekly);
          }

          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week16Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 16) {
              week16Teams.add(wm.team);
              week16Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek16 = false;
          for (let idx = 0; idx < WEEK_16_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_16_MATCHES_SEED[idx];
            if (week16Teams.has(match.home) || week16Teams.has(match.away)) {
              continue;
            }

            const entryId = `week16_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 16,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week16Teams.add(match.home);
            week16Teams.add(match.away);
            addedAnyWeek16 = true;
          }

          window.localStorage.setItem('epl_week16_matches_v1', '1');
          if (addedAnyWeek16) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 16 seed failure
        }
      }

      if (typeof window !== 'undefined' && window.localStorage.getItem('epl_week17_matches_v1') !== '1') {
        try {
          const existingSnapshots = loadPreMatchAiSnapshots();
          if (!existingSnapshots.some((s) => s.week === 17)) {
            const preMatchW17Top5 = getTopFiveAiMatches(
              17,
              loadedRecords,
              loadedStandings,
              loadedWeekly
            );
            syncPreMatchAiSnapshots(17, preMatchW17Top5, loadedWeekly);
          }

          const nowIso = new Date().toISOString();
          const standingMap = new Map<EplTeam, TeamPointsEntry>();
          for (const st of loadedStandings) {
            standingMap.set(st.team, st);
          }

          const week17Teams = new Set<EplTeam>();
          for (const wm of loadedWeekly) {
            if (wm.week === 17) {
              week17Teams.add(wm.team);
              week17Teams.add(wm.opponent);
            }
          }

          let addedAnyWeek17 = false;
          for (let idx = 0; idx < WEEK_17_MATCHES_SEED.length; idx += 1) {
            const match = WEEK_17_MATCHES_SEED[idx];
            if (week17Teams.has(match.home) || week17Teams.has(match.away)) {
              continue;
            }

            const entryId = `week17_${match.home.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${match.away.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
            await saveWeeklyMatch({
              id: entryId,
              week: 17,
              team: match.home,
              opponent: match.away,
              homeAway: 'Home',
              teamGoals: match.homeGoals,
              opponentGoals: match.awayGoals,
              createdAt: new Date(Date.now() + idx).toISOString(),
            });

            const homeExisting = standingMap.get(match.home);
            let updatedHome = applySplitToEntry(
              homeExisting,
              match.home,
              'overall',
              applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), match.homeGoals, match.awayGoals)
            );
            updatedHome = applySplitToEntry(
              updatedHome,
              match.home,
              'home',
              applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), match.homeGoals, match.awayGoals)
            );
            updatedHome = { ...updatedHome, updatedAt: nowIso };
            standingMap.set(match.home, updatedHome);
            await saveTeamStanding(updatedHome);

            const awayExisting = standingMap.get(match.away);
            let updatedAway = applySplitToEntry(
              awayExisting,
              match.away,
              'overall',
              applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), match.awayGoals, match.homeGoals)
            );
            updatedAway = applySplitToEntry(
              updatedAway,
              match.away,
              'away',
              applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), match.awayGoals, match.homeGoals)
            );
            updatedAway = { ...updatedAway, updatedAt: nowIso };
            standingMap.set(match.away, updatedAway);
            await saveTeamStanding(updatedAway);

            week17Teams.add(match.home);
            week17Teams.add(match.away);
            addedAnyWeek17 = true;
          }

          window.localStorage.setItem('epl_week17_matches_v1', '1');
          if (addedAnyWeek17) {
            [loadedStandings, loadedWeekly] = await Promise.all([
              getAllTeamStandings(),
              getAllWeeklyMatches(),
            ]);
          }
        } catch {
          // Ignore Week 17 seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_statsnext_advanced_dec19_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedStatsnextDec19 = false;

          for (const club of EPL_TEAMS) {
            const sn = STATSNEXT_ADVANCED_DEC19_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: sn.xg,
                xga: sn.xga,
                npXg: sn.npXg,
                xgot: sn.xgot,
                xgotAgainst: sn.xgotAgainst,
                shots: sn.shots,
                shotsOnTarget: sn.shotsOnTarget,
                bigChancesCreated: sn.bigChancesCreated,
                shotsAgainst: sn.shotsAgainst,
                shotsOnTargetAgainst: sn.shotsOnTargetAgainst,
                gkSavePct: sn.gkSavePct,
                possessionPct: sn.possessionPct,
                cornersFor: sn.cornersFor,
                cornersAgainst: sn.cornersAgainst,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `sn_adv_dec19_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: sn.xg,
                npXg: sn.npXg,
                xgot: sn.xgot,
                shots: sn.shots,
                shotsOnTarget: sn.shotsOnTarget,
                bigChancesCreated: sn.bigChancesCreated,
                bigChancesMissed: null,
                cornersFor: sn.cornersFor,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: sn.xga,
                xgotAgainst: sn.xgotAgainst,
                shotsAgainst: sn.shotsAgainst,
                shotsOnTargetAgainst: sn.shotsOnTargetAgainst,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: sn.cornersAgainst,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: sn.gkSavePct,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: sn.possessionPct,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedStatsnextDec19 = true;
          }

          window.localStorage.setItem('epl_statsnext_advanced_dec19_v1', '1');
          if (updatedStatsnextDec19) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore StatsNext Dec 19 seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_whoscored_sp_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedSpW17 = false;

          for (const club of EPL_TEAMS) {
            const spGoals = WHOSCORED_SET_PIECE_W17_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                setPieceGoals: spGoals,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ws_sp_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: spGoals,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedSpW17 = true;
          }

          window.localStorage.setItem('epl_whoscored_sp_w17_v1', '1');
          if (updatedSpW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 17 WhoScored Set-Piece seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_datagaffer_ppda_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedPpdaW17 = false;

          for (const club of EPL_TEAMS) {
            const ppdaVal = DATAGAFFER_PPDA_W17_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                ppda: ppdaVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `ppda_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: ppdaVal,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedPpdaW17 = true;
          }

          window.localStorage.setItem('epl_datagaffer_ppda_w17_v1', '1');
          if (updatedPpdaW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 17 DataGaffer PPDA seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_w17_screenshots_bundle_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedW17Bundle = false;

          for (const club of EPL_TEAMS) {
            const perMatchXg = Number((FOTMOB_XG_TOTAL_W17_SEED[club] / 17).toFixed(2));
            const perMatchXga = Number((FOTMOB_XGA_TOTAL_W17_SEED[club] / 17).toFixed(2));
            const xptsVal = FOOTYSTATS_XPTS_W17_SEED[club];
            const cornersForVal = STATZ_CORNERS_FOR_W17_SEED[club];
            const cornersAgainstVal = STATZ_CORNERS_AGAINST_W17_SEED[club];
            const possVal = FBREF_POSSESSION_W17_SEED[club];
            const shotsVal = Number((FBREF_SHOTS_TOTAL_W17_SEED[club] / 17).toFixed(1));
            const sotVal = Number((FBREF_SOT_TOTAL_W17_SEED[club] / 17).toFixed(1));
            const sotaVal = Number((FBREF_SOTA_TOTAL_W17_SEED[club] / 17).toFixed(1));
            const savePctVal = FBREF_SAVE_PCT_W17_SEED[club];
            const cardsVal = FBREF_CARDS_PER_MATCH_W17_SEED[club];

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                xg: perMatchXg,
                xga: perMatchXga,
                xpts: xptsVal,
                cornersFor: cornersForVal,
                cornersAgainst: cornersAgainstVal,
                possessionPct: possVal,
                shots: shotsVal,
                shotsOnTarget: sotVal,
                shotsOnTargetAgainst: sotaVal,
                gkSavePct: savePctVal,
                cardsPerMatch: cardsVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `w17_bundle_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: perMatchXg,
                npXg: null,
                xgot: null,
                shots: shotsVal,
                shotsOnTarget: sotVal,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: cornersForVal,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: perMatchXga,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: sotaVal,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: cornersAgainstVal,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: savePctVal,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: xptsVal,
                cardsPerMatch: cardsVal,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: possVal,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedW17Bundle = true;
          }

          window.localStorage.setItem('epl_w17_screenshots_bundle_v1', '1');
          if (updatedW17Bundle) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Week 17 screenshot bundle seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_opta_npxg_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedNpXgW17 = false;

          for (const club of EPL_TEAMS) {
            const perMatchNpXg = Number((OPTA_NP_XG_TOTAL_W17_SEED[club] / 17).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                npXg: perMatchNpXg,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `npxg_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: perMatchNpXg,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedNpXgW17 = true;
          }

          window.localStorage.setItem('epl_opta_npxg_w17_v1', '1');
          if (updatedNpXgW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Opta Analyst Week 17 NP-xG seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_footystats_split_xg_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedSplitXgW17 = false;

          for (const club of EPL_TEAMS) {
            const split = FOOTYSTATS_SPLIT_XG_W17_SEED[club];
            const homeXG = Number((split.homeXg / split.homeMp).toFixed(2));
            const homeXGA = Number((split.homeXga / split.homeMp).toFixed(2));
            const awayXG = Number((split.awayXg / split.awayMp).toFixed(2));
            const awayXGA = Number((split.awayXga / split.awayMp).toFixed(2));

            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                homeXG,
                homeXGA,
                awayXG,
                awayXGA,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `split_xg_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                homeXG,
                awayXG,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                homeXGA,
                awayXGA,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedSplitXgW17 = true;
          }

          window.localStorage.setItem('epl_footystats_split_xg_w17_v1', '1');
          if (updatedSplitXgW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore FootyStats Week 17 Home/Away xG split seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_fotmob_bcm_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBcmW17 = false;

          for (const club of EPL_TEAMS) {
            const perMatchBcm = Number((FOTMOB_BCM_TOTAL_W17_SEED[club] / 17).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesMissed: perMatchBcm,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcm_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: perMatchBcm,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBcmW17 = true;
          }

          window.localStorage.setItem('epl_fotmob_bcm_w17_v1', '1');
          if (updatedBcmW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore FotMob Week 17 Big Chances Missed seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_fotmob_bcc_w17_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedBccW17 = false;

          for (const club of EPL_TEAMS) {
            const perMatchBcc = Number((FOTMOB_BCC_TOTAL_W17_SEED[club] / 17).toFixed(2));
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                bigChancesCreated: perMatchBcc,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `bcc_w17_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: perMatchBcc,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: null,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedBccW17 = true;
          }

          window.localStorage.setItem('epl_fotmob_bcc_w17_v1', '1');
          if (updatedBccW17) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore FotMob Week 17 Big Chances Created seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_w18_rest_days_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          const todayDate = nowIso.slice(0, 10);
          let updatedRestW18 = false;

          for (const club of EPL_TEAMS) {
            const restDaysVal = W18_REST_DAYS_SEED[club];
            const clubRecords = loadedRecords.filter((r) => r.team === club);
            const existingSheetRec =
              clubRecords.find(
                (r) => !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
              ) ?? clubRecords[0];

            if (existingSheetRec) {
              await saveMatchRecord({
                ...existingSheetRec,
                restDays: restDaysVal,
                updatedAt: nowIso,
              });
            } else {
              await saveMatchRecord({
                id: crypto.randomUUID
                  ? crypto.randomUUID()
                  : `rest_w18_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                season: SEASONS[0],
                team: club,
                matchDate: todayDate,
                opponent: '',
                homeAway: 'Home',
                matchResult: 'Upcoming',
                last5Matches: ['', '', '', '', ''],
                homeAwayPerformance: 'Home',
                goalsScored: null,
                goalsConceded: null,
                pointsPerGame: null,
                leaguePosition: null,
                opponentStrength: '',
                xg: null,
                npXg: null,
                xgot: null,
                shots: null,
                shotsOnTarget: null,
                bigChancesCreated: null,
                bigChancesMissed: null,
                cornersFor: null,
                firstHalfGoals: null,
                secondHalfGoals: null,
                xga: null,
                xgotAgainst: null,
                shotsAgainst: null,
                shotsOnTargetAgainst: null,
                cleanSheets: null,
                failedToScore: null,
                cornersAgainst: null,
                firstHalfConceded: null,
                secondHalfConceded: null,
                gkSavePct: null,
                gkPsxgGa: null,
                defensiveErrors: null,
                xpts: null,
                cardsPerMatch: null,
                cardsAgainstPerMatch: null,
                bttsPct: null,
                over25Pct: null,
                ppda: null,
                opponentPpda: null,
                possessionPct: null,
                formation: '',
                opponentFormation: '',
                setPieceGoals: null,
                coachName: '',
                opponentCoachName: '',
                headToHead: [],
                injuriesSuspensions: [],
                suspendedPlayers: [],
                substitutions: [],
                confirmedStartingXI: {
                  homePlayers: Array.from({ length: 11 }, () => ''),
                  awayPlayers: Array.from({ length: 11 }, () => ''),
                },
                restDays: restDaysVal,
                fixtureCongestion: [],
                referee: '',
                weather: '',
                motivation: '',
                marketOdds: {
                  homeWin: null,
                  draw: null,
                  awayWin: null,
                  over25: null,
                  under25: null,
                  bttsYes: null,
                  bttsNo: null,
                  doubleChance1X: null,
                  doubleChanceX2: null,
                  doubleChance12: null,
                  cornersOverUnder: null,
                },
                createdAt: nowIso,
                updatedAt: nowIso,
              });
            }
            updatedRestW18 = true;
          }

          window.localStorage.setItem('epl_w18_rest_days_v1', '1');
          if (updatedRestW18) {
            loadedRecords = await getAllMatchRecords();
          }
        } catch {
          // Ignore Pre-Matchweek 18 Rest Days seed failure
        }
      }

      if (
        typeof window !== 'undefined' &&
        window.localStorage.getItem('epl_w18_formations_batch1_v1') !== '1'
      ) {
        try {
          const nowIso = new Date().toISOString();
          let updatedW18Formations = false;
          let updatedW18Analyses = false;

          for (const buildSeed of W18_FORMATION_BUILDERS_BATCH1) {
            const seedRecord = buildSeed(nowIso);
            const existingMatchup = loadedRecords.find(
              (r) =>
                ((r.team === seedRecord.team && r.opponent === seedRecord.opponent) ||
                  (r.team === seedRecord.opponent && r.opponent === seedRecord.team)) &&
                r.matchDate === seedRecord.matchDate
            );

            if (
              !existingMatchup ||
              (!existingMatchup.formation?.trim() && !existingMatchup.opponentFormation?.trim())
            ) {
              if (existingMatchup) {
                await saveMatchRecord({
                  ...existingMatchup,
                  team: seedRecord.team,
                  opponent: seedRecord.opponent,
                  homeAway: 'Home',
                  matchDate: seedRecord.matchDate,
                  formation: seedRecord.formation,
                  opponentFormation: seedRecord.opponentFormation,
                  coachName: seedRecord.coachName,
                  opponentCoachName: seedRecord.opponentCoachName,
                  injuriesSuspensions: seedRecord.injuriesSuspensions,
                  suspendedPlayers: seedRecord.suspendedPlayers,
                  substitutions: seedRecord.substitutions,
                  confirmedStartingXI: seedRecord.confirmedStartingXI,
                  referee: seedRecord.referee,
                  weather: seedRecord.weather,
                  updatedAt: nowIso,
                });
              } else {
                await saveMatchRecord(seedRecord);
              }
              updatedW18Formations = true;
            }
          }

          if (updatedW18Formations) {
            loadedRecords = await getAllMatchRecords();
          }

          const readinessW18 = getWeekDataEntryReadiness(18, loadedWeekly, loadedRecords);
          if (readinessW18.isReady) {
            for (let idx = 0; idx < W18_FORMATION_BUILDERS_BATCH1.length; idx += 1) {
              const seedRecord = W18_FORMATION_BUILDERS_BATCH1[idx](nowIso);
              const homeTeam = seedRecord.team as EplTeam;
              const awayTeam = seedRecord.opponent as EplTeam;
              const matchDate = seedRecord.matchDate;

              const homeProfile = buildTeamProfile(
                homeTeam,
                'Home',
                matchDate,
                awayTeam,
                loadedRecords,
                loadedStandings,
                loadedWeekly
              );
              const awayProfile = buildTeamProfile(
                awayTeam,
                'Away',
                matchDate,
                homeTeam,
                loadedRecords,
                loadedStandings,
                loadedWeekly
              );
              const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
              const findings = runFootballAnalysisEngine(homeProfile, awayProfile, prediction);
              const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

              const existingAnalysis = loadedAnalyses.find(
                (a) =>
                  a.homeTeam === homeTeam &&
                  a.awayTeam === awayTeam &&
                  a.matchDate === matchDate
              );
              const analysisTime = new Date(Date.now() + idx).toISOString();

              await saveAnalysis({
                id: existingAnalysis ? existingAnalysis.id : `analysis_w18_${seedRecord.id}`,
                season: SEASONS[0],
                matchDate,
                homeTeam,
                awayTeam,
                homeProfileSnapshot: homeProfile,
                awayProfileSnapshot: awayProfile,
                prediction,
                findings,
                markets,
                actualResultNote: existingAnalysis?.actualResultNote ?? '',
                userNotes: existingAnalysis?.userNotes ?? '',
                createdAt: existingAnalysis ? existingAnalysis.createdAt : analysisTime,
                updatedAt: analysisTime,
              });
              updatedW18Analyses = true;
            }

            if (updatedW18Analyses) {
              loadedAnalyses = await getAllSavedAnalyses();
            }
          }

          window.localStorage.setItem('epl_w18_formations_batch1_v1', '1');
        } catch {
          // Ignore Week 18 formation seed failure
        }
      }

      syncSheetColumnWeeksFromSeeds();

      setRecords(loadedRecords);
      setAnalyses(loadedAnalyses);
      setStandings(loadedStandings);
      setWeeklyMatches(loadedWeekly);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Failed to load local database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleSaveRecord = async (record: MatchRecord) => {
    await saveMatchRecord(record);
    const updated = await getAllMatchRecords();
    setRecords(updated);
  };

  const handleDeleteRecord = async (id: string) => {
    await deleteMatchRecord(id);
    const updated = await getAllMatchRecords();
    setRecords(updated);
  };

  const handleSaveStanding = async (entry: TeamPointsEntry) => {
    await saveTeamStanding(entry);
    const updated = await getAllTeamStandings();
    setStandings(updated);
  };

  const handleSaveWeeklyMatch = async (entry: WeeklyMatchEntry) => {
    await saveWeeklyMatch(entry);
    const updated = await getAllWeeklyMatches();
    setWeeklyMatches(updated);
  };

  const handleDeleteWeeklyMatch = async (id: string) => {
    await deleteWeeklyMatch(id);
    const updated = await getAllWeeklyMatches();
    setWeeklyMatches(updated);
  };

  const handleSaveAnalysis = async (analysis: SavedAnalysis) => {
    await saveAnalysis(analysis);
    setEditingAnalysis(analysis);
    const updated = await getAllSavedAnalyses();
    setAnalyses(updated);
  };

  const handleSaveFormationAnalysis = async (savedRecord: MatchRecord) => {
    if (!savedRecord.team || !savedRecord.opponent || savedRecord.team === savedRecord.opponent) {
      return;
    }
    const homeTeam = (savedRecord.homeAway === 'Away' ? savedRecord.opponent : savedRecord.team) as EplTeam;
    const awayTeam = (savedRecord.homeAway === 'Away' ? savedRecord.team : savedRecord.opponent) as EplTeam;
    const matchDate = savedRecord.matchDate || '';

    const latestRecords = await getAllMatchRecords();
    const targetWeek = detectUpcomingTargetWeek(weeklyMatches, standings);
    const readiness = getWeekDataEntryReadiness(targetWeek, weeklyMatches, latestRecords);
    if (!readiness.isReady) {
      return;
    }

    const homeProfile = buildTeamProfile(
      homeTeam,
      'Home',
      matchDate,
      awayTeam,
      latestRecords,
      standings,
      weeklyMatches
    );
    const awayProfile = buildTeamProfile(
      awayTeam,
      'Away',
      matchDate,
      homeTeam,
      latestRecords,
      standings,
      weeklyMatches
    );
    const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
    const findings = runFootballAnalysisEngine(homeProfile, awayProfile, prediction);
    const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

    const existing = analyses.find(
      (a) => a.homeTeam === homeTeam && a.awayTeam === awayTeam
    );
    const nowIso = new Date().toISOString();

    const analysisEntry: SavedAnalysis = {
      id: existing
        ? existing.id
        : crypto.randomUUID
          ? crypto.randomUUID()
          : `an_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      season: savedRecord.season || SEASONS[0],
      matchDate,
      homeTeam,
      awayTeam,
      homeProfileSnapshot: homeProfile,
      awayProfileSnapshot: awayProfile,
      prediction,
      findings,
      markets,
      actualResultNote: existing?.actualResultNote ?? '',
      userNotes: existing?.userNotes ?? '',
      createdAt: existing ? existing.createdAt : nowIso,
      updatedAt: nowIso,
    };

    await saveAnalysis(analysisEntry);
    const updatedAnalyses = await getAllSavedAnalyses();
    setAnalyses(updatedAnalyses);
  };

  const handleImportBundle = async (bundle: ExportBundle, mode: 'merge' | 'replace') => {
    const res = await importDatabaseBundle(bundle, mode);
    await loadAllData();
    return res;
  };

  const handleClearAll = async () => {
    await clearAllDatabaseData();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SHEET_COLUMN_WEEKS_KEY);
      window.localStorage.removeItem(SHEET_COLUMN_EDITS_KEY);
      window.localStorage.removeItem(CUSTOM_UPCOMING_FIXTURES_KEY);
      window.localStorage.removeItem(AI_TEAM_SNAPSHOTS_KEY);
    }
    setRecords([]);
    setAnalyses([]);
    setStandings([]);
    setWeeklyMatches([]);
    setCustomFixturesByWeek({});
    setEditingAnalysis(null);
  };

  const handleSaveWeekFixtures = (week: number, fixtures: UpcomingFixtureEntry[]) => {
    setCustomFixturesByWeek((prev) => {
      const next = { ...prev, [week]: fixtures };
      saveCustomUpcomingFixtures(next);
      return next;
    });
  };

  const handleResetWeekFixtures = (week: number) => {
    setCustomFixturesByWeek((prev) => {
      const next = { ...prev };
      delete next[week];
      saveCustomUpcomingFixtures(next);
      return next;
    });
  };

  const handleQuickAnalyze = (home: EplTeam, away: EplTeam, date: string) => {
    setSelectedHomeTeam(home);
    setSelectedAwayTeam(away);
    setSelectedMatchDate(date);
    setEditingAnalysis(null);
    setActiveSection('match-analysis');
  };

  const handleOpenFormation = (home: EplTeam, away: EplTeam, date: string) => {
    setFormationSeed({
      homeTeam: home,
      awayTeam: away,
      matchDate: date,
      nonce: Date.now(),
    });
    setActiveSection('formation');
  };

  const handleOpenSavedAnalysis = (analysis: SavedAnalysis) => {
    setSelectedHomeTeam(analysis.homeTeam);
    setSelectedAwayTeam(analysis.awayTeam);
    setSelectedMatchDate(analysis.matchDate);
    setEditingAnalysis(analysis);
    setActiveSection('match-analysis');
  };

  const handleNewAnalysis = () => {
    setEditingAnalysis(null);
    setActiveSection('match-analysis');
  };

  return (
    <div className="relative min-h-screen bg-[#0B111E] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(circle at 88% 18%, rgba(217, 35, 46, 0.14) 0%, transparent 42%), radial-gradient(circle at 12% 78%, rgba(185, 28, 38, 0.12) 0%, transparent 40%)',
        }}
      />
      <PageWatermark activeSection={activeSection} />
      <div className="relative z-10">
        <Navbar
          activeSection={activeSection}
          onNavigate={setActiveSection}
          onNewAnalysis={handleNewAnalysis}
        />

        <main className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 sm:py-6 md:pb-10">
          {dbError && (
            <div
              role="alert"
              className="mb-6 rounded-lg border border-[#D9232E]/45 bg-[#D9232E]/15 px-4 py-3 text-sm text-red-200"
            >
              {dbError}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((k) => (
                  <div key={k} className="h-24 rounded-lg border border-[#1E2B44] bg-[#111A2B]" />
                ))}
              </div>
              <div className="h-56 rounded-lg border border-[#1E2B44] bg-[#111A2B]" />
            </div>
          ) : (
          <>
            {activeSection === 'dashboard' && (
              <DashboardView
                records={records}
                analyses={analyses}
                standings={standings}
                weeklyMatches={weeklyMatches}
                customFixturesByWeek={customFixturesByWeek}
                onNavigate={setActiveSection}
                onOpenAnalysis={(analysis) =>
                  handleOpenFormation(analysis.homeTeam, analysis.awayTeam, analysis.matchDate)
                }
              />
            )}

            {(() => {
              const isWorkspaceSection =
                activeSection === 'standing' ||
                activeSection === 'formation' ||
                activeSection === 'data-entry';
              const workspaceTab: WorkspaceSection = isWorkspaceSection
                ? activeSection
                : 'data-entry';
              return (
                <div className={isWorkspaceSection ? 'space-y-6' : 'hidden'}>
                  <DataEntryView
                    activeSection={workspaceTab}
                    records={records}
                    standings={standings}
                    weeklyMatches={weeklyMatches}
                    formationSeed={formationSeed}
                    onNavigate={setActiveSection}
                    onSaveStanding={handleSaveStanding}
                    onSaveWeeklyMatch={handleSaveWeeklyMatch}
                    onDeleteWeeklyMatch={handleDeleteWeeklyMatch}
                    onSaveRecord={handleSaveRecord}
                    onSaveFormationAnalysis={handleSaveFormationAnalysis}
                    onDeleteRecord={handleDeleteRecord}
                  />
                </div>
              );
            })()}

            {activeSection === 'fixtures' && (
              <FixturesView
                records={records}
                standings={standings}
                weeklyMatches={weeklyMatches}
                customFixturesByWeek={customFixturesByWeek}
                onSaveWeekFixtures={handleSaveWeekFixtures}
                onResetWeekFixtures={handleResetWeekFixtures}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'match-analysis' && (
              <MatchAnalysisView
                key={editingAnalysis ? editingAnalysis.id : `${selectedHomeTeam}-${selectedAwayTeam}`}
                records={records}
                standings={standings}
                weeklyMatches={weeklyMatches}
                selectedHomeTeam={selectedHomeTeam}
                selectedAwayTeam={selectedAwayTeam}
                selectedMatchDate={selectedMatchDate}
                editingAnalysis={editingAnalysis}
                onChangeSelection={(h, a, d) => {
                  setSelectedHomeTeam(h);
                  setSelectedAwayTeam(a);
                  setSelectedMatchDate(d);
                  if (editingAnalysis && (h !== editingAnalysis.homeTeam || a !== editingAnalysis.awayTeam)) {
                    setEditingAnalysis(null);
                  }
                }}
                onSaveAnalysis={handleSaveAnalysis}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'ai-team' && (
              <AiTeamView
                records={records}
                standings={standings}
                weeklyMatches={weeklyMatches}
                customFixturesByWeek={customFixturesByWeek}
                onAnalyzeMatch={handleQuickAnalyze}
                onOpenFormation={handleOpenFormation}
                onOpenDataEntry={() => setActiveSection('data-entry')}
              />
            )}

            {activeSection === 'invest' && (
              <InvestView
                records={records}
                standings={standings}
                weeklyMatches={weeklyMatches}
                customFixturesByWeek={customFixturesByWeek}
                onOpenDataEntry={() => setActiveSection('data-entry')}
                onOpenAiTeam={() => setActiveSection('ai-team')}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                records={records}
                analyses={analyses}
                onImportBundle={handleImportBundle}
                onClearAll={handleClearAll}
              />
            )}
          </>
        )}
        </main>
      </div>
    </div>
  );
}
