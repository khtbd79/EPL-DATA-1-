/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { DataEntryView, type WorkspaceSection } from './components/DataEntryView';
import { InstructionsView } from './components/InstructionsView';
import { MarketView } from './components/MarketView';
import { MatchAnalysisView } from './components/MatchAnalysisView';
import { Navbar } from './components/Navbar';
import { SettingsView } from './components/SettingsView';
import type { EplTeam } from './constants/teams';
import {
  clearAllDatabaseData,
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
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  // Match Analysis selection state
  const [selectedHomeTeam, setSelectedHomeTeam] = useState<EplTeam | ''>('');
  const [selectedAwayTeam, setSelectedAwayTeam] = useState<EplTeam | ''>('');
  const [selectedMatchDate, setSelectedMatchDate] = useState<string>('');
  const [editingAnalysis, setEditingAnalysis] = useState<SavedAnalysis | null>(null);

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

        if (rawBackup && isEmptyDb && !alreadySeeded) {
          try {
            const bundle = validateExportBundle(rawBackup);
            await importDatabaseBundle(bundle, 'merge');
            if (seedId) {
              window.localStorage.setItem('epl_offline_seed_id', seedId);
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
        }
      }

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

  const handleImportBundle = async (bundle: ExportBundle, mode: 'merge' | 'replace') => {
    const res = await importDatabaseBundle(bundle, mode);
    await loadAllData();
    return res;
  };

  const handleClearAll = async () => {
    await clearAllDatabaseData();
    setRecords([]);
    setAnalyses([]);
    setStandings([]);
    setWeeklyMatches([]);
    setEditingAnalysis(null);
  };

  const handleQuickAnalyze = (home: EplTeam, away: EplTeam, date: string) => {
    setSelectedHomeTeam(home);
    setSelectedAwayTeam(away);
    setSelectedMatchDate(date);
    setEditingAnalysis(null);
    setActiveSection('match-analysis');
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
    <div className="min-h-screen bg-[#16181D] text-slate-100">
      <Navbar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onNewAnalysis={handleNewAnalysis}
      />

      <main className="mx-auto max-w-7xl px-4 py-4 pb-24 sm:px-6 sm:py-4 md:pb-8">
        {dbError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-200"
          >
            {dbError}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-24 rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6]/20" />
              ))}
            </div>
            <div className="h-56 rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6]/20" />
          </div>
        ) : (
          <>
            {activeSection === 'dashboard' && (
              <DashboardView
                records={records}
                analyses={analyses}
                standings={standings}
                weeklyMatches={weeklyMatches}
                onNavigate={setActiveSection}
                onQuickAnalyze={handleQuickAnalyze}
                onOpenAnalysis={handleOpenSavedAnalysis}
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
                    onNavigate={setActiveSection}
                    onSaveStanding={handleSaveStanding}
                    onSaveWeeklyMatch={handleSaveWeeklyMatch}
                    onDeleteWeeklyMatch={handleDeleteWeeklyMatch}
                    onSaveRecord={handleSaveRecord}
                    onDeleteRecord={handleDeleteRecord}
                  />
                </div>
              );
            })()}

            {activeSection === 'market' && (
              <MarketView
                records={records}
                standings={standings}
                weeklyMatches={weeklyMatches}
                selectedHomeTeam={selectedHomeTeam}
                selectedAwayTeam={selectedAwayTeam}
                onChangeTeams={(home, away) => {
                  setSelectedHomeTeam(home);
                  setSelectedAwayTeam(away);
                }}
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

            {activeSection === 'instructions' && (
              <InstructionsView onNavigate={setActiveSection} />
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
  );
}
