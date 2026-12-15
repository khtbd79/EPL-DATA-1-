import React, { useRef, useState } from 'react';
import { Download, Monitor, RotateCcw, Trash2, Upload } from 'lucide-react';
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

const OFFLINE_SERVER_PS1 = [
  'param([string]$RootHtml, [int]$Port = 48731)',
  '$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)',
  'try { $listener.Start() } catch { exit 0 }',
  '$cachedBytes = $null',
  '$cachedWrite = [datetime]::MinValue',
  'while ($true) {',
  '  $client = $listener.AcceptTcpClient()',
  '  try {',
  '    $stream = $client.GetStream()',
  '    $stream.ReadTimeout = 1000',
  '    $buf = New-Object byte[] 2048',
  '    $read = 0',
  '    try { $read = $stream.Read($buf, 0, $buf.Length) } catch {}',
  '    $req = [System.Text.Encoding]::ASCII.GetString($buf, 0, $read)',
  '    $firstLine = ($req -split "`r?`n")[0]',
  '    if ($firstLine -match "/__epl_ping") {',
  '      $body = [System.Text.Encoding]::ASCII.GetBytes("EPL_OK")',
  '      $hdr = "HTTP/1.1 200 OK`r`nContent-Type: text/plain`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"',
  '      $hb = [System.Text.Encoding]::ASCII.GetBytes($hdr)',
  '      $stream.Write($hb, 0, $hb.Length)',
  '      $stream.Write($body, 0, $body.Length)',
  '    } else {',
  '      $wt = [System.IO.File]::GetLastWriteTimeUtc($RootHtml)',
  '      if ($null -eq $cachedBytes -or $wt -ne $cachedWrite) {',
  '        $cachedBytes = [System.IO.File]::ReadAllBytes($RootHtml)',
  '        $cachedWrite = $wt',
  '      }',
  '      $hdr = "HTTP/1.1 200 OK`r`nContent-Type: text/html; charset=utf-8`r`nCache-Control: no-store`r`nContent-Length: $($cachedBytes.Length)`r`nConnection: close`r`n`r`n"',
  '      $hb = [System.Text.Encoding]::ASCII.GetBytes($hdr)',
  '      $stream.Write($hb, 0, $hb.Length)',
  '      $stream.Write($cachedBytes, 0, $cachedBytes.Length)',
  '    }',
  '    $stream.Flush()',
  '  } catch {} finally {',
  '    $client.Close()',
  '  }',
  '}',
].join('\r\n');

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function wrapBase64(b64: string, width = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    lines.push(b64.slice(i, i + width));
  }
  return lines.join('\r\n');
}

