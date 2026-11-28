import type { ExportBundle, MatchRecord, SavedAnalysis, TeamPointsEntry, WeeklyMatchEntry } from '../types/epl';

const DB_NAME = 'epl_analysis_offline_db';
const DB_VERSION = 3;
const STORE_RECORDS = 'matchRecords';
const STORE_ANALYSES = 'savedAnalyses';
const STORE_STANDINGS = 'teamStandings';
const STORE_WEEKLY_MATCHES = 'weeklyMatches';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        const recordStore = db.createObjectStore(STORE_RECORDS, { keyPath: 'id' });
        recordStore.createIndex('team', 'team', { unique: false });
        recordStore.createIndex('matchDate', 'matchDate', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_ANALYSES)) {
        const analysisStore = db.createObjectStore(STORE_ANALYSES, { keyPath: 'id' });
        analysisStore.createIndex('matchDate', 'matchDate', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_STANDINGS)) {
        db.createObjectStore(STORE_STANDINGS, { keyPath: 'team' });
      }
      if (!db.objectStoreNames.contains(STORE_WEEKLY_MATCHES)) {
        db.createObjectStore(STORE_WEEKLY_MATCHES, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local database.'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`Failed reading ${storeName}`));
  });
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Failed writing ${storeName}`));
  });
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Failed deleting from ${storeName}`));
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`Failed clearing ${storeName}`));
  });
}

export function buildMatchDuplicateKey(record: Pick<MatchRecord, 'season' | 'team' | 'matchDate' | 'opponent' | 'homeAway'>): string {
  return [
    record.season.trim().toLowerCase(),
    record.team.trim().toLowerCase(),
    record.matchDate.trim(),
    record.opponent.trim().toLowerCase(),
    record.homeAway.trim().toLowerCase(),
  ].join('|');
}

export async function getAllMatchRecords(): Promise<MatchRecord[]> {
  const records = await getAllFromStore<MatchRecord>(STORE_RECORDS);
  return records.sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || '') || b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveMatchRecord(record: MatchRecord): Promise<void> {
  const existing = await getAllMatchRecords();
  const key = buildMatchDuplicateKey(record);
  const duplicate = existing.find((r) => r.id !== record.id && buildMatchDuplicateKey(r) === key);
  if (duplicate) {
    if (!record.opponent.trim()) {
      await putInStore(STORE_RECORDS, {
        ...record,
        id: duplicate.id,
        createdAt: duplicate.createdAt,
      });
      return;
    }
    throw new Error('Duplicate match entry detected for this season, team, date, opponent, and venue.');
  }
  await putInStore(STORE_RECORDS, record);
}

export async function deleteMatchRecord(id: string): Promise<void> {
  await deleteFromStore(STORE_RECORDS, id);
}

export async function getAllSavedAnalyses(): Promise<SavedAnalysis[]> {
  const analyses = await getAllFromStore<SavedAnalysis>(STORE_ANALYSES);
  return analyses.sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || '') || b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveAnalysis(analysis: SavedAnalysis): Promise<void> {
  await putInStore(STORE_ANALYSES, analysis);
}

export async function deleteAnalysis(id: string): Promise<void> {
  await deleteFromStore(STORE_ANALYSES, id);
}

export async function getAllTeamStandings(): Promise<TeamPointsEntry[]> {
  return getAllFromStore<TeamPointsEntry>(STORE_STANDINGS);
}

export async function saveTeamStanding(entry: TeamPointsEntry): Promise<void> {
  await putInStore(STORE_STANDINGS, entry);
}

export async function getAllWeeklyMatches(): Promise<WeeklyMatchEntry[]> {
  const list = await getAllFromStore<WeeklyMatchEntry>(STORE_WEEKLY_MATCHES);
  return list.sort((a, b) => b.week - a.week || b.createdAt.localeCompare(a.createdAt));
}

export async function saveWeeklyMatch(entry: WeeklyMatchEntry): Promise<void> {
  await putInStore(STORE_WEEKLY_MATCHES, entry);
}

