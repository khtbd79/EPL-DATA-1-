import React, { useMemo, useState } from 'react';
import { GitCompare, Search, Trash2 } from 'lucide-react';
import { EPL_TEAMS } from '../constants/teams';
import type { SavedAnalysis } from '../types/epl';
import { ConfirmDialog } from './ConfirmDialog';

interface MatchHistoryViewProps {
  analyses: SavedAnalysis[];
  onOpenAnalysis: (analysis: SavedAnalysis) => void;
  onDeleteAnalysis: (id: string) => Promise<void>;
}

function fmt(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return 'N/A';
  return Number.isInteger(val) ? String(val) : val.toFixed(2);
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  analyses,
  onOpenAnalysis,
  onDeleteAnalysis,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [inspectingAnalysis, setInspectingAnalysis] = useState<SavedAnalysis | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedAnalysis | null>(null);

  const filtered = useMemo(() => {
    return analyses.filter((a) => {
      if (filterTeam && a.homeTeam !== filterTeam && a.awayTeam !== filterTeam) return false;
      if (filterDate && a.matchDate !== filterDate) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${a.homeTeam} ${a.awayTeam} ${a.matchDate} ${a.prediction.predictedResult} ${a.userNotes} ${a.actualResultNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [analyses, filterTeam, filterDate, searchQuery]);

  const comparedAnalyses = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const first = analyses.find((a) => a.id === compareIds[0]);
    const second = analyses.find((a) => a.id === compareIds[1]);
    if (!first || !second) return null;
    return [first, second] as const;
  }, [analyses, compareIds]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await onDeleteAnalysis(deleteTarget.id);
    setCompareIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    if (inspectingAnalysis?.id === deleteTarget.id) setInspectingAnalysis(null);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5 sm:px-6"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <h1 className="font-display text-xl font-bold uppercase tracking-wide text-white sm:text-2xl">
            MATCH <span className="text-[#FF4D58]">HISTORY</span>
          </h1>
          <span className="font-mono-num text-xs font-medium text-slate-300">
            {filtered.length} saved analyses
          </span>
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Search teams, notes, outcomes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[42px] w-full rounded-sm border border-[#253552] bg-[#0B111E] pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by Team"
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
              className="min-h-[42px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm text-slate-100 focus:border-[#D9232E] focus:outline-none"
            >
              <option value="">All Teams</option>
              {EPL_TEAMS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter by Date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="min-h-[42px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 font-mono-num text-sm text-slate-100 focus:border-[#D9232E] focus:outline-none"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-sm border border-dashed border-[#253552] bg-[#0D1524] px-4 py-10 text-center text-sm font-medium text-slate-400">
              {analyses.length === 0 ? 'No saved match analyses yet.' : 'No saved analyses match your filters.'}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#253552] text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-2">Compare</th>
                    <th className="px-2 py-2.5">Date</th>
                    <th className="px-2 py-2.5">Fixture</th>
                    <th className="px-2 py-2.5">Predicted Result</th>
                    <th className="px-2 py-2.5 text-right">1 / X / 2 %</th>
                    <th className="px-2 py-2.5 text-right">Exp Goals</th>
                    <th className="px-2 py-2.5">Confidence</th>
                    <th className="pl-2 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2942]">
                  {filtered.map((item) => {
                    const selectedForCompare = compareIds.includes(item.id);
                    return (
                      <tr key={item.id} className="transition-colors hover:bg-[#162238]">
                        <td className="py-3 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.id)}
                            aria-pressed={selectedForCompare}
                            className={`min-h-[32px] rounded-sm px-2.5 py-1 text-xs font-semibold transition-colors ${
                              selectedForCompare
                                ? 'bg-[#D9232E] text-white'
                                : 'border border-[#253552] bg-[#162136] text-slate-300 hover:border-[#D9232E] hover:text-white'
                            }`}
                          >
                            {selectedForCompare ? 'Selected' : 'Select'}
                          </button>
                        </td>
                        <td className="px-2 py-3 font-mono-num text-slate-400">
                          {item.matchDate || 'N/A'}
                        </td>
                        <td className="px-2 py-3">
                          <div className="font-semibold text-white">
                            {item.homeTeam} vs {item.awayTeam}
                          </div>
                          {item.actualResultNote && (
                            <div className="text-xs text-slate-400">Actual: {item.actualResultNote}</div>
                          )}
                        </td>
                        <td className="px-2 py-3 font-medium text-slate-200">{item.prediction.predictedResult}</td>
                        <td className="px-2 py-3 text-right font-mono-num text-slate-200">
                          {item.prediction.available
                            ? `${item.prediction.homeWinProb} / ${item.prediction.drawProb} / ${item.prediction.awayWinProb}`
                            : 'N/A'}
                        </td>
                        <td className="px-2 py-3 text-right font-mono-num font-semibold text-emerald-400">
                          {item.prediction.available
                            ? `${item.prediction.homeExpectedGoals} – ${item.prediction.awayExpectedGoals}`
                            : 'N/A'}
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={`text-xs font-bold ${
                              item.prediction.confidence === 'High'
                                ? 'text-emerald-400'
                                : item.prediction.confidence === 'Moderate'
                                  ? 'text-amber-300'
                                  : 'text-[#FF5B64]'
                            }`}
                          >
                            {item.prediction.confidence}
                          </span>
                        </td>
                        <td className="pl-2 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingAnalysis(item)}
                              className="min-h-[32px] rounded-sm border border-[#253552] bg-[#162136] px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-[#D9232E] hover:text-white"
                            >
                              Stats
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenAnalysis(item)}
                              className="min-h-[32px] rounded-sm bg-[#D9232E] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#EF2B36]"
                            >
                              Open / Edit
                            </button>
                            <button
                              type="button"
                              aria-label="Delete saved analysis"
                              onClick={() => setDeleteTarget(item)}
                              className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-sm border border-[#253552] bg-[#162136] text-slate-400 hover:border-[#D9232E] hover:bg-[#D9232E]/15 hover:text-[#FF5B64]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Compare Two Previous Predictions */}
      {comparedAnalyses && (
        <section className="overflow-hidden rounded-lg border border-[#D9232E] bg-[#111A2B] text-slate-100">
          <div
            className="flex items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5"
            style={{
              background:
                'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
            }}
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <GitCompare className="h-4 w-4 text-[#FF4D58]" />
              <span>Prediction Comparison</span>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="rounded-sm border border-[#253552] bg-[#162136] px-3 py-1 text-xs font-semibold text-slate-200 hover:border-[#D9232E] hover:text-white"
            >
              Clear Selection
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
            {comparedAnalyses.map((a) => (
              <div key={a.id} className="rounded-sm border border-[#1E2B44] bg-[#0D1524] text-sm">
                <div className="border-b border-[#1E2B44] px-4 py-2.5">
                  <div className="font-bold text-[#FF4D58]">
                    {a.homeTeam} vs {a.awayTeam}
                  </div>
                  <div className="font-mono-num text-xs text-slate-400">
                    {a.matchDate || 'No date'} · {a.prediction.confidence} Confidence
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 p-4 text-xs">
                  <div className="text-slate-400">Predicted Result</div>
                  <div className="text-right font-semibold text-white">{a.prediction.predictedResult}</div>
                  <div className="text-slate-400">1 / X / 2 %</div>
                  <div className="text-right font-mono-num font-semibold text-emerald-400">
                    {a.prediction.available
                      ? `${a.prediction.homeWinProb}% / ${a.prediction.drawProb}% / ${a.prediction.awayWinProb}%`
                      : 'N/A'}
                  </div>
                  <div className="text-slate-400">Expected Goals</div>
                  <div className="text-right font-mono-num text-white">
                    {a.prediction.available
                      ? `${a.prediction.homeExpectedGoals} – ${a.prediction.awayExpectedGoals}`
                      : 'N/A'}
                  </div>
                  <div className="text-slate-400">Over 2.5 / BTTS Yes</div>
                  <div className="text-right font-mono-num text-white">
                    {a.prediction.over25Prob !== null ? `${a.prediction.over25Prob}%` : 'N/A'} /{' '}
                    {a.prediction.bttsYesProb !== null ? `${a.prediction.bttsYesProb}%` : 'N/A'}
                  </div>
                  <div className="text-slate-400">Actual Result</div>
                  <div className="text-right text-slate-200">{a.actualResultNote || 'N/A'}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Entered Statistics Snapshot Viewer */}
      {inspectingAnalysis && (
        <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
          <div
            className="flex items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5"
            style={{
              background:
                'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
            }}
          >
            <h2 className="text-sm font-bold text-[#FF4D58]">
              Entered Statistics Snapshot: {inspectingAnalysis.homeTeam} vs {inspectingAnalysis.awayTeam}
            </h2>
            <button
              type="button"
              onClick={() => setInspectingAnalysis(null)}
              className="rounded-sm border border-[#253552] bg-[#162136] px-3 py-1 text-xs font-semibold text-slate-200 hover:border-[#D9232E] hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="overflow-x-auto p-5">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#253552] text-slate-400">
                  <th className="py-2 pr-3">Metric</th>
                  <th className="px-3 py-2 text-right">{inspectingAnalysis.homeTeam}</th>
                  <th className="pl-3 py-2 text-right">{inspectingAnalysis.awayTeam}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2942] font-mono-num">
                {(
                  [
                    ['Sample Matches', inspectingAnalysis.homeProfileSnapshot.sampleSize, inspectingAnalysis.awayProfileSnapshot.sampleSize],
                    ['Goals Scored / M', fmt(inspectingAnalysis.homeProfileSnapshot.goalsScored), fmt(inspectingAnalysis.awayProfileSnapshot.goalsScored)],
                    ['Goals Conceded / M', fmt(inspectingAnalysis.homeProfileSnapshot.goalsConceded), fmt(inspectingAnalysis.awayProfileSnapshot.goalsConceded)],
                    ['xG / M', fmt(inspectingAnalysis.homeProfileSnapshot.xg), fmt(inspectingAnalysis.awayProfileSnapshot.xg)],
                    ['xGA / M', fmt(inspectingAnalysis.homeProfileSnapshot.xga), fmt(inspectingAnalysis.awayProfileSnapshot.xga)],
                    ['xGOT / M', fmt(inspectingAnalysis.homeProfileSnapshot.xgot), fmt(inspectingAnalysis.awayProfileSnapshot.xgot)],
                    ['Shots / M', fmt(inspectingAnalysis.homeProfileSnapshot.shots), fmt(inspectingAnalysis.awayProfileSnapshot.shots)],
                    ['Shots on Target / M', fmt(inspectingAnalysis.homeProfileSnapshot.shotsOnTarget), fmt(inspectingAnalysis.awayProfileSnapshot.shotsOnTarget)],
                    ['Corners For / Against', `${fmt(inspectingAnalysis.homeProfileSnapshot.cornersFor)} / ${fmt(inspectingAnalysis.homeProfileSnapshot.cornersAgainst)}`, `${fmt(inspectingAnalysis.awayProfileSnapshot.cornersFor)} / ${fmt(inspectingAnalysis.awayProfileSnapshot.cornersAgainst)}`],
                    ['PPDA', fmt(inspectingAnalysis.homeProfileSnapshot.ppda), fmt(inspectingAnalysis.awayProfileSnapshot.ppda)],
                    ['Possession %', fmt(inspectingAnalysis.homeProfileSnapshot.possessionPct), fmt(inspectingAnalysis.awayProfileSnapshot.possessionPct)],
                    ['GK Save %', fmt(inspectingAnalysis.homeProfileSnapshot.gkSavePct), fmt(inspectingAnalysis.awayProfileSnapshot.gkSavePct)],
                  ] as Array<[string, string | number, string | number]>
                ).map(([label, hVal, aVal]) => (
                  <tr key={label}>
                    <td className="py-2 pr-3 font-sans font-medium text-slate-300">{label}</td>
                    <td className="px-3 py-2 text-right text-white">{hVal}</td>
                    <td className="pl-3 py-2 text-right text-white">{aVal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Analysis"
        message={
          deleteTarget
            ? `Delete the saved analysis for ${deleteTarget.homeTeam} vs ${deleteTarget.awayTeam}?`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
