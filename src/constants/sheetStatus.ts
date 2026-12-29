import type { MatchRecord, WeeklyMatchEntry } from '../types/epl';
import { EPL_TEAMS, type EplTeam } from './teams';

export const SHEET_COLUMN_WEEKS_KEY = 'epl_sheet_column_weeks_v1';
export const SHEET_COLUMN_EDITS_KEY = 'epl_sheet_col_manual_edits_v1';

export const WEEKLY_DERIVED_SHEET_KEYS = new Set<string>([
  'over25Pct',
  'bttsPct',
  'cleanSheets',
  'failedToScore',
]);

export const REQUIRED_SHEET_DATA_COLUMNS = [
  'xg',
  'xga',
  'npXg',
  'xpts',
  'shots',
  'shotsOnTarget',
  'shotsOnTargetAgainst',
  'bigChancesCreated',
  'bigChancesMissed',
  'gkSavePct',
  'ppda',
  'possessionPct',
  'setPieceGoals',
  'cornersFor',
  'cornersAgainst',
  'restDays',
] as const;

export type RequiredSheetColumnKey = (typeof REQUIRED_SHEET_DATA_COLUMNS)[number];

export interface WeekDataEntryStatus {
  isReady: boolean;
  requiredWeek: number;
  updatedCount: number;
  totalRequired: number;
  pendingColumns: RequiredSheetColumnKey[];
}

export type SheetColumnWeeksMap = Record<string, number>;

interface ColumnManualEditsState {
  week: number;
  clubsByCol: Record<string, string[]>;
}