export async function deleteWeeklyMatch(id: string): Promise<void> {
  await deleteFromStore(STORE_WEEKLY_MATCHES, id);
}

export async function clearAllDatabaseData(): Promise<void> {
  await clearStore(STORE_RECORDS);
  await clearStore(STORE_ANALYSES);
  await clearStore(STORE_STANDINGS);
  await clearStore(STORE_WEEKLY_MATCHES);
}

export async function exportDatabaseBundle(): Promise<ExportBundle> {
  const [matchRecords, savedAnalyses, teamStandings, weeklyMatches] = await Promise.all([
    getAllMatchRecords(),
    getAllSavedAnalyses(),
    getAllTeamStandings(),
    getAllWeeklyMatches(),
  ]);
  return {
    app: 'EPL ANALYSIS',
    version: 3,
    exportedAt: new Date().toISOString(),
    matchRecords,
    savedAnalyses,
    teamStandings,
    weeklyMatches,
  };
}

export function validateExportBundle(raw: unknown): ExportBundle {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON structure.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.matchRecords) || !Array.isArray(obj.savedAnalyses)) {
    throw new Error('Backup file must contain matchRecords and savedAnalyses arrays.');
  }
  return {
    app: 'EPL ANALYSIS',
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    matchRecords: obj.matchRecords as MatchRecord[],
    savedAnalyses: obj.savedAnalyses as SavedAnalysis[],
    teamStandings: Array.isArray(obj.teamStandings) ? (obj.teamStandings as TeamPointsEntry[]) : [],
    weeklyMatches: Array.isArray(obj.weeklyMatches) ? (obj.weeklyMatches as WeeklyMatchEntry[]) : [],
  };
}

