import type { EplTeam } from '../constants/teams';
import type { FixtureScanSummary } from './aiTeam';

export const INVEST_ENTRIES_STORAGE_KEY = 'epl_invest_entries_v1';
export const INVEST_CURRENCY_STORAGE_KEY = 'epl_invest_currency_v1';
export const INVEST_BANKROLL_STORAGE_KEY = 'epl_invest_bankroll_v1';
export const INVEST_META_STORAGE_KEY = 'epl_invest_meta_v1';

export type InvestStatus = 'pending' | 'won' | 'lost' | 'void';
export type InvestCurrencyCode = 'BDT' | 'USD' | 'EUR' | 'GBP';
export type InvestSplitMode = 'ev-only' | 'all-odds';

export const INVEST_CURRENCIES: Record<
  InvestCurrencyCode,
  { code: InvestCurrencyCode; symbol: string; label: string }
> = {
  BDT: { code: 'BDT', symbol: '৳', label: '৳ BDT' },
  USD: { code: 'USD', symbol: '$', label: '$ USD' },
  EUR: { code: 'EUR', symbol: '€', label: '€ EUR' },
  GBP: { code: 'GBP', symbol: '£', label: '£ GBP' },
};

export interface InvestEntry {
  id: string;
  week: number;
  fixtureId: string;
  matchRank: number;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  kickoffNote?: string;
  marketLabel: string;
  category: string;
  probability: number;
  stake: number | null;
  odds: number | null;
  status: InvestStatus;
  locked?: boolean;
  updatedAt: string;
}

export interface InvestLedgerMeta {
  lastSavedAt: string | null;
  weeklyBudgets: Record<string, number>;
}

export interface InvestRowCalculation {
  stake: number;
  odds: number | null;
  hasStake: boolean;
  hasValidOdds: boolean;
  expectedValuePct: number | null;
  isPositiveEV: boolean;
  potentialReturn: number | null;
  potentialProfit: number | null;
  potentialLoss: number | null;
  settledNet: number | null;
}

export interface WeeklyInvestSummary {
  week: number;
  totalRows: number;
  activeBetCount: number;
  pendingCount: number;
  wonCount: number;
  lostCount: number;
  voidCount: number;
  totalInvested: number;
  pendingStake: number;
  totalPotentialReturn: number;
  totalPotentialProfit: number;
  totalPotentialLoss: number;
  settledStake: number;
  settledNetPL: number;
  roiPct: number | null;
}

export interface BankrollSummary {
  startingBalance: number;
  currentBalance: number;
  pendingLocked: number;
  availableBalance: number;
  allTimeInvested: number;
  allTimeSettledStake: number;
  allTimeSettledPL: number;
  allTimeWon: number;
  allTimeLost: number;
  allTimePending: number;
  allTimeVoid: number;
  winRatePct: number | null;
  roiPct: number | null;
}

export interface PeriodInvestReportRow {
  periodKey: string;
  label: string;
  weeks: number[];
  activeBetCount: number;
  wonCount: number;
  lostCount: number;
  pendingCount: number;
  voidCount: number;
  totalInvested: number;
  settledStake: number;
  settledNetPL: number;
  roiPct: number | null;
  winRatePct: number | null;
}

export interface AutoSplitAllocationResult {
  updatedEntries: InvestEntry[];
  allocatedCount: number;
  totalAllocated: number;
  skippedNegativeEvCount: number;
  missingOddsCount: number;
  message: string;
  ok: boolean;
}

export function loadInvestCurrency(): InvestCurrencyCode {
  if (typeof window === 'undefined') return 'BDT';
  try {
    const raw = window.localStorage.getItem(INVEST_CURRENCY_STORAGE_KEY);
    if (raw === 'BDT' || raw === 'USD' || raw === 'EUR' || raw === 'GBP') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'BDT';
}

export function saveInvestCurrency(code: InvestCurrencyCode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INVEST_CURRENCY_STORAGE_KEY, code);
  } catch {
    // ignore storage errors
  }
}