const SEED_FLAG_COLUMN_WEEKS: Array<{
  flag: string;
  week: number;
  columns: string[];
}> = [
  { flag: 'epl_whoscored_xg_v1', week: 11, columns: ['xg'] },
  { flag: 'epl_whoscored_xg_w12_v1', week: 12, columns: ['xg'] },
  {
    flag: 'epl_statsnext_advanced_v1',
    week: 11,
    columns: ['xga', 'npXg', 'bigChancesCreated', 'gkSavePct', 'possessionPct'],
  },
  {
    flag: 'epl_statsnext_shots_v1',
    week: 11,
    columns: ['shots', 'shotsOnTarget', 'shotsOnTargetAgainst'],
  },
  { flag: 'epl_fotmob_xga_w12_v1', week: 12, columns: ['xga'] },
  { flag: 'epl_footystats_xpts_v1', week: 11, columns: ['xpts'] },
  { flag: 'epl_footystats_xpts_w12_v1', week: 12, columns: ['xpts'] },
  { flag: 'epl_fotmob_bcm_v1', week: 11, columns: ['bigChancesMissed'] },
  { flag: 'epl_fotmob_bcm_w12_v1', week: 12, columns: ['bigChancesMissed'] },
  { flag: 'epl_fotmob_bcc_w12_v1', week: 12, columns: ['bigChancesCreated'] },
  { flag: 'epl_datagaffer_ppda_v1', week: 11, columns: ['ppda'] },
  { flag: 'epl_datagaffer_ppda_w12_v1', week: 12, columns: ['ppda'] },
  { flag: 'epl_whoscored_sp_v1', week: 11, columns: ['setPieceGoals'] },
  { flag: 'epl_whoscored_sp_w12_v1', week: 12, columns: ['setPieceGoals'] },
  { flag: 'epl_opta_npxg_w12_v1', week: 12, columns: ['npXg'] },
  { flag: 'epl_fotmob_xg_table_w14_v1', week: 14, columns: ['xg', 'xga', 'xpts'] },
  {
    flag: 'epl_opta_attack_w13_v1',
    week: 13,
    columns: ['npXg', 'shots', 'shotsOnTarget', 'setPieceGoals'],
  },
  { flag: 'epl_fotmob_bcc_w14_v1', week: 14, columns: ['bigChancesCreated'] },
  { flag: 'epl_datagaffer_ppda_w14_v1', week: 14, columns: ['ppda'] },
  {
    flag: 'epl_whoscored_w14_v1',
    week: 14,
    columns: ['xg', 'shots', 'setPieceGoals'],
  },
  {
    flag: 'epl_fbref_w14_v1',
    week: 14,
    columns: ['shots', 'shotsOnTarget', 'shotsOnTargetAgainst', 'gkSavePct', 'possessionPct'],
  },
  { flag: 'epl_statz_bcm_w14_v1', week: 14, columns: ['bigChancesMissed'] },
  { flag: 'epl_whoscored_npxg_w14_v1', week: 14, columns: ['npXg'] },
  { flag: 'epl_fotmob_corners_for_w14_v1', week: 14, columns: ['cornersFor'] },
  { flag: 'epl_statz_corners_against_w14_v1', week: 14, columns: ['cornersAgainst'] },
  { flag: 'epl_w15_rest_batch4_v1', week: 14, columns: ['restDays'] },
  {
    flag: 'epl_statsnext_attack_w15_v1',
    week: 15,
    columns: ['shots', 'shotsOnTarget', 'bigChancesCreated', 'npXg'],
  },
  {
    flag: 'epl_statsnext_xg_w15_v1',
    week: 15,
    columns: ['xg', 'xga'],
  },
  {
    flag: 'epl_datagaffer_ppda_w15_v1',
    week: 15,
    columns: ['ppda'],
  },
  {
    flag: 'epl_whoscored_sp_w15_v1',
    week: 15,
    columns: ['setPieceGoals'],
  },
  {
    flag: 'epl_statz_corners_w15_v1',
    week: 15,
    columns: ['cornersFor', 'cornersAgainst'],
  },
  {
    flag: 'epl_fotmob_big_chances_w15_v1',
    week: 15,
    columns: ['bigChancesCreated', 'bigChancesMissed'],
  },
  {
    flag: 'epl_statsnext_defence_w15_v1',
    week: 15,
    columns: ['shotsOnTargetAgainst', 'gkSavePct'],
  },
  {
    flag: 'epl_w16_rest_batch2_v1',
    week: 15,
    columns: ['restDays'],
  },
  {
    flag: 'epl_footystats_xpts_w15_v1',
    week: 15,
    columns: ['xpts'],
  },
  {
    flag: 'epl_fbref_possession_w15_v1',
    week: 15,
    columns: ['possessionPct'],
  },
  {
    flag: 'epl_statsnext_advanced_dec19_v1',
    week: 16,
    columns: [
      'xg',
      'xga',
      'npXg',
      'shots',
      'shotsOnTarget',
      'shotsOnTargetAgainst',
      'bigChancesCreated',
      'gkSavePct',
      'possessionPct',
      'cornersFor',
      'cornersAgainst',
    ],
  },
  {
    flag: 'epl_whoscored_sp_w17_v1',
    week: 17,
    columns: ['setPieceGoals'],
  },
  {
    flag: 'epl_datagaffer_ppda_w17_v1',
    week: 17,
    columns: ['ppda'],
  },
  {
    flag: 'epl_w17_screenshots_bundle_v1',
    week: 17,
    columns: [
      'xg',
      'xga',
      'xpts',
      'cornersFor',
      'cornersAgainst',
      'possessionPct',
      'shots',
      'shotsOnTarget',
      'shotsOnTargetAgainst',
      'gkSavePct',
    ],
  },
  {
    flag: 'epl_opta_npxg_w17_v1',
    week: 17,
    columns: ['npXg'],
  },
  {
    flag: 'epl_fotmob_bcm_w17_v1',
    week: 17,
    columns: ['bigChancesMissed'],
  },
  {
    flag: 'epl_fotmob_bcc_w17_v1',
    week: 17,
    columns: ['bigChancesCreated'],
  },
  {
    flag: 'epl_w18_rest_days_v1',
    week: 17,
    columns: ['restDays'],
  },
];

