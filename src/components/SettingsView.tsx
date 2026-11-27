import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';
import {
  exportDatabaseBundle,
  matchRecordsToCsv,
  validateExportBundle,
} from '../db/indexedDb';
import type { ExportBundle, MatchRecord, SavedAnalysis } from '../types/epl';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  records: MatchRecord[];
  analyses: SavedAnalysis[];
  onImportBundle: (bundle: ExportBundle, mode: 'merge' | 'replace') => Promise<{ addedRecords: number; addedAnalyses: number }>;
  onClearAll: () => Promise<void>;
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  records,
  analyses,
  onImportBundle,
  onClearAll,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [pendingRestoreBundle, setPendingRestoreBundle] = useState<ExportBundle | null>(null);

  const handleExportJson = async () => {
    try {
      const bundle = await exportDatabaseBundle();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(JSON.stringify(bundle, null, 2), `epl-analysis-backup-${stamp}.json`, 'application/json');
      setStatus({ type: 'success', text: 'Full JSON backup exported.' });
    } catch (err) {
      setStatus({ type: 'error', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  };

  const handleExportCsv = () => {
    try {
      const csv = matchRecordsToCsv(records);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(csv, `epl-analysis-records-${stamp}.csv`, 'text/csv;charset=utf-8;');
      setStatus({ type: 'success', text: `Exported ${records.length} match records to CSV.` });
    } catch (err) {
      setStatus({ type: 'error', text: err instanceof Error ? err.message : 'CSV export failed.' });
    }
  };

  const handleFileRead = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'merge' | 'replace'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const bundle = validateExportBundle(parsed);

      if (mode === 'replace') {
        setPendingRestoreBundle(bundle);
      } else {
        const res = await onImportBundle(bundle, 'merge');
        setStatus({
          type: 'success',
          text: `Imported ${res.addedRecords} match records and ${res.addedAnalyses} saved analyses.`,
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to parse JSON file.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestoreBundle) return;
    try {
      const res = await onImportBundle(pendingRestoreBundle, 'replace');
      setStatus({
        type: 'success',
        text: `Backup restored: ${res.addedRecords} match records and ${res.addedAnalyses} saved analyses.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Restore failed.',
      });
    } finally {
      setPendingRestoreBundle(null);
    }
  };

  const handleConfirmClearAll = async () => {
    setClearDialogOpen(false);
    try {
      await onClearAll();
      setStatus({ type: 'success', text: 'All local data cleared.' });
    } catch (err) {
      setStatus({ type: 'error', text: err instanceof Error ? err.message : 'Clear failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
          <h1 className="text-lg font-bold text-[#EAB308]">Settings & Data Management</h1>
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#5E564D]">
            <span className="font-mono-num">{records.length} match records stored locally</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{analyses.length} saved analyses stored locally</span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {status && (
            <div
              role="status"
              className={`mb-5 rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                status.type === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-[#15803D]'
                  : 'border-red-300 bg-red-50 text-[#B91C1C]'
              }`}
            >
              {status.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Export JSON */}
            <div className="flex flex-col justify-between rounded-xl border border-[#DECBB5] bg-white">
              <div className="border-b border-[#EFE4D6] px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#EAB308]">Export All Data (JSON)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs text-[#5E564D]">
                  Download complete device backup including match records and saved analyses.
                </p>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#F6C945] px-4 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] sm:text-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>

            {/* Import JSON */}
            <div className="flex flex-col justify-between rounded-xl border border-[#DECBB5] bg-white">
              <div className="border-b border-[#EFE4D6] px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#EAB308]">Import Data (JSON)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs text-[#5E564D]">
                  Merge records and analyses from a JSON export without overwriting existing entries.
                </p>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => handleFileRead(e, 'merge')}
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#DECBB5] bg-[#FBF2E6] px-4 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#F3E5D3] sm:text-sm"
                >
                  <Upload className="h-4 w-4" />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>

            {/* Export CSV */}
            <div className="flex flex-col justify-between rounded-xl border border-[#DECBB5] bg-white">
              <div className="border-b border-[#EFE4D6] px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#EAB308]">Export Match Records (CSV)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs text-[#5E564D]">
                  Export all manually entered team and match statistics in spreadsheet CSV format.
                </p>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#DECBB5] bg-[#FBF2E6] px-4 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#F3E5D3] sm:text-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Restore Backup */}
            <div className="flex flex-col justify-between rounded-xl border border-[#DECBB5] bg-white">
              <div className="border-b border-[#EFE4D6] px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#EAB308]">Restore Backup</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs text-[#5E564D]">
                  Replace current local storage with a previously exported JSON backup file.
                </p>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => handleFileRead(e, 'replace')}
                />
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-[#9A6E04] transition-colors hover:bg-amber-100 sm:text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restore Backup</span>
                </button>
              </div>
            </div>

            {/* Clear All Data */}
            <div className="flex flex-col justify-between rounded-xl border border-red-200 bg-white">
              <div className="border-b border-red-100 px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#EAB308]">Clear All Data</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs text-[#5E564D]">
                  Permanently remove all match records and saved analyses from this device.
                </p>
                <button
                  type="button"
                  onClick={() => setClearDialogOpen(true)}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#DC2626] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#B91C1C] sm:text-sm"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Clear All Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={clearDialogOpen}
        title="Clear All Local Data"
        message={`This will permanently delete all ${records.length} match records and ${analyses.length} saved analyses from IndexedDB. Export a backup first if needed.`}
        confirmLabel="Clear Everything"
        destructive
        onConfirm={handleConfirmClearAll}
        onCancel={() => setClearDialogOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingRestoreBundle)}
        title="Restore Backup"
        message={
          pendingRestoreBundle
            ? `Replacing local storage will overwrite current data with ${pendingRestoreBundle.matchRecords.length} match records and ${pendingRestoreBundle.savedAnalyses.length} saved analyses.`
            : ''
        }
        confirmLabel="Restore Backup"
        destructive
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestoreBundle(null)}
      />
    </div>
  );
};
