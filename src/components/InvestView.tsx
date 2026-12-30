import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  FileDown,
  Lock,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  allocateBudgetAcrossMarkets,
  computeBankrollSummary,
  computeInvestRowMath,
  computeMonthlyInvestReports,
  computeWeeklyInvestSummary,
  computeYearlyInvestReports,
  formatMoneyAmount,
  INVEST_CURRENCIES,
  loadInvestCurrency,
  loadInvestEntries,
  loadInvestMeta,
  loadInvestStartingBalance,
  saveInvestCurrency,
  saveInvestEntries,
  saveInvestMeta,
  saveInvestStartingBalance,
  syncInvestEntriesFromAiTeam,
  type InvestCurrencyCode,
  type InvestEntry,
  type InvestLedgerMeta,
  type InvestSplitMode,
  type InvestStatus,
  type PeriodInvestReportRow,
} from '../engine/invest';
import type {
  MatchRecord,
  TeamPointsEntry,
  UpcomingFixtureEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import { downloadInvestPdf, downloadPeriodInvestPdf } from '../utils/investPdf';
import {
  detectUpcomingTargetWeek,
  formatShortMarketLabelFromRaw,
  getTopFiveAiMatches,
} from './AiTeamView';

interface InvestViewProps {
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  customFixturesByWeek?: Record<number, UpcomingFixtureEntry[]>;
  onOpenDataEntry?: () => void;
  onOpenAiTeam?: () => void;
}

type InvestTabMode = 'weekly' | 'monthly' | 'yearly';

function marketBadgeClass(prob: number): string {
  if (prob >= 72) return 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300';
  if (prob >= 62) return 'border-sky-500/35 bg-sky-500/15 text-sky-300';
  return 'border-amber-500/35 bg-amber-500/15 text-amber-300';
}

function statusSelectClass(status: InvestStatus): string {
  if (status === 'won') {
    return 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300';
  }
  if (status === 'lost') {
    return 'border-red-500/50 bg-red-500/15 text-red-300';
  }
  if (status === 'void') {
    return 'border-slate-500/40 bg-slate-500/15 text-slate-300';
  }
  return 'border-amber-500/40 bg-amber-500/10 text-amber-200';
}

export const InvestView: React.FC<InvestViewProps> = ({
  records,
  standings,
  weeklyMatches,
  customFixturesByWeek,
  onOpenDataEntry,
  onOpenAiTeam,
}) => {
  const targetWeek = useMemo(
    () => detectUpcomingTargetWeek(weeklyMatches, standings),
    [weeklyMatches, standings]
  );

  const topFiveMatches = useMemo(
    () => getTopFiveAiMatches(targetWeek, records, standings, weeklyMatches, customFixturesByWeek),
    [targetWeek, records, standings, weeklyMatches, customFixturesByWeek]
  );

  const [entries, setEntries] = useState<InvestEntry[]>(() => loadInvestEntries());
  const [currencyCode, setCurrencyCode] = useState<InvestCurrencyCode>(() => loadInvestCurrency());
  const [startingBalance, setStartingBalance] = useState<number>(() => loadInvestStartingBalance());
  const [startingBalanceInput, setStartingBalanceInput] = useState<string>(() => {
    const val = loadInvestStartingBalance();
    return val > 0 ? String(val) : '';
  });
  const [meta, setMeta] = useState<InvestLedgerMeta>(() => loadInvestMeta());

  const [tabMode, setTabMode] = useState<InvestTabMode>('weekly');
  const [selectedWeek, setSelectedWeek] = useState<number>(targetWeek);
  const [budgetInput, setBudgetInput] = useState<string>(() => {
    const saved = loadInvestMeta().weeklyBudgets[String(targetWeek)];
    return saved && saved > 0 ? String(saved) : '';
  });
  const [splitMode, setSplitMode] = useState<InvestSplitMode>('ev-only');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'warn'; text: string } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const showFeedback = (type: 'success' | 'warn', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3800);
  };

  // Auto-sync current AI Team Top 5 suitable markets into persistent ledger
  useEffect(() => {
    if (topFiveMatches.length === 0) return;
    const synced = syncInvestEntriesFromAiTeam(
      targetWeek,
      topFiveMatches,
      formatShortMarketLabelFromRaw
    );
    setEntries(synced);
  }, [targetWeek, topFiveMatches]);

  // Available saved weeks (latest first)
  const availableWeeks = useMemo(() => {
    const weeks = new Set<number>();
    for (const e of entries) weeks.add(e.week);
    if (topFiveMatches.length > 0) weeks.add(targetWeek);
    return [...weeks].sort((a, b) => b - a);
  }, [entries, topFiveMatches.length, targetWeek]);

  useEffect(() => {
    if (availableWeeks.length > 0 && !availableWeeks.includes(selectedWeek)) {
      setSelectedWeek(availableWeeks[0]);
    }
  }, [availableWeeks, selectedWeek]);

  useEffect(() => {
    const saved = meta.weeklyBudgets[String(selectedWeek)];
    setBudgetInput(saved && saved > 0 ? String(saved) : '');
    setConfirmClearOpen(false);
  }, [selectedWeek, meta.weeklyBudgets]);

  const weekEntries = useMemo(() => {
    return entries
      .filter((e) => e.week === selectedWeek)
      .sort((a, b) => a.matchRank - b.matchRank || b.probability - a.probability);
  }, [entries, selectedWeek]);

  const isWeekLocked = useMemo(
    () => weekEntries.length > 0 && weekEntries.every((r) => Boolean(r.locked)),
    [weekEntries]
  );

  const matchRowGroups = useMemo(() => {
    const map = new Map<string, InvestEntry[]>();
    for (const row of weekEntries) {
      const k = `${row.matchRank}|${row.homeTeam}|${row.awayTeam}`;
      const list = map.get(k);
      if (list) list.push(row);
      else map.set(k, [row]);
    }
    return [...map.values()];
  }, [weekEntries]);

  const bankroll = useMemo(
    () => computeBankrollSummary(startingBalance, entries),
    [startingBalance, entries]
  );

  const summary = useMemo(
    () => computeWeeklyInvestSummary(selectedWeek, entries),
    [selectedWeek, entries]
  );

  const monthlyReports = useMemo(() => computeMonthlyInvestReports(entries), [entries]);
  const yearlyReports = useMemo(() => computeYearlyInvestReports(entries), [entries]);

  const handleCurrencyChange = (next: InvestCurrencyCode) => {
    setCurrencyCode(next);
    saveInvestCurrency(next);
  };

  const commitStartingBalance = (raw: string) => {
    const cleaned = raw.trim();
    if (cleaned === '') {
      setStartingBalance(0);
      saveInvestStartingBalance(0);
      return;
    }
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setStartingBalance(parsed);
      saveInvestStartingBalance(parsed);
    }
  };

  const updateRow = (
    id: string,
    patch: Partial<Pick<InvestEntry, 'stake' | 'odds' | 'status'>>
  ) => {
    const nowIso = new Date().toISOString();
    setEntries((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: nowIso } : item
      );
      saveInvestEntries(next);
      return next;
    });
    const nextMeta: InvestLedgerMeta = { ...meta, lastSavedAt: nowIso };
    setMeta(nextMeta);
    saveInvestMeta(nextMeta);
  };

  const handleSaveLedger = () => {
    const nowIso = new Date().toISOString();
    const nextEntries = entries.map((item) =>
      item.week === selectedWeek ? { ...item, locked: true, updatedAt: nowIso } : item
    );
    saveInvestEntries(nextEntries);
    setEntries(nextEntries);

    const parsedBudget = Number(budgetInput);
    const nextBudgets = { ...meta.weeklyBudgets };
    if (Number.isFinite(parsedBudget) && parsedBudget > 0) {
      nextBudgets[String(selectedWeek)] = Math.floor(parsedBudget);
    }
    const nextMeta: InvestLedgerMeta = {
      lastSavedAt: nowIso,
      weeklyBudgets: nextBudgets,
    };
    setMeta(nextMeta);
    saveInvestMeta(nextMeta);
    showFeedback(
      'success',
      `Week ${selectedWeek} লেজার নিরাপদে সেভ ও লক করা হয়েছে। যেকোনো দিন এই উইক সিলেক্ট করলেই সব হিসাব একইভাবে পাবেন।`
    );
  };

  const handleAutoSplit = () => {
    const parsedBudget = Number(budgetInput.trim());
    const result = allocateBudgetAcrossMarkets(entries, selectedWeek, parsedBudget, splitMode);
    if (!result.ok) {
      showFeedback('warn', result.message);
      return;
    }

    const nowIso = new Date().toISOString();
    saveInvestEntries(result.updatedEntries);
    setEntries(result.updatedEntries);

    const nextMeta: InvestLedgerMeta = {
      lastSavedAt: nowIso,
      weeklyBudgets: {
        ...meta.weeklyBudgets,
        [String(selectedWeek)]: Math.floor(parsedBudget),
      },
    };
    setMeta(nextMeta);
    saveInvestMeta(nextMeta);
    showFeedback('success', result.message);
  };

  const handleManualSync = () => {
    const synced = syncInvestEntriesFromAiTeam(
      targetWeek,
      topFiveMatches,
      formatShortMarketLabelFromRaw
    );
    setEntries(synced);
    setSelectedWeek(targetWeek);
    showFeedback('success', `Week ${targetWeek}-এর সর্বশেষ AI Team মার্কেট সিঙ্ক করা হয়েছে।`);
  };

  const handleResetWeekInputs = () => {
    const nowIso = new Date().toISOString();
    setEntries((prev) => {
      const next = prev.map((item) =>
        item.week === selectedWeek
          ? {
              ...item,
              stake: null,
              odds: null,
              status: 'pending' as InvestStatus,
              locked: false,
              updatedAt: nowIso,
            }
          : item
      );
      saveInvestEntries(next);
      return next;
    });
    setConfirmClearOpen(false);
    showFeedback('success', `Week ${selectedWeek}-এর সব Stake ও Odds রিসেট করা হয়েছে।`);
  };

  const handleDownloadActivePdf = () => {
    if (tabMode === 'weekly') {
      if (weekEntries.length === 0) return;
      downloadInvestPdf(selectedWeek, weekEntries, currencyCode, startingBalance, entries);
    } else if (tabMode === 'monthly') {
      if (monthlyReports.length === 0) return;
      downloadPeriodInvestPdf('monthly', monthlyReports, currencyCode, startingBalance, entries);
    } else {
      if (yearlyReports.length === 0) return;
      downloadPeriodInvestPdf('yearly', yearlyReports, currencyCode, startingBalance, entries);
    }
  };

  const cur = INVEST_CURRENCIES[currencyCode];
  const lastSavedLabel = meta.lastSavedAt
    ? new Date(meta.lastSavedAt).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const renderPeriodReportTable = (rows: PeriodInvestReportRow[], mode: 'monthly' | 'yearly') => {
    if (rows.length === 0) {
      return (
        <div className="p-10 text-center text-sm font-medium text-slate-400">
          এখনো কোনো সেভ করা বিটের হিসাব নেই। Weekly Ledger-এ Bet ও Odds বসিয়ে সেভ করলে এখানে{' '}
          {mode === 'monthly' ? 'মাসিক' : 'বাৎসরিক'} লাভ-ক্ষতির রিপোর্ট তৈরি হবে।
        </div>
      );
    }

    return (
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm print:min-w-0">
          <thead>
            <tr className="border-b border-[#1E2B44] bg-[#0D1524] text-[11px] font-bold uppercase tracking-wider text-slate-400 print:border-slate-200 print:bg-slate-100 print:text-slate-700">
              <th className="px-4 py-3">{mode === 'monthly' ? 'Month' : 'Year'}</th>
              <th className="px-4 py-3">Weeks</th>
              <th className="px-4 py-3 text-center">Bets</th>
              <th className="px-4 py-3 text-center">W / L / P</th>
              <th className="px-4 py-3 text-right">Win Rate</th>
              <th className="px-4 py-3 text-right">Total Invested</th>
              <th className="px-4 py-3 text-right">Net P/L</th>
              <th className="px-4 py-3 text-right">ROI %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A263D] bg-[#0F1727] print:divide-slate-200 print:bg-white">
            {rows.map((row) => (
              <tr key={row.periodKey} className="transition-colors hover:bg-[#162238] print:hover:bg-white">
                <td className="px-4 py-3 font-bold text-white print:text-slate-900">
                  {row.label}
                </td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {row.weeks.map((w) => `W${w}`).join(', ')}
                </td>
                <td className="px-4 py-3 text-center font-mono-num font-bold text-slate-200 print:text-slate-900">
                  {row.activeBetCount}
                </td>
                <td className="px-4 py-3 text-center font-mono-num text-xs text-slate-300 print:text-slate-700">
                  <span className="text-emerald-400 print:text-emerald-700">{row.wonCount}</span>
                  {' / '}
                  <span className="text-[#FF5B64] print:text-red-700">{row.lostCount}</span>
                  {' / '}
                  <span className="text-amber-300 print:text-amber-700">{row.pendingCount}</span>
                </td>
                <td className="px-4 py-3 text-right font-mono-num font-bold text-sky-300 print:text-sky-700">
                  {row.winRatePct !== null ? `${row.winRatePct}%` : '—'}
                </td>
                <td className="px-4 py-3 text-right font-mono-num font-bold text-white print:text-slate-900">
                  {formatMoneyAmount(row.totalInvested, currencyCode)}
                </td>
                <td
                  className={`px-4 py-3 text-right font-mono-num font-extrabold ${
                    row.settledNetPL > 0
                      ? 'text-emerald-400 print:text-emerald-700'
                      : row.settledNetPL < 0
                        ? 'text-[#FF5B64] print:text-red-700'
                        : 'text-slate-300'
                  }`}
                >
                  {formatMoneyAmount(row.settledNetPL, currencyCode, { signed: true })}
                </td>
                <td
                  className={`px-4 py-3 text-right font-mono-num font-bold ${
                    row.roiPct !== null && row.roiPct > 0
                      ? 'text-emerald-400 print:text-emerald-700'
                      : row.roiPct !== null && row.roiPct < 0
                        ? 'text-[#FF5B64] print:text-red-700'
                        : 'text-slate-400'
                  }`}
                >
                  {row.roiPct !== null ? `${row.roiPct >= 0 ? '+' : ''}${row.roiPct}%` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Main Balance & Bankroll Strip (Always Live) */}
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100 print:border-slate-300 print:bg-white print:text-slate-900">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3 sm:px-6 print:border-slate-200 print:!bg-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(16, 185, 129, 0.14) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-emerald-500/20 text-emerald-400">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-wide text-white sm:text-base print:text-slate-900">
                Main Balance Ledger
              </h2>
              <p className="text-[11px] text-slate-400 print:text-slate-600">
                Pending থেকে Won / Lost করলেই মূল ব্যালেন্স স্বয়ংক্রিয়ভাবে প্লাস/মাইনাস হবে
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {lastSavedLabel && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                <Check className="h-3 w-3" />
                Saved {lastSavedLabel}
              </span>
            )}
            <select
              aria-label="Currency"
              value={currencyCode}
              onChange={(e) => handleCurrencyChange(e.target.value as InvestCurrencyCode)}
              className="h-8 rounded-sm border border-[#2C3E5E] bg-[#0D1524] px-2.5 text-xs font-bold text-slate-200 focus:border-[#D9232E] focus:outline-none"
            >
              {Object.values(INVEST_CURRENCIES).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:px-6">
          {/* Editable Starting Balance */}
          <div className="rounded-md border border-[#1E2B44] bg-[#0D1524] px-4 py-3 print:border-slate-200 print:bg-slate-50">
            <label
              htmlFor="invest-starting-balance"
              className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
            >
              Starting Balance ({cur.symbol})
            </label>
            <input
              id="invest-starting-balance"
              type="number"
              min="0"
              step="any"
              placeholder="e.g. 5000"
              value={startingBalanceInput}
              onChange={(e) => {
                setStartingBalanceInput(e.target.value);
                commitStartingBalance(e.target.value);
              }}
              className="mt-1 h-8 w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2.5 font-mono-num text-sm font-extrabold text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none print:border-0 print:bg-transparent print:px-0 print:text-slate-900"
            />
          </div>

          {/* Live Current Main Balance */}
          <div className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 print:border-emerald-200 print:bg-emerald-50">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300 print:text-emerald-700">
              Current Balance
            </div>
            <div
              className={`mt-1 font-mono-num text-lg font-extrabold sm:text-xl ${
                bankroll.currentBalance >= startingBalance
                  ? 'text-emerald-400 print:text-emerald-700'
                  : 'text-[#FF5B64] print:text-red-700'
              }`}
            >
              {formatMoneyAmount(bankroll.currentBalance, currencyCode)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-300 print:text-slate-600">
              Available: {formatMoneyAmount(bankroll.availableBalance, currencyCode)}
            </div>
          </div>

          {/* Pending Locked */}
          <div className="rounded-md border border-[#1E2B44] bg-[#0D1524] px-4 py-3 print:border-slate-200 print:bg-slate-50">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-300 print:text-amber-700">
              Locked in Pending
            </div>
            <div className="mt-1 font-mono-num text-lg font-extrabold text-white sm:text-xl print:text-slate-900">
              {formatMoneyAmount(bankroll.pendingLocked, currencyCode)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {bankroll.allTimePending} pending bets
            </div>
          </div>

          {/* All-Time Net Profit / Loss */}
          <div
            className={`rounded-md border px-4 py-3 ${
              bankroll.allTimeSettledPL >= 0
                ? 'border-emerald-500/30 bg-[#0D1524]'
                : 'border-red-500/35 bg-red-500/10'
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              All-Time Net P/L
            </div>
            <div
              className={`mt-1 font-mono-num text-lg font-extrabold sm:text-xl ${
                bankroll.allTimeSettledPL > 0
                  ? 'text-emerald-400 print:text-emerald-700'
                  : bankroll.allTimeSettledPL < 0
                    ? 'text-[#FF5B64] print:text-red-700'
                    : 'text-white print:text-slate-900'
              }`}
            >
              {formatMoneyAmount(bankroll.allTimeSettledPL, currencyCode, { signed: true })}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {bankroll.winRatePct !== null ? `WR ${bankroll.winRatePct}%` : 'No settled bets'}
              {bankroll.roiPct !== null && (
                <span className="ml-1.5">
                  · ROI {bankroll.roiPct >= 0 ? '+' : ''}
                  {bankroll.roiPct}%
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Ledger & Report Card */}
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100 print:border-slate-300 print:bg-white print:text-slate-900">
        {/* Header Bar with View Switcher + Actions */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5 sm:px-6 print:border-slate-200 print:!bg-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.28) 0%, rgba(17, 26, 43, 0.95) 60%)',
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl print:text-slate-900">
              {tabMode === 'weekly' ? (
                <>
                  Invest — <span className="text-[#FF4D58]">Week {selectedWeek}</span>
                </>
              ) : tabMode === 'monthly' ? (
                <>
                  Invest — <span className="text-[#FF4D58]">Monthly Report</span>
                </>
              ) : (
                <>
                  Invest — <span className="text-[#FF4D58]">Yearly Report</span>
                </>
              )}
            </h1>

            {tabMode === 'weekly' && availableWeeks.length > 0 && (
              <div className="flex items-center gap-1.5 print:hidden">
                <select
                  aria-label="Select Week"
                  value={String(selectedWeek)}
                  onChange={(e) => setSelectedWeek(Number(e.target.value))}
                  className="h-9 rounded-sm border border-[#2C3E5E] bg-[#0D1524] px-3 text-xs font-bold text-white focus:border-[#D9232E] focus:outline-none"
                >
                  {availableWeeks.map((wk) => (
                    <option key={wk} value={String(wk)}>
                      Week {wk}
                    </option>
                  ))}
                </select>
                {isWeekLocked && (
                  <span
                    title="Saved & locked in ledger"
                    className="inline-flex h-9 items-center gap-1 rounded-sm border border-emerald-500/40 bg-emerald-500/15 px-2.5 text-[11px] font-bold text-emerald-300"
                  >
                    <Lock className="h-3 w-3" />
                    Saved
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-sm border border-[#2C3E5E] bg-[#0D1524] p-0.5">
              {(
                [
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                  { id: 'yearly', label: 'Yearly' },
                ] as Array<{ id: InvestTabMode; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTabMode(t.id)}
                  className={`rounded-sm px-2.5 py-1 text-xs font-bold transition-colors ${
                    tabMode === t.id
                      ? 'bg-[#D9232E] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tabMode === 'weekly' && weekEntries.length > 0 && (
              <button
                type="button"
                onClick={handleSaveLedger}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Ledger</span>
              </button>
            )}

            {tabMode === 'weekly' && topFiveMatches.length > 0 && (
              <button
                type="button"
                onClick={handleManualSync}
                title="Sync latest AI Team markets"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-[#D9232E] hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sync</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadActivePdf}
              disabled={
                (tabMode === 'weekly' && weekEntries.length === 0) ||
                (tabMode === 'monthly' && monthlyReports.length === 0) ||
                (tabMode === 'yearly' && yearlyReports.length === 0)
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm bg-[#D9232E] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-slate-400 hover:text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Inline Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`border-b px-5 py-2.5 text-xs font-semibold print:hidden ${
              feedback.type === 'success'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* WEEKLY LEDGER VIEW */}
        {tabMode === 'weekly' && (
          <>
            {/* Smart Auto-Split Stake Allocator */}
            {weekEntries.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B44] bg-[#0B111E] px-5 py-3 sm:px-6 print:hidden">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF4D58]" />
                    <span>Auto-Split Budget ({cur.symbol}):</span>
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    aria-label="Weekly Budget to Auto-Split"
                    placeholder="e.g. 500"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAutoSplit();
                      }
                    }}
                    className="h-9 w-28 rounded-sm border border-[#2C3E5E] bg-[#111A2B] px-2.5 font-mono-num text-xs font-extrabold text-white placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <select
                    aria-label="Auto-Split Mode"
                    value={splitMode}
                    onChange={(e) => setSplitMode(e.target.value as InvestSplitMode)}
                    className="h-9 rounded-sm border border-[#2C3E5E] bg-[#111A2B] px-2.5 text-xs font-bold text-slate-200 focus:border-[#D9232E] focus:outline-none"
                  >
                    <option value="ev-only">+EV Profitable Only</option>
                    <option value="all-odds">All Markets with Odds</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAutoSplit}
                    className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-[#D9232E] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Auto-Split</span>
                  </button>
                </div>

                <span className="text-[11px] text-slate-400">
                  আগে মার্কেটে <strong>Odds</strong> বসান, তারপর বাজেট (যেমন 500) দিয়ে Auto-Split চাপুন।
                </span>
              </div>
            )}

            {/* Weekly Summary Strip */}
            {weekEntries.length > 0 && (
              <div className="grid grid-cols-2 gap-3 border-b border-[#1E2B44] bg-[#0D1524] p-4 sm:grid-cols-4 sm:px-6 print:border-slate-200 print:bg-slate-50">
                <div className="rounded-md border border-[#1E2B44] bg-[#111A2B] px-4 py-2.5 print:border-slate-200 print:bg-white">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Week {selectedWeek} Invested
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-white sm:text-lg print:text-slate-900">
                    {formatMoneyAmount(summary.totalInvested, currencyCode)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {summary.activeBetCount} / {summary.totalRows} markets active
                  </div>
                </div>

                <div className="rounded-md border border-[#1E2B44] bg-[#111A2B] px-4 py-2.5 print:border-slate-200 print:bg-white">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Potential Return
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-sky-300 sm:text-lg print:text-sky-700">
                    {formatMoneyAmount(summary.totalPotentialReturn, currencyCode)}
                  </div>
                  <div className="text-[10px] text-slate-400">Stake × Live Odds</div>
                </div>

                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 print:border-emerald-200 print:bg-emerald-50">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300 print:text-emerald-700">
                    If All Win (+)
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-emerald-400 sm:text-lg print:text-emerald-700">
                    {formatMoneyAmount(summary.totalPotentialProfit, currencyCode, { signed: true })}
                  </div>
                  <div className="text-[10px] text-emerald-300/80 print:text-emerald-700">
                    Max risk: {formatMoneyAmount(-summary.totalPotentialLoss, currencyCode)}
                  </div>
                </div>

                <div
                  className={`rounded-md border px-4 py-2.5 ${
                    summary.settledNetPL >= 0
                      ? 'border-emerald-500/30 bg-emerald-500/10 print:border-emerald-200 print:bg-emerald-50'
                      : 'border-red-500/30 bg-red-500/10 print:border-red-200 print:bg-red-50'
                  }`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-300 print:text-slate-600">
                    Week {selectedWeek} Net P/L
                  </div>
                  <div
                    className={`mt-0.5 font-mono-num text-base font-extrabold sm:text-lg ${
                      summary.settledNetPL > 0
                        ? 'text-emerald-400 print:text-emerald-700'
                        : summary.settledNetPL < 0
                          ? 'text-[#FF5B64] print:text-red-700'
                          : 'text-white print:text-slate-900'
                    }`}
                  >
                    {formatMoneyAmount(summary.settledNetPL, currencyCode, { signed: true })}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    W {summary.wonCount} · L {summary.lostCount} · P {summary.pendingCount}
                    {summary.roiPct !== null && (
                      <span className="ml-1.5">
                        · ROI {summary.roiPct >= 0 ? '+' : ''}
                        {summary.roiPct}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Empty State */}
            {weekEntries.length === 0 ? (
              <div className="space-y-3 p-10 text-center text-sm font-medium text-slate-400">
                <p>
                  AI Team-এ কোনো ম্যাচ ও সুইটেবল মার্কেট তৈরি হলে সেগুলো স্বয়ংক্রিয়ভাবে এখানে চলে আসবে।
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {onOpenDataEntry && (
                    <button
                      type="button"
                      onClick={onOpenDataEntry}
                      className="inline-flex min-h-[36px] items-center rounded-sm bg-[#D9232E] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
                    >
                      Data Entry সম্পন্ন করুন
                    </button>
                  )}
                  {onOpenAiTeam && (
                    <button
                      type="button"
                      onClick={onOpenAiTeam}
                      className="inline-flex min-h-[36px] items-center rounded-sm border border-[#2C3E5E] bg-[#162136] px-4 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-[#D9232E] hover:text-white"
                    >
                      AI Team দেখুন
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full min-w-[980px] border-collapse text-left text-xs sm:text-sm print:min-w-0">
                    <thead>
                      <tr className="border-b border-[#1E2B44] bg-[#0D1524] text-[11px] font-bold uppercase tracking-wider text-slate-400 print:border-slate-200 print:bg-slate-100 print:text-slate-700">
                        <th className="w-11 px-3 py-2.5 text-center">#</th>
                        <th className="w-[215px] px-3 py-2.5">Match</th>
                        <th className="w-[175px] px-3 py-2.5">Suitable Market</th>
                        <th className="w-[115px] px-3 py-2.5 text-right">Bet ({cur.symbol})</th>
                        <th className="w-[105px] px-3 py-2.5 text-right">Odds / EV</th>
                        <th className="w-[110px] px-3 py-2.5 text-right">Return</th>
                        <th className="w-[110px] px-3 py-2.5 text-right">If Win (+)</th>
                        <th className="w-[105px] px-3 py-2.5 text-right">If Loss (−)</th>
                        <th className="w-[110px] px-3 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="bg-[#0F1727] print:bg-white">
                      {matchRowGroups.map((group) =>
                        group.map((row, rIdx) => {
                          const math = computeInvestRowMath(row);
                          const isFirstInMatch = rIdx === 0;
                          const isLastInMatch = rIdx === group.length - 1;

                          return (
                            <tr
                              key={row.id}
                              className={`transition-colors hover:bg-[#162238] print:hover:bg-white ${
                                isLastInMatch
                                  ? 'border-b-2 border-[#253552] print:border-slate-300'
                                  : 'border-b border-[#1A263D] print:border-slate-200'
                              }`}
                            >
                              <td className="px-3 py-2.5 text-center align-middle">
                                {isFirstInMatch && (
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-[#D9232E] font-mono-num text-[11px] font-extrabold text-white">
                                    {row.matchRank}
                                  </span>
                                )}
                              </td>

                              <td className="px-3 py-2.5 align-middle">
                                {isFirstInMatch ? (
                                  <div>
                                    <div className="font-bold text-white print:text-slate-900">
                                      {row.homeTeam} vs {row.awayTeam}
                                    </div>
                                    <div className="text-[11px] text-slate-400 print:text-slate-600">
                                      {row.kickoffNote ?? row.matchDate}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-500">↳ same match</span>
                                )}
                              </td>

                              <td className="px-3 py-2.5 align-middle">
                                <div
                                  className={`inline-flex w-full items-center justify-between gap-2 rounded-sm border px-2.5 py-1 text-xs font-bold ${marketBadgeClass(
                                    row.probability
                                  )}`}
                                >
                                  <span className="truncate">{row.marketLabel}</span>
                                  <span className="shrink-0 font-mono-num font-extrabold">
                                    {row.probability.toFixed(1)}%
                                  </span>
                                </div>
                              </td>

                              <td className="px-3 py-2.5 text-right align-middle">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  aria-label={`${row.homeTeam} vs ${row.awayTeam} ${row.marketLabel} bet amount`}
                                  placeholder="0"
                                  value={row.stake ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const parsed = raw === '' ? null : Number(raw);
                                    updateRow(row.id, {
                                      stake:
                                        parsed !== null && Number.isFinite(parsed) && parsed >= 0
                                          ? parsed
                                          : null,
                                    });
                                  }}
                                  className="h-8 w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-right font-mono-num text-xs font-bold text-white placeholder:text-slate-600 focus:border-[#D9232E] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none print:border-0 print:bg-transparent print:text-slate-900"
                                />
                              </td>

                              <td className="px-3 py-2 text-right align-middle">
                                <input
                                  type="number"
                                  min="1"
                                  step="0.01"
                                  aria-label={`${row.homeTeam} vs ${row.awayTeam} ${row.marketLabel} odds`}
                                  placeholder="1.85"
                                  value={row.odds ?? ''}
                                  onChange={(e) => {
                                    const raw = e.target.value.trim();
                                    const parsed = raw === '' ? null : Number(raw);
                                    updateRow(row.id, {
                                      odds:
                                        parsed !== null && Number.isFinite(parsed) && parsed >= 0
                                          ? parsed
                                          : null,
                                    });
                                  }}
                                  className="h-8 w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-right font-mono-num text-xs font-bold text-sky-300 placeholder:text-slate-600 focus:border-[#D9232E] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none print:border-0 print:bg-transparent print:text-slate-900"
                                />
                                {math.expectedValuePct !== null && (
                                  <div
                                    className={`mt-0.5 font-mono-num text-[10px] font-bold ${
                                      math.isPositiveEV
                                        ? 'text-emerald-400 print:text-emerald-700'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {math.isPositiveEV ? '+EV ' : 'EV '}
                                    {math.expectedValuePct >= 0 ? '+' : ''}
                                    {math.expectedValuePct}%
                                  </div>
                                )}
                              </td>

                              <td className="px-3 py-2.5 text-right align-middle font-mono-num text-xs font-bold text-slate-200 print:text-slate-900">
                                {formatMoneyAmount(math.potentialReturn, currencyCode)}
                              </td>

                              <td className="px-3 py-2.5 text-right align-middle font-mono-num text-xs font-extrabold text-emerald-400 print:text-emerald-700">
                                {formatMoneyAmount(math.potentialProfit, currencyCode, {
                                  signed: true,
                                })}
                              </td>

                              <td className="px-3 py-2.5 text-right align-middle font-mono-num text-xs font-extrabold text-[#FF5B64] print:text-red-700">
                                {formatMoneyAmount(math.potentialLoss, currencyCode)}
                              </td>

                              <td className="px-3 py-2.5 text-center align-middle">
                                <select
                                  aria-label={`${row.homeTeam} vs ${row.awayTeam} ${row.marketLabel} status`}
                                  value={row.status}
                                  onChange={(e) =>
                                    updateRow(row.id, {
                                      status: e.target.value as InvestStatus,
                                    })
                                  }
                                  className={`h-8 w-full rounded-sm border px-2 text-xs font-bold focus:outline-none ${statusSelectClass(
                                    row.status
                                  )} print:border-0 print:bg-transparent print:text-slate-900`}
                                >
                                  <option value="pending" className="bg-[#0D1524] text-amber-200">
                                    Pending
                                  </option>
                                  <option value="won" className="bg-[#0D1524] text-emerald-300">
                                    Won
                                  </option>
                                  <option value="lost" className="bg-[#0D1524] text-red-300">
                                    Lost
                                  </option>
                                  <option value="void" className="bg-[#0D1524] text-slate-300">
                                    Void
                                  </option>
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[#D9232E]/60 bg-[#0D1524] font-mono-num text-xs font-extrabold text-white print:bg-slate-100 print:text-slate-900">
                        <td
                          colSpan={3}
                          className="px-3 py-3 text-left font-display uppercase tracking-wide"
                        >
                          Week {selectedWeek} Totals
                        </td>
                        <td className="px-3 py-3 text-right">
                          {formatMoneyAmount(summary.totalInvested, currencyCode)}
                        </td>
                        <td className="px-3 py-3 text-right text-slate-400">—</td>
                        <td className="px-3 py-3 text-right text-sky-300 print:text-sky-700">
                          {formatMoneyAmount(summary.totalPotentialReturn, currencyCode)}
                        </td>
                        <td className="px-3 py-3 text-right text-emerald-400 print:text-emerald-700">
                          {formatMoneyAmount(summary.totalPotentialProfit, currencyCode, {
                            signed: true,
                          })}
                        </td>
                        <td className="px-3 py-3 text-right text-[#FF5B64] print:text-red-700">
                          {formatMoneyAmount(
                            summary.totalPotentialLoss > 0 ? -summary.totalPotentialLoss : 0,
                            currencyCode
                          )}
                        </td>
                        <td
                          className={`px-3 py-3 text-center ${
                            summary.settledNetPL > 0
                              ? 'text-emerald-400 print:text-emerald-700'
                              : summary.settledNetPL < 0
                                ? 'text-[#FF5B64] print:text-red-700'
                                : 'text-slate-300'
                          }`}
                        >
                          {formatMoneyAmount(summary.settledNetPL, currencyCode, { signed: true })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Bottom Utility Bar with Inline Clear Confirm */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2B44] bg-[#0B111E] px-5 py-2.5 text-[11px] text-slate-400 print:hidden">
                  <span>
                    সব পরিবর্তন স্বয়ংক্রিয়ভাবে সেভ হয়; <strong>Save Ledger</strong> চাপলে এই সপ্তাহ স্থায়ীভাবে লক থাকবে।
                  </span>

                  {confirmClearOpen ? (
                    <div className="inline-flex items-center gap-2">
                      <span className="font-semibold text-amber-300">
                        Week {selectedWeek} রিসেট করবেন?
                      </span>
                      <button
                        type="button"
                        onClick={handleResetWeekInputs}
                        className="rounded-sm bg-[#D9232E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#EF2B36]"
                      >
                        হ্যাঁ, মুছুন
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearOpen(false)}
                        className="rounded-sm border border-[#253552] bg-[#111A2B] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
                      >
                        না
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearOpen(true)}
                      className="inline-flex items-center gap-1 rounded-sm border border-[#253552] bg-[#111A2B] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:border-[#D9232E] hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Clear Week {selectedWeek}</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {/* MONTHLY REPORT VIEW */}
        {tabMode === 'monthly' && renderPeriodReportTable(monthlyReports, 'monthly')}

        {/* YEARLY REPORT VIEW */}
        {tabMode === 'yearly' && renderPeriodReportTable(yearlyReports, 'yearly')}
      </section>
    </div>
  );
};
