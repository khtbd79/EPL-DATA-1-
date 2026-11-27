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
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D0BA] px-4 py-3.5 sm:px-6">
          <h1 className="text-lg font-bold text-[#EAB308]">Match History</h1>
          <span className="font-mono-num text-xs font-medium text-[#5E564D]">
            {filtered.length} saved analyses
          </span>
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-[#786F65]" />
              <input
                type="text"
                placeholder="Search teams, notes, outcomes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white pr-3 pl-9 text-sm text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by Team"
              value={filterTeam}
              onChange={(e) => setFilterTeam(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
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
              className="min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] focus:border-[#D9A418] focus:outline-none font-mono-num"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-10 text-center text-sm font-medium text-[#5E564D]">
              {analyses.length === 0 ? 'No saved match analyses yet.' : 'No saved analyses match your filters.'}
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2D0BA] text-xs font-semibold text-[#5E564D]">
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
              <tbody className="divide-y divide-[#E8D8C5]">
                {filtered.map((item) => {
                  const selectedForCompare = compareIds.includes(item.id);
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-[#F4E6D4]">
                      <td className="py-3 pr-2">
                        <button
                          type="button"
                          onClick={() => toggleCompare(item.id)}
                          aria-pressed={selectedForCompare}
                          className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            selectedForCompare
                              ? 'bg-[#F6C945] text-[#181A1F]'
                              : 'border border-[#DECBB5] bg-white text-[#4A433B] hover:bg-[#F3E5D3]'
                          }`}
                        >
                          {selectedForCompare ? 'Selected' : 'Select'}
                        </button>
                      </td>
                      <td className="px-2 py-3 font-mono-num text-[#4A433B]">
                        {item.matchDate || 'N/A'}
                      </td>
                      <td className="px-2 py-3">
                        <div className="font-semibold text-[#181A1F]">
                          {item.homeTeam} vs {item.awayTeam}
                        </div>
                        {item.actualResultNote && (
                          <div className="text-xs text-[#5E564D]">Actual: {item.actualResultNote}</div>
                        )}
                      </td>
                      <td className="px-2 py-3 font-medium text-[#181A1F]">{item.prediction.predictedResult}</td>
                      <td className="px-2 py-3 text-right font-mono-num text-[#181A1F]">
                        {item.prediction.available
                          ? `${item.prediction.homeWinProb} / ${item.prediction.drawProb} / ${item.prediction.awayWinProb}`
                          : 'N/A'}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num font-semibold text-[#15803D]">
                        {item.prediction.available
                          ? `${item.prediction.homeExpectedGoals} – ${item.prediction.awayExpectedGoals}`
                          : 'N/A'}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={`text-xs font-bold ${
                            item.prediction.confidence === 'High'
                              ? 'text-[#15803D]'
                              : item.prediction.confidence === 'Moderate'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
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
                            className="min-h-[32px] rounded-lg border border-[#DECBB5] bg-white px-2.5 py-1 text-xs font-semibold text-[#181A1F] hover:bg-[#F3E5D3]"
                          >
                            Stats
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenAnalysis(item)}
                            className="min-h-[32px] rounded-lg bg-[#F6C945] px-2.5 py-1 text-xs font-bold text-[#181A1F] hover:bg-[#E8B832]"
                          >
                            Open / Edit
                          </button>
                          <button
                            type="button"
                            aria-label="Delete saved analysis"
                            onClick={() => setDeleteTarget(item)}
                            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] hover:bg-red-50"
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
        <section className="rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] text-[#181A1F]">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2CBB2] px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#EAB308]">
              <GitCompare className="h-4 w-4 text-[#EAB308]" />
              <span>Prediction Comparison</span>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="rounded-full border border-[#DECBB5] bg-white px-3 py-1 text-xs font-semibold text-[#5E564D] hover:text-[#181A1F]"
            >
              Clear Selection
            </button>
          </div>

          <div className="p-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {comparedAnalyses.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#DECBB5] bg-white text-sm">
                <div className="border-b border-[#EFE4D6] px-4 py-2.5">
                  <div className="font-bold text-[#EAB308]">
                    {a.homeTeam} vs {a.awayTeam}
                  </div>
                  <div className="text-xs text-[#5E564D] font-mono-num">
                    {a.matchDate || 'No date'} · {a.prediction.confidence} Confidence
                  </div>
                </div>
                <div className="p-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="text-[#5E564D]">Predicted Result</div>
                  <div className="text-right font-semibold text-[#181A1F]">{a.prediction.predictedResult}</div>
                  <div className="text-[#5E564D]">1 / X / 2 %</div>
                  <div className="text-right font-mono-num font-semibold text-[#15803D]">
                    {a.prediction.available
                      ? `${a.prediction.homeWinProb}% / ${a.prediction.drawProb}% / ${a.prediction.awayWinProb}%`
                      : 'N/A'}
                  </div>
                  <div className="text-[#5E564D]">Expected Goals</div>
                  <div className="text-right font-mono-num text-[#181A1F]">
                    {a.prediction.available
                      ? `${a.prediction.homeExpectedGoals} – ${a.prediction.awayExpectedGoals}`
                      : 'N/A'}
                  </div>
                  <div className="text-[#5E564D]">Over 2.5 / BTTS Yes</div>
                  <div className="text-right font-mono-num text-[#181A1F]">
                    {a.prediction.over25Prob !== null ? `${a.prediction.over25Prob}%` : 'N/A'} /{' '}
                    {a.prediction.bttsYesProb !== null ? `${a.prediction.bttsYesProb}%` : 'N/A'}
                  </div>
                  <div className="text-[#5E564D]">Actual Result</div>
                  <div className="text-right text-[#181A1F]">{a.actualResultNote || 'N/A'}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Entered Statistics Snapshot Viewer */}
      {inspectingAnalysis && (
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2D0BA] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#EAB308]">
              Entered Statistics Snapshot: {inspectingAnalysis.homeTeam} vs {inspectingAnalysis.awayTeam}
            </h2>
            <button
              type="button"
              onClick={() => setInspectingAnalysis(null)}
              className="rounded-full border border-[#DECBB5] bg-white px-3 py-1 text-xs font-semibold text-[#5E564D] hover:text-[#181A1F]"
            >
              Close
            </button>
          </div>

          <div className="p-5 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E2D0BA] text-[#5E564D]">
                  <th className="py-2 pr-3">Metric</th>
                  <th className="px-3 py-2 text-right">{inspectingAnalysis.homeTeam}</th>
                  <th className="pl-3 py-2 text-right">{inspectingAnalysis.awayTeam}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8D8C5] font-mono-num">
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
                    <td className="py-2 pr-3 font-sans font-medium text-[#4A433B]">{label}</td>
                    <td className="px-3 py-2 text-right text-[#181A1F]">{hVal}</td>
                    <td className="pl-3 py-2 text-right text-[#181A1F]">{aVal}</td>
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