export function readSheetColumnWeeks(): SheetColumnWeeksMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SHEET_COLUMN_WEEKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: SheetColumnWeeksMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeSheetColumnWeeks(map: SheetColumnWeeksMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHEET_COLUMN_WEEKS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function markSheetColumnsUpdated(columns: string[], week: number): SheetColumnWeeksMap {
  const current = readSheetColumnWeeks();
  let changed = false;
  for (const col of columns) {
    if ((current[col] ?? 0) < week) {
      current[col] = week;
      changed = true;
    }
  }
  if (changed) {
    writeSheetColumnWeeks(current);
  }
  return current;
}

export function syncSheetColumnWeeksFromSeeds(): SheetColumnWeeksMap {
  if (typeof window === 'undefined') return {};
  const current = readSheetColumnWeeks();
  let changed = false;

  for (const entry of SEED_FLAG_COLUMN_WEEKS) {
    if (window.localStorage.getItem(entry.flag) === '1') {
      for (const col of entry.columns) {
        if ((current[col] ?? 0) < entry.week) {
          current[col] = entry.week;
          changed = true;
        }
      }
    }
  }

  if (changed) {
    writeSheetColumnWeeks(current);
  }
  return current;
}

export function getWeekDataEntryReadiness(
  targetWeek: number,
  weeklyMatches: WeeklyMatchEntry[],
  records: MatchRecord[]
): WeekDataEntryStatus {
  const totalRequired = REQUIRED_SHEET_DATA_COLUMNS.length;
  const requiredWeek = Math.max(0, targetWeek - 1);

  if (requiredWeek === 0 || typeof window === 'undefined') {
    return {
      isReady: true,
      requiredWeek,
      updatedCount: totalRequired,
      totalRequired,
      pendingColumns: [],
    };
  }

  let maxPlayedWeek = 0;
  for (const wm of weeklyMatches) {
    if (wm.week > maxPlayedWeek) maxPlayedWeek = wm.week;
  }

  // If no weekly match scores exist at all yet, allow predictions once all sheet values are populated
  const enforceWeekSync = maxPlayedWeek > 0;

  const columnWeeks = syncSheetColumnWeeksFromSeeds();
  const recordsByClub = new Map<EplTeam, MatchRecord[]>();
  for (const rec of records) {
    if (!rec.team) continue;
    const list = recordsByClub.get(rec.team) ?? [];
    list.push(rec);
    recordsByClub.set(rec.team, list);
  }

  const pendingColumns: RequiredSheetColumnKey[] = [];
  for (const col of REQUIRED_SHEET_DATA_COLUMNS) {
    const colWeek = columnWeeks[col] ?? 0;
    const allClubsPopulated = EPL_TEAMS.every((club) => {
      const clubRecs = recordsByClub.get(club);
      return Boolean(clubRecs && clubRecs.some((r) => typeof r[col] === 'number' && !Number.isNaN(r[col])));
    });

    if (!allClubsPopulated || (enforceWeekSync && colWeek < requiredWeek)) {
      pendingColumns.push(col);
    }
  }

  const updatedCount = totalRequired - pendingColumns.length;
  return {
    isReady: pendingColumns.length === 0,
    requiredWeek,
    updatedCount,
    totalRequired,
    pendingColumns,
  };
}

function readManualEditsState(targetWeek: number): ColumnManualEditsState {
  if (typeof window === 'undefined') {
    return { week: targetWeek, clubsByCol: {} };
  }
  try {
    const raw = window.localStorage.getItem(SHEET_COLUMN_EDITS_KEY);
    if (!raw) return { week: targetWeek, clubsByCol: {} };
    const parsed = JSON.parse(raw) as Partial<ColumnManualEditsState>;
    if (!parsed || parsed.week !== targetWeek || typeof parsed.clubsByCol !== 'object' || !parsed.clubsByCol) {
      return { week: targetWeek, clubsByCol: {} };
    }
    return {
      week: targetWeek,
      clubsByCol: parsed.clubsByCol,
    };
  } catch {
    return { week: targetWeek, clubsByCol: {} };
  }
}

function writeManualEditsState(state: ColumnManualEditsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHEET_COLUMN_EDITS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function recordManualColumnSaves(
  club: EplTeam,
  editedColumns: string[],
  targetWeek: number,
  allFilledByColumn: Record<string, boolean>,
  minClubsThreshold: number
): SheetColumnWeeksMap {
  if (editedColumns.length === 0) {
    return readSheetColumnWeeks();
  }

  const state = readManualEditsState(targetWeek);
  const completedCols: string[] = [];

  for (const col of editedColumns) {
    if (WEEKLY_DERIVED_SHEET_KEYS.has(col) || col === 'xgd') continue;

    const existingList = state.clubsByCol[col] ?? [];
    if (!existingList.includes(club)) {
      state.clubsByCol[col] = [...existingList, club];
    }

    const allFilled = Boolean(allFilledByColumn[col]);
    const savedClubsCount = state.clubsByCol[col].length;

    if (col === 'restDays' || col === 'setPieceGoals') {
      if (allFilled) {
        completedCols.push(col);
      }
    } else if (allFilled && savedClubsCount >= minClubsThreshold) {
      completedCols.push(col);
    }
  }

  writeManualEditsState(state);

  if (completedCols.length > 0) {
    return markSheetColumnsUpdated(completedCols, targetWeek);
  }
  return readSheetColumnWeeks();
}