function buildOfflineBatScript(offlineHtml: string, seedId: string): string {
  const htmlB64 = wrapBase64(utf8ToBase64(offlineHtml));
  const srvB64 = utf8ToBase64(OFFLINE_SERVER_PS1);

  const headerLines = [
    '@echo off',
    'setlocal EnableExtensions',
    'title EPL ANALYSIS',
    'set "APP_DIR=%LOCALAPPDATA%\\EPL_ANALYSIS"',
    'set "HTML_FILE=%APP_DIR%\\EPL-ANALYSIS.html"',
    'set "VER_FILE=%APP_DIR%\\.build_id"',
    'set "SRV_FILE=%APP_DIR%\\server.ps1"',
    'set "VBS_FILE=%APP_DIR%\\launch_srv.vbs"',
    'set "B64_FILE=%APP_DIR%\\payload.b64"',
    'set "PROFILE_DIR=%APP_DIR%\\Profile"',
    'set "PORT=48731"',
    'set "APP_URL=http://127.0.0.1:48731/"',
    `set "BUILD_ID=${seedId}"`,
    '',
    'if not exist "%APP_DIR%" mkdir "%APP_DIR%"',
    'if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"',
    '',
    'set "NEED_UNPACK=1"',
    'set "CUR_VER="',
    'if exist "%HTML_FILE%" if exist "%VER_FILE%" set /p CUR_VER=<"%VER_FILE%"',
    'if "%CUR_VER%"=="%BUILD_ID%" set "NEED_UNPACK=0"',
    '',
    'if "%NEED_UNPACK%"=="1" goto :unpack',
    'goto :ensure_server',
    '',
    ':unpack',
    `more +__PAYLOAD_SKIP__ "%~f0" > "%B64_FILE%"`,
    'certutil -f -decode "%B64_FILE%" "%HTML_FILE%" >nul 2>&1',
    'if errorlevel 1 (',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=[System.IO.File]::ReadAllText($env:B64_FILE);[System.IO.File]::WriteAllBytes($env:HTML_FILE,[Convert]::FromBase64String($b))"',
    ')',
    'del /q "%B64_FILE%" >nul 2>&1',
    'if not exist "%HTML_FILE%" (',
    '  echo Unable to extract offline application.',
    '  pause',
    '  exit /b 1',
    ')',
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "[System.IO.File]::WriteAllBytes($env:SRV_FILE,[Convert]::FromBase64String('${srvB64}'))"`,
    'echo Set sh = CreateObject("WScript.Shell")>"%VBS_FILE%"',
    'echo sh.Run "powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ ^& WScript.Arguments(0) ^& """ -RootHtml """ ^& WScript.Arguments(1) ^& """ -Port " ^& WScript.Arguments(2), 0, False>>"%VBS_FILE%"',
    '>"%VER_FILE%" echo %BUILD_ID%',
    '',
    ':ensure_server',
    'if not exist "%SRV_FILE%" (',
    `  powershell -NoProfile -ExecutionPolicy Bypass -Command "[System.IO.File]::WriteAllBytes($env:SRV_FILE,[Convert]::FromBase64String('${srvB64}'))"`,
    ')',
    'if not exist "%VBS_FILE%" (',
    '  echo Set sh = CreateObject("WScript.Shell")>"%VBS_FILE%"',
    '  echo sh.Run "powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ ^& WScript.Arguments(0) ^& """ -RootHtml """ ^& WScript.Arguments(1) ^& """ -Port " ^& WScript.Arguments(2), 0, False>>"%VBS_FILE%"',
    ')',
    'powershell -NoProfile -ExecutionPolicy Bypass -Command "try{$c=New-Object System.Net.Sockets.TcpClient;$ar=$c.BeginConnect(\'127.0.0.1\',%PORT%,$null,$null);if($ar.AsyncWaitHandle.WaitOne(120)){$c.EndConnect($ar);$c.Close();exit 0}else{$c.Close();exit 1}}catch{exit 1}" >nul 2>&1',
    'if errorlevel 1 (',
    '  wscript.exe //B //Nologo "%VBS_FILE%" "%SRV_FILE%" "%HTML_FILE%" "%PORT%"',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "for($i=0;$i -lt 30;$i++){try{$c=New-Object System.Net.Sockets.TcpClient(\'127.0.0.1\',%PORT%);$c.Close();exit 0}catch{Start-Sleep -Milliseconds 100}};exit 1" >nul 2>&1',
    ')',
    '',
    'set "HOST_EXE="',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "HOST_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined HOST_EXE if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "HOST_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined HOST_EXE if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "HOST_EXE=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined HOST_EXE if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" set "HOST_EXE=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined HOST_EXE if exist "%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe" set "HOST_EXE=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined HOST_EXE if exist "%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe" set "HOST_EXE=%ProgramFiles%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"',
    '',
    'if defined HOST_EXE (',
    '  start "" "%HOST_EXE%" --app="%APP_URL%" --user-data-dir="%PROFILE_DIR%" --no-first-run --no-default-browser-check',
    ') else (',
    '  start "" "%APP_URL%"',
    ')',
    'exit /b 0',
    '::___EPL_PAYLOAD_START___',
  ];

  const payloadSkip = headerLines.length;
  const finalizedHeader = headerLines
    .map((line) => line.replace('__PAYLOAD_SKIP__', String(payloadSkip)))
    .join('\r\n');

  return `${finalizedHeader}\r\n${htmlB64}\r\n`;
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
  const [buildingBat, setBuildingBat] = useState(false);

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

  const handleDownloadOfflineBat = async () => {
    setBuildingBat(true);
    setStatus(null);
    try {
      const resp = await fetch('/epl-offline.html', { cache: 'no-store' });
      if (!resp.ok) {
        throw new Error('Offline application bundle is not available yet.');
      }
      const templateHtml = await resp.text();
      if (!templateHtml.includes('<!--__EPL_SEED_MARKER__-->')) {
        throw new Error('Offline bundle template marker missing.');
      }

      const bundle = await exportDatabaseBundle();
      const seedId = `seed_${Date.now()}`;
      const safeJson = JSON.stringify(bundle).replace(/</g, '\\u003c');
      const seedScript = `<script>window.__EPL_EMBEDDED_SEED_ID__=${JSON.stringify(seedId)};window.__EPL_EMBEDDED_BACKUP__=${safeJson};</script>`;
      const hydratedHtml = templateHtml.replace('<!--__EPL_SEED_MARKER__-->', seedScript);

      const batContent = buildOfflineBatScript(hydratedHtml, seedId);
      downloadBlob(batContent, 'EPL-ANALYSIS-Offline.bat', 'text/plain;charset=utf-8');
      setStatus({
        type: 'success',
        text: 'Offline launcher (EPL-ANALYSIS-Offline.bat) downloaded with your current data embedded.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate offline .bat launcher.',
      });
    } finally {
      setBuildingBat(false);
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
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5 sm:px-6"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
            Settings &amp; <span className="text-[#FF4D58]">Data Management</span>
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-300">
            <span className="font-mono-num">{records.length} match records stored locally</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{analyses.length} saved analyses stored locally</span>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {status && (
            <div
              role="status"
              className={`mb-5 rounded-md border px-4 py-2.5 text-sm font-semibold ${
                status.type === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                  : 'border-red-500/35 bg-red-500/15 text-red-300'
              }`}
            >
              {status.text}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Offline Windows Desktop Launcher (.bat) */}
            <div className="flex flex-col justify-between rounded-lg border border-[#D9232E] bg-[#0D1524]">
              <div className="border-b border-[#1E2B44] px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#FF4D58]">Offline Desktop Launcher (.bat)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
                  Download a self-contained Windows .bat launcher with the full app and your current standings &amp; match data packed inside. Double-click to open instantly offline in a standalone app window.
                </p>
                <button
                  type="button"
                  disabled={buildingBat}
                  onClick={handleDownloadOfflineBat}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm bg-[#D9232E] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] disabled:opacity-60 sm:text-xs"
                >
                  <Monitor className="h-4 w-4" />
                  <span>{buildingBat ? 'Building .bat...' : 'Download .bat Launcher'}</span>
                </button>
              </div>
            </div>

            {/* Export JSON */}
            <div className="flex flex-col justify-between rounded-lg border border-[#1E2B44] bg-[#0D1524]">
              <div className="border-b border-[#1E2B44] px-4 py-2.5">
                <h2 className="text-sm font-bold text-white">Export All Data (JSON)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
                  Download complete device backup including match records and saved analyses.
                </p>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-[#253552] bg-[#162136] px-4 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-[#D9232E] hover:text-white sm:text-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>

            {/* Import JSON */}
            <div className="flex flex-col justify-between rounded-lg border border-[#1E2B44] bg-[#0D1524]">
              <div className="border-b border-[#1E2B44] px-4 py-2.5">
                <h2 className="text-sm font-bold text-white">Import Data (JSON)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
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
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-[#253552] bg-[#162136] px-4 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-[#D9232E] hover:text-white sm:text-sm"
                >
                  <Upload className="h-4 w-4" />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>

            {/* Export CSV */}
            <div className="flex flex-col justify-between rounded-lg border border-[#1E2B44] bg-[#0D1524]">
              <div className="border-b border-[#1E2B44] px-4 py-2.5">
                <h2 className="text-sm font-bold text-white">Export Match Records (CSV)</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
                  Export all manually entered team and match statistics in spreadsheet CSV format.
                </p>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-[#253552] bg-[#162136] px-4 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-[#D9232E] hover:text-white sm:text-sm"
                >
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Restore Backup */}
            <div className="flex flex-col justify-between rounded-lg border border-[#1E2B44] bg-[#0D1524]">
              <div className="border-b border-[#1E2B44] px-4 py-2.5">
                <h2 className="text-sm font-bold text-white">Restore Backup</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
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
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-amber-500/35 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 transition-colors hover:bg-amber-500/25 sm:text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restore Backup</span>
                </button>
              </div>
            </div>

            {/* Clear All Data */}
            <div className="flex flex-col justify-between rounded-lg border border-[#D9232E]/40 bg-[#0D1524]">
              <div className="border-b border-[#D9232E]/25 px-4 py-2.5">
                <h2 className="text-sm font-bold text-[#FF4D58]">Clear All Data</h2>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-xs leading-relaxed text-slate-400">
                  Permanently remove all match records and saved analyses from this device.
                </p>
                <button
                  type="button"
                  onClick={() => setClearDialogOpen(true)}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-sm bg-[#D9232E] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] sm:text-sm"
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