export async function importDatabaseBundle(
  bundle: ExportBundle,
  mode: 'merge' | 'replace'
): Promise<{ addedRecords: number; addedAnalyses: number }> {
  if (mode === 'replace') {
    await clearAllDatabaseData();
    for (const record of bundle.matchRecords) {
      await putInStore(STORE_RECORDS, record);
    }
    for (const analysis of bundle.savedAnalyses) {
      await putInStore(STORE_ANALYSES, analysis);
    }
    for (const st of bundle.teamStandings ?? []) {
      await putInStore(STORE_STANDINGS, st);
    }
    for (const wm of bundle.weeklyMatches ?? []) {
      await putInStore(STORE_WEEKLY_MATCHES, wm);
    }
    return {
      addedRecords: bundle.matchRecords.length,
      addedAnalyses: bundle.savedAnalyses.length,
    };
  }

  const [existingRecords, existingAnalyses, existingStandings, existingWeekly] = await Promise.all([
    getAllMatchRecords(),
    getAllSavedAnalyses(),
    getAllTeamStandings(),
    getAllWeeklyMatches(),
  ]);
  const existingKeys = new Set(existingRecords.map(buildMatchDuplicateKey));
  const existingRecordIds = new Set(existingRecords.map((r) => r.id));
  const existingAnalysisIds = new Set(existingAnalyses.map((a) => a.id));
  const existingStandingTeams = new Set(existingStandings.map((s) => s.team));
  const existingWeeklyIds = new Set(existingWeekly.map((w) => w.id));

  let addedRecords = 0;
  for (const record of bundle.matchRecords) {
    const key = buildMatchDuplicateKey(record);
    if (!existingRecordIds.has(record.id) && !existingKeys.has(key)) {
      await putInStore(STORE_RECORDS, record);
      existingKeys.add(key);
      existingRecordIds.add(record.id);
      addedRecords++;
    }
  }

  let addedAnalyses = 0;
  for (const analysis of bundle.savedAnalyses) {
    if (!existingAnalysisIds.has(analysis.id)) {
      await putInStore(STORE_ANALYSES, analysis);
      existingAnalysisIds.add(analysis.id);
      addedAnalyses++;
    }
  }

  for (const st of bundle.teamStandings ?? []) {
    if (!existingStandingTeams.has(st.team)) {
      await putInStore(STORE_STANDINGS, st);
      existingStandingTeams.add(st.team);
    }
  }

  for (const wm of bundle.weeklyMatches ?? []) {
    if (!existingWeeklyIds.has(wm.id)) {
      await putInStore(STORE_WEEKLY_MATCHES, wm);
      existingWeeklyIds.add(wm.id);
    }
  }

  return { addedRecords, addedAnalyses };
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function matchRecordsToCsv(records: MatchRecord[]): string {
  const headers = [
    'ID',
    'Season',
    'Team',
    'MatchDate',
    'Opponent',
    'HomeAway',
    'MatchResult',
    'Last5',
    'HomeAwayPerformance',
    'GoalsScored',
    'GoalsConceded',
    'PointsPerGame',
    'LeaguePosition',
    'OpponentStrength',
    'xG',
    'xGOT',
    'Shots',
    'ShotsOnTarget',
    'BigChancesCreated',
    'BigChancesMissed',
    'CornersFor',
    'FirstHalfGoals',
    'SecondHalfGoals',
    'xGA',
    'xGOTAgainst',
    'ShotsAgainst',
    'ShotsOnTargetAgainst',
    'CleanSheets',
    'FailedToScore',
    'CornersAgainst',
    'FirstHalfConceded',
    'SecondHalfConceded',
    'GKSavePct',
    'DefensiveErrors',
    'CardsPerMatch',
    'CardsAgainstPerMatch',
    'BttsPct',
    'Over25Pct',
    'PPDA',
    'OpponentPPDA',
    'PossessionPct',
    'Formation',
    'SetPieceGoals',
    'RestDays',
    'Referee',
    'Weather',
    'Motivation',
    'InjuriesCount',
    'H2HCount',
    'CongestionCount',
    'OddsHome',
    'OddsDraw',
    'OddsAway',
    'OddsOver25',
    'OddsUnder25',
    'OddsBTTSYes',
    'OddsBTTSNo',
    'UpdatedAt',
  ];

  const rows = records.map((r) => [
    r.id,
    r.season,
    r.team,
    r.matchDate,
    r.opponent,
    r.homeAway,
    r.matchResult,
    r.last5Matches.filter(Boolean).join('-'),
    r.homeAwayPerformance,
    r.goalsScored,
    r.goalsConceded,
    r.pointsPerGame,
    r.leaguePosition,
    r.opponentStrength,
    r.xg,
    r.xgot,
    r.shots,
    r.shotsOnTarget,
    r.bigChancesCreated,
    r.bigChancesMissed,
    r.cornersFor,
    r.firstHalfGoals,
    r.secondHalfGoals,
    r.xga,
    r.xgotAgainst,
    r.shotsAgainst,
    r.shotsOnTargetAgainst ?? '',
    r.cleanSheets,
    r.failedToScore,
    r.cornersAgainst,
    r.firstHalfConceded ?? '',
    r.secondHalfConceded ?? '',
    r.gkSavePct,
    r.defensiveErrors,
    r.cardsPerMatch ?? '',
    r.cardsAgainstPerMatch ?? '',
    r.bttsPct ?? '',
    r.over25Pct ?? '',
    r.ppda,
    r.opponentPpda,
    r.possessionPct,
    r.formation,
    r.setPieceGoals,
    r.restDays,
    r.referee,
    r.weather,
    r.motivation,
    r.injuriesSuspensions.length,
    r.headToHead.length,
    r.fixtureCongestion.length,
    r.marketOdds.homeWin,
    r.marketOdds.draw,
    r.marketOdds.awayWin,
    r.marketOdds.over25,
    r.marketOdds.under25,
    r.marketOdds.bttsYes,
    r.marketOdds.bttsNo,
    r.updatedAt,
  ]);

  return [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join('\n');
}