export function loadInvestStartingBalance(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(INVEST_BANKROLL_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveInvestStartingBalance(amount: number): void {
  if (typeof window === 'undefined') return;
  try {
    const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
    window.localStorage.setItem(INVEST_BANKROLL_STORAGE_KEY, String(safe));
  } catch {
    // ignore storage errors
  }
}

export function loadInvestMeta(): InvestLedgerMeta {
  if (typeof window === 'undefined') {
    return { lastSavedAt: null, weeklyBudgets: {} };
  }
  try {
    const raw = window.localStorage.getItem(INVEST_META_STORAGE_KEY);
    if (!raw) return { lastSavedAt: null, weeklyBudgets: {} };
    const parsed = JSON.parse(raw) as Partial<InvestLedgerMeta>;
    return {
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
      weeklyBudgets:
        parsed.weeklyBudgets && typeof parsed.weeklyBudgets === 'object'
          ? parsed.weeklyBudgets
          : {},
    };
  } catch {
    return { lastSavedAt: null, weeklyBudgets: {} };
  }
}

export function saveInvestMeta(meta: InvestLedgerMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INVEST_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function loadInvestEntries(): InvestEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(INVEST_ENTRIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InvestEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveInvestEntries(entries: InvestEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INVEST_ENTRIES_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}

function makeEntryKey(week: number, homeTeam: string, awayTeam: string, marketLabel: string): string {
  return `${week}|${homeTeam}|${awayTeam}|${marketLabel}`;
}

/**
 * Syncs AI Team Top 5 suitable markets for `targetWeek` into persisted Invest ledger.
 * - Preserves all user-entered stake, odds, status, and locked state on existing rows.
 * - Never touches historical weeks.
 * - Only removes an old unbet row from targetWeek if it is unlocked and has zero user data.
 */
export function syncInvestEntriesFromAiTeam(
  targetWeek: number,
  topFiveSummaries: FixtureScanSummary[],
  formatShortLabel: (homeTeam: EplTeam, awayTeam: EplTeam, marketLabel: string) => string
): InvestEntry[] {
  const existing = loadInvestEntries();
  if (topFiveSummaries.length === 0) {
    return existing;
  }

  const byKey = new Map<string, InvestEntry>();
  for (const item of existing) {
    if (!item || !item.id) continue;
    byKey.set(makeEntryKey(item.week, item.homeTeam, item.awayTeam, item.marketLabel), item);
  }

  const nowIso = new Date().toISOString();
  const activeWeekKeys = new Set<string>();
  let changed = false;

  topFiveSummaries.forEach((fs, idx) => {
    const matchRank = idx + 1;
    const markets = fs.suitableMarkets.slice(0, 3);
    for (const m of markets) {
      const marketLabel = formatShortLabel(
        fs.fixture.homeTeam,
        fs.fixture.awayTeam,
        m.marketLabel
      );
      const key = makeEntryKey(targetWeek, fs.fixture.homeTeam, fs.fixture.awayTeam, marketLabel);
      activeWeekKeys.add(key);

      const prev = byKey.get(key);
      if (prev) {
        // Never overwrite locked or user-entered fields
        if (prev.locked) continue;
        const nextProb = Number(m.probability.toFixed(1));
        if (
          prev.matchRank !== matchRank ||
          prev.probability !== nextProb ||
          prev.kickoffNote !== fs.fixture.kickoffNote
        ) {
          byKey.set(key, {
            ...prev,
            matchRank,
            probability: nextProb,
            kickoffNote: fs.fixture.kickoffNote,
            matchDate: fs.fixture.matchDate,
          });
          changed = true;
        }
      } else {
        byKey.set(key, {
          id: `inv_w${targetWeek}_${fs.fixture.id}_${marketLabel.replace(/[^a-zA-Z0-9]+/g, '_').toLowerCase()}`,
          week: targetWeek,
          fixtureId: fs.fixture.id,
          matchRank,
          homeTeam: fs.fixture.homeTeam,
          awayTeam: fs.fixture.awayTeam,
          matchDate: fs.fixture.matchDate,
          kickoffNote: fs.fixture.kickoffNote,
          marketLabel,
          category: m.category,
          probability: Number(m.probability.toFixed(1)),
          stake: null,
          odds: null,
          status: 'pending',
          locked: false,
          updatedAt: nowIso,
        });
        changed = true;
      }
    }
  });

  // Remove stale rows in targetWeek ONLY if unlocked and completely untouched
  for (const [key, item] of [...byKey.entries()]) {
    if (
      item.week === targetWeek &&
      !activeWeekKeys.has(key) &&
      !item.locked &&
      item.stake === null &&
      item.odds === null &&
      item.status === 'pending'
    ) {
      byKey.delete(key);
      changed = true;
    }
  }

  const nextEntries = [...byKey.values()].sort(
    (a, b) =>
      b.week - a.week ||
      a.matchRank - b.matchRank ||
      b.probability - a.probability ||
      a.marketLabel.localeCompare(b.marketLabel)
  );

  if (changed) {
    saveInvestEntries(nextEntries);
  }

  return nextEntries;
}

export function computeInvestRowMath(entry: InvestEntry): InvestRowCalculation {
  const hasStake =
    typeof entry.stake === 'number' && Number.isFinite(entry.stake) && entry.stake > 0;
  const hasValidOdds =
    typeof entry.odds === 'number' && Number.isFinite(entry.odds) && entry.odds > 1;
  const stake = hasStake ? entry.stake! : 0;
  const odds = hasValidOdds ? entry.odds! : null;

  const expectedValuePct = hasValidOdds
    ? Number((((entry.probability / 100) * odds! - 1) * 100).toFixed(1))
    : null;
  const isPositiveEV = expectedValuePct !== null && expectedValuePct > 0;

  const potentialReturn = hasStake && hasValidOdds ? stake * odds! : null;
  const potentialProfit = potentialReturn !== null ? potentialReturn - stake : null;
  const potentialLoss = hasStake ? -stake : null;

  let settledNet: number | null = null;
  if (hasStake) {
    if (entry.status === 'won' && potentialProfit !== null) {
      settledNet = potentialProfit;
    } else if (entry.status === 'lost') {
      settledNet = -stake;
    } else if (entry.status === 'void') {
      settledNet = 0;
    }
  }

  return {
    stake,
    odds,
    hasStake,
    hasValidOdds,
    expectedValuePct,
    isPositiveEV,
    potentialReturn,
    potentialProfit,
    potentialLoss,
    settledNet,
  };
}

/**
 * Automatically distributes `budget` across pending markets in `week` that have Odds entered.
 * - In `ev-only` mode (default), allocates ONLY to markets with positive Expected Value (+EV),
 *   weighted by edge & Kelly strength so higher-value profitable bets get a larger share.
 * - Rounds to clean whole numbers and guarantees the sum equals the exact `budget`.
 */
export function allocateBudgetAcrossMarkets(
  entries: InvestEntry[],
  week: number,
  budget: number,
  mode: InvestSplitMode = 'ev-only'
): AutoSplitAllocationResult {
  const safeBudget = Math.floor(budget);
  if (!Number.isFinite(safeBudget) || safeBudget <= 0) {
    return {
      updatedEntries: entries,
      allocatedCount: 0,
      totalAllocated: 0,
      skippedNegativeEvCount: 0,
      missingOddsCount: 0,
      ok: false,
      message: 'অনুগ্রহ করে ০-এর বেশি একটি বাজেট (যেমন ৫০০) লিখুন।',
    };
  }

  const weekPendingRows = entries.filter((e) => e.week === week && e.status === 'pending');
  const rowsWithOdds = weekPendingRows.filter(
    (e) => typeof e.odds === 'number' && Number.isFinite(e.odds) && e.odds > 1
  );
  const missingOddsCount = weekPendingRows.length - rowsWithOdds.length;

  if (rowsWithOdds.length === 0) {
    return {
      updatedEntries: entries,
      allocatedCount: 0,
      totalAllocated: 0,
      skippedNegativeEvCount: 0,
      missingOddsCount,
      ok: false,
      message: 'প্রথমে যে মার্কেটগুলোতে বিট করতে চান সেগুলোর চলমান Odds বসান।',
    };
  }

  const scored = rowsWithOdds.map((row) => {
    const p = Math.min(0.99, Math.max(0.01, row.probability / 100));
    const odds = row.odds!;
    const ev = p * odds - 1;
    // Fractional Kelly strength weighted gently by EV so allocation tracks profitability
    const kelly = Math.max(0, ev / (odds - 1));
    return { row, ev, kelly, weight: mode === 'ev-only' ? kelly : p };
  });

  const skippedNegativeEvCount =
    mode === 'ev-only' ? scored.filter((s) => s.ev <= 0).length : 0;
  const eligible = mode === 'ev-only' ? scored.filter((s) => s.ev > 0) : scored;

  if (eligible.length === 0) {
    return {
      updatedEntries: entries,
      allocatedCount: 0,
      totalAllocated: 0,
      skippedNegativeEvCount,
      missingOddsCount,
      ok: false,
      message:
        'বর্তমান অডস অনুযায়ী কোনো মার্কেটে পজিটিভ লাভের সম্ভাবনা (+EV) নেই। চাইলে "All Odds" মোডে ভাগ করতে পারেন বা অন্য অডস দেখুন।',
    };
  }

  const totalWeight = eligible.reduce((sum, s) => sum + s.weight, 0);
  const allocations = new Map<string, number>();

  // Calculate rounded integer shares first
  const sortedByScore = [...eligible].sort((a, b) => b.weight - a.weight);
  let distributed = 0;

  for (const item of sortedByScore) {
    const rawShare = totalWeight > 0 ? (safeBudget * item.weight) / totalWeight : safeBudget / sortedByScore.length;
    const share = Math.floor(rawShare);
    allocations.set(item.row.id, share);
    distributed += share;
  }

  // Distribute leftover units (1 each) to the highest fractional remainders so total === safeBudget
  let remainder = safeBudget - distributed;
  const byRemainder = [...eligible].sort((a, b) => {
    const fracA =
      (totalWeight > 0 ? (safeBudget * a.weight) / totalWeight : safeBudget / eligible.length) % 1;
    const fracB =
      (totalWeight > 0 ? (safeBudget * b.weight) / totalWeight : safeBudget / eligible.length) % 1;
    return fracB - fracA || b.ev - a.ev;
  });
  let rIdx = 0;
  while (remainder > 0 && byRemainder.length > 0) {
    const target = byRemainder[rIdx % byRemainder.length].row.id;
    allocations.set(target, (allocations.get(target) ?? 0) + 1);
    remainder -= 1;
    rIdx += 1;
  }

  const nowIso = new Date().toISOString();
  const eligibleIds = new Set(eligible.map((s) => s.row.id));

  const updatedEntries = entries.map((entry) => {
    if (entry.week !== week || entry.status !== 'pending') return entry;
    if (eligibleIds.has(entry.id)) {
      const nextStake = allocations.get(entry.id) ?? 0;
      return {
        ...entry,
        stake: nextStake > 0 ? nextStake : null,
        updatedAt: nowIso,
      };
    }
    // Clear stake on skipped negative-EV / no-odds pending rows in this week so total matches budget exactly
    if (entry.stake !== null) {
      return {
        ...entry,
        stake: null,
        updatedAt: nowIso,
      };
    }
    return entry;
  });

  const allocatedCount = [...allocations.values()].filter((v) => v > 0).length;
  const extraSkipText =
    skippedNegativeEvCount > 0 ? ` (${skippedNegativeEvCount}টি −EV মার্কেট বাদ দেওয়া হয়েছে)` : '';

  return {
    updatedEntries,
    allocatedCount,
    totalAllocated: safeBudget,
    skippedNegativeEvCount,
    missingOddsCount,
    ok: true,
    message: `${allocatedCount}টি লাভজনক মার্কেটে মোট ${safeBudget} স্বয়ংক্রিয়ভাবে ভাগ করে বসানো হয়েছে${extraSkipText}।`,
  };
}

export function computeWeeklyInvestSummary(
  week: number,
  entries: InvestEntry[]
): WeeklyInvestSummary {
  const weekRows = entries.filter((e) => e.week === week);
  let activeBetCount = 0;
  let pendingCount = 0;
  let wonCount = 0;
  let lostCount = 0;
  let voidCount = 0;
  let totalInvested = 0;
  let pendingStake = 0;
  let totalPotentialReturn = 0;
  let totalPotentialProfit = 0;
  let totalPotentialLoss = 0;
  let settledStake = 0;
  let settledNetPL = 0;

  for (const row of weekRows) {
    const math = computeInvestRowMath(row);
    if (!math.hasStake) continue;

    activeBetCount += 1;
    totalInvested += math.stake;
    totalPotentialLoss += math.stake;

    if (row.status === 'pending') {
      pendingCount += 1;
      pendingStake += math.stake;
    } else if (row.status === 'won') {
      wonCount += 1;
    } else if (row.status === 'lost') {
      lostCount += 1;
    } else if (row.status === 'void') {
      voidCount += 1;
    }

    if (math.potentialReturn !== null && row.status !== 'void') {
      totalPotentialReturn += math.potentialReturn;
    }
    if (math.potentialProfit !== null && row.status !== 'void') {
      totalPotentialProfit += math.potentialProfit;
    }

    if (math.settledNet !== null) {
      settledStake += math.stake;
      settledNetPL += math.settledNet;
    }
  }

  const roiPct =
    settledStake > 0 ? Number(((settledNetPL / settledStake) * 100).toFixed(1)) : null;

  return {
    week,
    totalRows: weekRows.length,
    activeBetCount,
    pendingCount,
    wonCount,
    lostCount,
    voidCount,
    totalInvested,
    pendingStake,
    totalPotentialReturn,
    totalPotentialProfit,
    totalPotentialLoss,
    settledStake,
    settledNetPL,
    roiPct,
  };
}

export function computeBankrollSummary(
  startingBalance: number,
  entries: InvestEntry[]
): BankrollSummary {
  let pendingLocked = 0;
  let allTimeInvested = 0;
  let allTimeSettledStake = 0;
  let allTimeSettledPL = 0;
  let allTimeWon = 0;
  let allTimeLost = 0;
  let allTimePending = 0;
  let allTimeVoid = 0;

  for (const row of entries) {
    const math = computeInvestRowMath(row);
    if (!math.hasStake) continue;

    allTimeInvested += math.stake;

    if (row.status === 'pending') {
      allTimePending += 1;
      pendingLocked += math.stake;
    } else if (row.status === 'won') {
      allTimeWon += 1;
    } else if (row.status === 'lost') {
      allTimeLost += 1;
    } else if (row.status === 'void') {
      allTimeVoid += 1;
    }

    if (math.settledNet !== null) {
      allTimeSettledStake += math.stake;
      allTimeSettledPL += math.settledNet;
    }
  }

  const currentBalance = startingBalance + allTimeSettledPL;
  const availableBalance = currentBalance - pendingLocked;
  const decided = allTimeWon + allTimeLost;
  const winRatePct = decided > 0 ? Number(((allTimeWon / decided) * 100).toFixed(1)) : null;
  const roiPct =
    allTimeSettledStake > 0
      ? Number(((allTimeSettledPL / allTimeSettledStake) * 100).toFixed(1))
      : null;

  return {
    startingBalance,
    currentBalance,
    pendingLocked,
    availableBalance,
    allTimeInvested,
    allTimeSettledStake,
    allTimeSettledPL,
    allTimeWon,
    allTimeLost,
    allTimePending,
    allTimeVoid,
    winRatePct,
    roiPct,
  };
}

function getEntryMonthKey(entry: InvestEntry): string {
  const source = entry.matchDate && /^\d{4}-\d{2}/.test(entry.matchDate)
    ? entry.matchDate
    : entry.updatedAt;
  if (source && /^\d{4}-\d{2}/.test(source)) {
    return source.slice(0, 7);
  }
  return new Date().toISOString().slice(0, 7);
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function buildPeriodReports(
  entries: InvestEntry[],
  mode: 'monthly' | 'yearly'
): PeriodInvestReportRow[] {
  const groups = new Map<
    string,
    {
      weeks: Set<number>;
      activeBetCount: number;
      wonCount: number;
      lostCount: number;
      pendingCount: number;
      voidCount: number;
      totalInvested: number;
      settledStake: number;
      settledNetPL: number;
    }
  >();

  for (const row of entries) {
    const math = computeInvestRowMath(row);
    if (!math.hasStake) continue;

    const monthKey = getEntryMonthKey(row);
    const key = mode === 'monthly' ? monthKey : monthKey.slice(0, 4);

    let bucket = groups.get(key);
    if (!bucket) {
      bucket = {
        weeks: new Set<number>(),
        activeBetCount: 0,
        wonCount: 0,
        lostCount: 0,
        pendingCount: 0,
        voidCount: 0,
        totalInvested: 0,
        settledStake: 0,
        settledNetPL: 0,
      };
      groups.set(key, bucket);
    }

    bucket.weeks.add(row.week);
    bucket.activeBetCount += 1;
    bucket.totalInvested += math.stake;

    if (row.status === 'pending') bucket.pendingCount += 1;
    else if (row.status === 'won') bucket.wonCount += 1;
    else if (row.status === 'lost') bucket.lostCount += 1;
    else if (row.status === 'void') bucket.voidCount += 1;

    if (math.settledNet !== null) {
      bucket.settledStake += math.stake;
      bucket.settledNetPL += math.settledNet;
    }
  }

  return [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([periodKey, b]) => {
      const decided = b.wonCount + b.lostCount;
      return {
        periodKey,
        label: mode === 'monthly' ? formatMonthLabel(periodKey) : `Year ${periodKey}`,
        weeks: [...b.weeks].sort((a, z) => a - z),
        activeBetCount: b.activeBetCount,
        wonCount: b.wonCount,
        lostCount: b.lostCount,
        pendingCount: b.pendingCount,
        voidCount: b.voidCount,
        totalInvested: b.totalInvested,
        settledStake: b.settledStake,
        settledNetPL: b.settledNetPL,
        roiPct:
          b.settledStake > 0 ? Number(((b.settledNetPL / b.settledStake) * 100).toFixed(1)) : null,
        winRatePct: decided > 0 ? Number(((b.wonCount / decided) * 100).toFixed(1)) : null,
      };
    });
}

export function computeMonthlyInvestReports(entries: InvestEntry[]): PeriodInvestReportRow[] {
  return buildPeriodReports(entries, 'monthly');
}

export function computeYearlyInvestReports(entries: InvestEntry[]): PeriodInvestReportRow[] {
  return buildPeriodReports(entries, 'yearly');
}

export function formatMoneyAmount(
  amount: number | null,
  currencyCode: InvestCurrencyCode,
  options?: { signed?: boolean; useCode?: boolean }
): string {
  if (amount === null || !Number.isFinite(amount)) return '—';
  const cur = INVEST_CURRENCIES[currencyCode];
  const prefix = options?.useCode ? `${cur.code} ` : cur.symbol;
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  if (amount < 0) return `-${prefix}${formatted}`;
  if (options?.signed && amount > 0) return `+${prefix}${formatted}`;
  return `${prefix}${formatted}`;
}
