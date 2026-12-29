import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookmarkCheck } from 'lucide-react';
import { EPL_TEAMS, SEASONS, type EplTeam } from '../constants/teams';
import { buildTeamProfile } from '../engine/aggregator';
import { runFootballAnalysisEngine } from '../engine/analyzer';
import { evaluateBettingMarkets } from '../engine/markets';
import { calculatePoissonPrediction } from '../engine/poisson';
import type {
  AggregatedTeamProfile,
  ConfidenceLevel,
  MatchRecord,
  NavSection,
  SavedAnalysis,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';

interface MatchAnalysisViewProps {
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  selectedHomeTeam: EplTeam | '';
  selectedAwayTeam: EplTeam | '';
  selectedMatchDate: string;
  editingAnalysis: SavedAnalysis | null;
  onChangeSelection: (home: EplTeam | '', away: EplTeam | '', date: string) => void;
  onSaveAnalysis: (analysis: SavedAnalysis) => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

type AnalysisTab = 'prediction' | 'comparison' | 'engine' | 'markets';

function isNum(val: number | null | undefined): val is number {
  return typeof val === 'number' && !Number.isNaN(val) && Number.isFinite(val);
}

function fmt(val: number | null | undefined, suffix = ''): string {
  if (!isNum(val)) return 'N/A';
  return `${Number.isInteger(val) ? val : val.toFixed(2)}${suffix}`;
}

function confidenceColor(level: ConfidenceLevel): string {
  if (level === 'High') return 'text-emerald-400';
  if (level === 'Moderate') return 'text-amber-300';
  return 'text-[#FF5B64]';
}

interface NormalizedH2HMatch {
  id: string;
  label: string;
  homeTeam: EplTeam | string;
  awayTeam: EplTeam | string;
  hg: number;
  ag: number;
  sortKey: number;
}

function parseH2HScore(scoreStr: string): { hg: number; ag: number } | null {
  const m = scoreStr.trim().match(/^(\d+)\s*[-–:]\s*(\d+)$/);
  if (!m) return null;
  const hg = Number(m[1]);
  const ag = Number(m[2]);
  if (!Number.isFinite(hg) || !Number.isFinite(ag)) return null;
  return { hg, ag };
}

function rateAccentBarColor(pct: number, highCutoff = 65, midCutoff = 45): string {
  if (pct >= highCutoff) return 'bg-emerald-500';
  if (pct >= midCutoff) return 'bg-amber-400';
  return 'bg-[#D9232E]';
}

interface ComparisonRowProps {
  label: string;
  homeVal: number | null;
  awayVal: number | null;
  homeText?: string;
  awayText?: string;
  higherIsBetter?: boolean;
  noBar?: boolean;
  suffix?: string;
}

const ComparisonRow: React.FC<ComparisonRowProps> = ({
  label,
  homeVal,
  awayVal,
  homeText,
  awayText,
  higherIsBetter = true,
  noBar = false,
  suffix = '',
}) => {
  const bothNumeric = isNum(homeVal) && isNum(awayVal);
  let advantage: 'home' | 'away' | 'tie' | 'none' = 'none';

  if (bothNumeric && homeVal !== awayVal) {
    if (higherIsBetter) {
      advantage = homeVal > awayVal ? 'home' : 'away';
    } else {
      advantage = homeVal < awayVal ? 'home' : 'away';
    }
  } else if (bothNumeric && homeVal === awayVal) {
    advantage = 'tie';
  }

  const maxVal = bothNumeric ? Math.max(Math.abs(homeVal), Math.abs(awayVal), 0.01) : 1;
  const homePct = bothNumeric ? Math.min(100, Math.round((Math.abs(homeVal) / maxVal) * 100)) : 0;
  const awayPct = bothNumeric ? Math.min(100, Math.round((Math.abs(awayVal) / maxVal) * 100)) : 0;

  return (
    <div className="border-b border-[#1C2942] py-3 last:border-b-0">
      <div className="grid grid-cols-3 items-center gap-2 text-sm">
        <div
          className={`font-mono-num font-bold ${
            advantage === 'home' ? 'text-emerald-400' : 'text-white'
          }`}
        >
          {homeText ?? fmt(homeVal, suffix)}
        </div>
        <div className="text-center text-xs font-semibold text-slate-400">{label}</div>
        <div
          className={`text-right font-mono-num font-bold ${
            advantage === 'away' ? 'text-emerald-400' : 'text-white'
          }`}
        >
          {awayText ?? fmt(awayVal, suffix)}
        </div>
      </div>

      {!noBar && bothNumeric && (
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <div className="flex h-2 justify-end overflow-hidden rounded-sm bg-[#1B2842]">
            <div
              className={`h-full rounded-sm ${advantage === 'home' ? 'bg-emerald-500' : 'bg-slate-600'}`}
              style={{ width: `${homePct}%` }}
            />
          </div>
          <div className="flex h-2 justify-start overflow-hidden rounded-sm bg-[#1B2842]">
            <div
              className={`h-full rounded-sm ${advantage === 'away' ? 'bg-emerald-500' : 'bg-slate-600'}`}
              style={{ width: `${awayPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const MatchAnalysisView: React.FC<MatchAnalysisViewProps> = ({
  records,
  standings,
  weeklyMatches,
  selectedHomeTeam,
  selectedAwayTeam,
  selectedMatchDate,
  editingAnalysis,
  onChangeSelection,
  onSaveAnalysis,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<AnalysisTab>('prediction');
  const [marketGroupFilter, setMarketGroupFilter] = useState<string>('All');
  const [userNotes, setUserNotes] = useState<string>(editingAnalysis?.userNotes ?? '');
  const [actualResultNote, setActualResultNote] = useState<string>(editingAnalysis?.actualResultNote ?? '');
  const [saveFeedback, setSaveFeedback] = useState<string>('');

  useEffect(() => {
    setUserNotes(editingAnalysis?.userNotes ?? '');
    setActualResultNote(editingAnalysis?.actualResultNote ?? '');
  }, [editingAnalysis]);

  const validMatchup =
    Boolean(selectedHomeTeam) &&
    Boolean(selectedAwayTeam) &&
    selectedHomeTeam !== selectedAwayTeam;

  const analysisBundle = useMemo(() => {
    if (!validMatchup || !selectedHomeTeam || !selectedAwayTeam) return null;

    const homeProfile: AggregatedTeamProfile = buildTeamProfile(
      selectedHomeTeam,
      'Home',
      selectedMatchDate,
      selectedAwayTeam,
      records,
      standings,
      weeklyMatches
    );
    const awayProfile: AggregatedTeamProfile = buildTeamProfile(
      selectedAwayTeam,
      'Away',
      selectedMatchDate,
      selectedHomeTeam,
      records,
      standings,
      weeklyMatches
    );

    const prediction = calculatePoissonPrediction(homeProfile, awayProfile);
    const findings = runFootballAnalysisEngine(homeProfile, awayProfile, prediction);
    const markets = evaluateBettingMarkets(homeProfile, awayProfile, prediction);

    return { homeProfile, awayProfile, prediction, findings, markets };
  }, [validMatchup, selectedHomeTeam, selectedAwayTeam, selectedMatchDate, records, standings, weeklyMatches]);

  const handleSaveToHistory = async () => {
    if (!analysisBundle || !selectedHomeTeam || !selectedAwayTeam) return;
    const now = new Date().toISOString();
    const record: SavedAnalysis = {
      id:
        editingAnalysis &&
        editingAnalysis.homeTeam === selectedHomeTeam &&
        editingAnalysis.awayTeam === selectedAwayTeam
          ? editingAnalysis.id
          : crypto.randomUUID
            ? crypto.randomUUID()
            : `an_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      season: SEASONS[0],
      matchDate: selectedMatchDate,
      homeTeam: selectedHomeTeam,
      awayTeam: selectedAwayTeam,
      homeProfileSnapshot: analysisBundle.homeProfile,
      awayProfileSnapshot: analysisBundle.awayProfile,
      prediction: analysisBundle.prediction,
      findings: analysisBundle.findings,
      markets: analysisBundle.markets,
      actualResultNote,
      userNotes,
      createdAt: editingAnalysis ? editingAnalysis.createdAt : now,
      updatedAt: now,
    };
    await onSaveAnalysis(record);
    setSaveFeedback('Analysis saved to Match History.');
    setTimeout(() => setSaveFeedback(''), 3000);
  };

  const marketGroups = useMemo(() => {
    const groups = [
      'All',
      'Match Result',
      'Double Chance',
      'Goals',
      'Both Teams to Score',
      'Other Markets',
    ];
    if (analysisBundle?.prediction.htAvailable) groups.push('Half-Time');
    if (analysisBundle?.prediction.cornersAvailable) groups.push('Corners');
    if (analysisBundle?.prediction.cardsAvailable) groups.push('Cards');
    return groups;
  }, [analysisBundle]);

  const filteredMarkets = useMemo(() => {
    if (!analysisBundle) return [];
    const activeMarkets = analysisBundle.markets.filter((m) => {
      if (m.group === 'Half-Time' && !analysisBundle.prediction.htAvailable) return false;
      if (m.group === 'Corners' && !analysisBundle.prediction.cornersAvailable) return false;
      if (m.group === 'Cards' && !analysisBundle.prediction.cardsAvailable) return false;
      return true;
    });
    if (marketGroupFilter === 'All') return activeMarkets;
    return activeMarkets.filter((m) => m.group === marketGroupFilter);
  }, [analysisBundle, marketGroupFilter]);

  const h2hEntries = useMemo(() => {
    if (!analysisBundle) return [];
    const combined = [
      ...analysisBundle.homeProfile.headToHead,
      ...analysisBundle.awayProfile.headToHead,
    ];
    const seen = new Set<string>();
    return combined.filter((entry) => {
      const k = `${entry.matchDate}-${entry.homeTeam}-${entry.awayTeam}-${entry.score}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [analysisBundle]);

  const h2hStats = useMemo(() => {
    if (!selectedHomeTeam || !selectedAwayTeam || selectedHomeTeam === selectedAwayTeam) {
      return null;
    }

    const matches: NormalizedH2HMatch[] = [];
    const seen = new Set<string>();

    const pushMatch = (m: NormalizedH2HMatch) => {
      const key = `${m.label.toLowerCase()}|${m.homeTeam}|${m.awayTeam}|${m.hg}-${m.ag}`;
      if (seen.has(key)) return;
      seen.add(key);
      matches.push(m);
    };

    for (const wm of weeklyMatches) {
      const involvesPair =
        (wm.team === selectedHomeTeam && wm.opponent === selectedAwayTeam) ||
        (wm.team === selectedAwayTeam && wm.opponent === selectedHomeTeam);
      if (!involvesPair) continue;

      const homeTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
      const awayTeam = wm.homeAway === 'Home' ? wm.opponent : wm.team;
      const hg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
      const ag = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;

      pushMatch({
        id: wm.id,
        label: `Week ${wm.week}`,
        homeTeam,
        awayTeam,
        hg,
        ag,
        sortKey: wm.week * 100000 + Date.parse(wm.createdAt || '1970-01-01') / 100000,
      });
    }

    for (const rec of records) {
      if (rec.team !== selectedHomeTeam && rec.team !== selectedAwayTeam) continue;
      for (const entry of rec.headToHead ?? []) {
        const involvesPair =
          (entry.homeTeam === selectedHomeTeam && entry.awayTeam === selectedAwayTeam) ||
          (entry.homeTeam === selectedAwayTeam && entry.awayTeam === selectedHomeTeam);
        if (!involvesPair) continue;
        const parsed = parseH2HScore(entry.score);
        if (!parsed) continue;
        const parsedDate = Date.parse(entry.matchDate || '');
        pushMatch({
          id: entry.id,
          label: entry.matchDate || 'Past H2H',
          homeTeam: entry.homeTeam,
          awayTeam: entry.awayTeam,
          hg: parsed.hg,
          ag: parsed.ag,
          sortKey: Number.isFinite(parsedDate) ? parsedDate : 0,
        });
      }
    }

    matches.sort((a, b) => b.sortKey - a.sortKey);

    const total = matches.length;
    let homeWins = 0;
    let draws = 0;
    let awayWins = 0;
    let over15 = 0;
    let over25 = 0;
    let over35 = 0;
    let btts = 0;
    let homeCleanSheets = 0;
    let awayCleanSheets = 0;

    for (const m of matches) {
      if (m.hg === m.ag) {
        draws += 1;
      } else {
        const winner = m.hg > m.ag ? m.homeTeam : m.awayTeam;
        if (winner === selectedHomeTeam) homeWins += 1;
        else if (winner === selectedAwayTeam) awayWins += 1;
      }

      const totalGoals = m.hg + m.ag;
      if (totalGoals >= 2) over15 += 1;
      if (totalGoals >= 3) over25 += 1;
      if (totalGoals >= 4) over35 += 1;
      if (m.hg > 0 && m.ag > 0) btts += 1;

      if (m.homeTeam === selectedHomeTeam && m.ag === 0) homeCleanSheets += 1;
      if (m.awayTeam === selectedHomeTeam && m.hg === 0) homeCleanSheets += 1;
      if (m.homeTeam === selectedAwayTeam && m.ag === 0) awayCleanSheets += 1;
      if (m.awayTeam === selectedAwayTeam && m.hg === 0) awayCleanSheets += 1;
    }

    const homeWinPct = total > 0 ? Math.round((homeWins / total) * 100) : 0;
    const awayWinPct = total > 0 ? Math.round((awayWins / total) * 100) : 0;
    const drawPct = total > 0 ? Math.max(0, 100 - homeWinPct - awayWinPct) : 0;

    return {
      matches,
      total,
      homeWins,
      draws,
      awayWins,
      homeWinPct,
      drawPct,
      awayWinPct,
      over15,
      over25,
      over35,
      btts,
      homeCleanSheets,
      awayCleanSheets,
      over15Pct: total > 0 ? Math.round((over15 / total) * 100) : 0,
      over25Pct: total > 0 ? Math.round((over25 / total) * 100) : 0,
      over35Pct: total > 0 ? Math.round((over35 / total) * 100) : 0,
      bttsPct: total > 0 ? Math.round((btts / total) * 100) : 0,
      homeCsPct: total > 0 ? Math.round((homeCleanSheets / total) * 100) : 0,
      awayCsPct: total > 0 ? Math.round((awayCleanSheets / total) * 100) : 0,
    };
  }, [selectedHomeTeam, selectedAwayTeam, weeklyMatches, records]);

  const predictionStats = useMemo(() => {
    if (!selectedHomeTeam || !selectedAwayTeam || selectedHomeTeam === selectedAwayTeam) {
      return null;
    }
    if (weeklyMatches.length === 0) return null;

    const leagueCount = weeklyMatches.length;
    let lO15 = 0;
    let lO25 = 0;
    let lO35 = 0;
    let lBtts = 0;
    let lGoals = 0;
    let lCsTeamApps = 0;

    for (const wm of weeklyMatches) {
      const tg = wm.teamGoals + wm.opponentGoals;
      if (tg >= 2) lO15 += 1;
      if (tg >= 3) lO25 += 1;
      if (tg >= 4) lO35 += 1;
      if (wm.teamGoals > 0 && wm.opponentGoals > 0) lBtts += 1;
      lGoals += tg;
      if (wm.opponentGoals === 0) lCsTeamApps += 1;
      if (wm.teamGoals === 0) lCsTeamApps += 1;
    }

    const homeTeamMatches = weeklyMatches.filter(
      (wm) => wm.team === selectedHomeTeam || wm.opponent === selectedHomeTeam
    );
    const awayTeamMatches = weeklyMatches.filter(
      (wm) => wm.team === selectedAwayTeam || wm.opponent === selectedAwayTeam
    );
    const combinedCount = homeTeamMatches.length + awayTeamMatches.length;

    if (combinedCount === 0) return null;

    let cO15 = 0;
    let cO25 = 0;
    let cO35 = 0;
    let cBtts = 0;
    let cGoals = 0;
    let cCs = 0;

    for (const wm of homeTeamMatches) {
      const tg = wm.teamGoals + wm.opponentGoals;
      const conceded = wm.team === selectedHomeTeam ? wm.opponentGoals : wm.teamGoals;
      if (tg >= 2) cO15 += 1;
      if (tg >= 3) cO25 += 1;
      if (tg >= 4) cO35 += 1;
      if (wm.teamGoals > 0 && wm.opponentGoals > 0) cBtts += 1;
      cGoals += tg;
      if (conceded === 0) cCs += 1;
    }

    for (const wm of awayTeamMatches) {
      const tg = wm.teamGoals + wm.opponentGoals;
      const conceded = wm.team === selectedAwayTeam ? wm.opponentGoals : wm.teamGoals;
      if (tg >= 2) cO15 += 1;
      if (tg >= 3) cO25 += 1;
      if (tg >= 4) cO35 += 1;
      if (wm.teamGoals > 0 && wm.opponentGoals > 0) cBtts += 1;
      cGoals += tg;
      if (conceded === 0) cCs += 1;
    }

    return {
      sampleMatches: combinedCount,
      over25Pct: Math.round((cO25 / combinedCount) * 100),
      leagueOver25Pct: Math.round((lO25 / leagueCount) * 100),
      over15Pct: Math.round((cO15 / combinedCount) * 100),
      leagueOver15Pct: Math.round((lO15 / leagueCount) * 100),
      bttsPct: Math.round((cBtts / combinedCount) * 100),
      leagueBttsPct: Math.round((lBtts / leagueCount) * 100),
      goalsPerMatch: Number((cGoals / combinedCount).toFixed(2)),
      leagueGoalsPerMatch: Number((lGoals / leagueCount).toFixed(2)),
      over35Pct: Math.round((cO35 / combinedCount) * 100),
      leagueOver35Pct: Math.round((lO35 / leagueCount) * 100),
      cleanSheetPct: Math.round((cCs / combinedCount) * 100),
      leagueCleanSheetPct: Math.round((lCsTeamApps / (leagueCount * 2)) * 100),
    };
  }, [selectedHomeTeam, selectedAwayTeam, weeklyMatches]);

  return (
    <div className="space-y-6">
      {/* Match Selector Bar */}
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253552] px-5 py-3.5 sm:px-6"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <h1 className="font-display text-xl font-bold uppercase tracking-wide text-white sm:text-2xl">
            MATCH <span className="text-[#FF4D58]">ANALYSIS</span>
          </h1>
          {analysisBundle && (
            <button
              type="button"
              onClick={handleSaveToHistory}
              className="flex min-h-[38px] items-center gap-2 rounded-sm bg-[#D9232E] px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#EF2B36]"
            >
              <BookmarkCheck className="h-4 w-4" />
              <span>{editingAnalysis ? 'Update Saved Analysis' : 'Save Analysis'}</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ma-home" className="mb-1.5 block text-xs font-semibold text-slate-400">
                Home Team
              </label>
              <select
                id="ma-home"
                value={selectedHomeTeam}
                onChange={(e) => onChangeSelection(e.target.value as EplTeam | '', selectedAwayTeam, selectedMatchDate)}
                className="min-h-[44px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm font-medium text-slate-100 focus:border-[#D9232E] focus:outline-none"
              >
                <option value="">Select Home Team</option>
                {EPL_TEAMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ma-away" className="mb-1.5 block text-xs font-semibold text-slate-400">
                Away Team
              </label>
              <select
                id="ma-away"
                value={selectedAwayTeam}
                onChange={(e) => onChangeSelection(selectedHomeTeam, e.target.value as EplTeam | '', selectedMatchDate)}
                className="min-h-[44px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm font-medium text-slate-100 focus:border-[#D9232E] focus:outline-none"
              >
                <option value="">Select Away Team</option>
                {EPL_TEAMS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ma-date" className="mb-1.5 block text-xs font-semibold text-slate-400">
                Match Date
              </label>
              <input
                id="ma-date"
                type="date"
                value={selectedMatchDate}
                onChange={(e) => onChangeSelection(selectedHomeTeam, selectedAwayTeam, e.target.value)}
                className="min-h-[44px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 font-mono-num text-sm font-medium text-slate-100 focus:border-[#D9232E] focus:outline-none"
              />
            </div>
          </div>

          {selectedHomeTeam && selectedAwayTeam && selectedHomeTeam === selectedAwayTeam && (
            <p className="mt-3 text-xs font-semibold text-[#FF5B64]">
              Home Team and Away Team must be different.
            </p>
          )}

          {saveFeedback && (
            <p className="mt-3 text-xs font-semibold text-emerald-400" role="status">
              {saveFeedback}
            </p>
          )}
        </div>
      </section>

      {!analysisBundle ? (
        <section className="rounded-lg border border-dashed border-[#253552] bg-[#111A2B] p-8 text-center">
          <p className="text-sm text-slate-400">
            Select a Home Team and Away Team above to retrieve local data and run offline match analysis.
          </p>
        </section>
      ) : (
        <>
          {/* Retrieved Local Sample Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2B44] bg-[#111A2B] px-4 py-3 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                <strong className="text-white">{analysisBundle.homeProfile.team}</strong>:{' '}
                <span className="font-mono-num text-[#FF5B64]">{analysisBundle.homeProfile.sampleSize}</span> records (
                {analysisBundle.homeProfile.completenessPct}% data completeness)
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                <strong className="text-white">{analysisBundle.awayProfile.team}</strong>:{' '}
                <span className="font-mono-num text-[#FF5B64]">{analysisBundle.awayProfile.sampleSize}</span> records (
                {analysisBundle.awayProfile.completenessPct}% data completeness)
              </span>
            </div>
            {(analysisBundle.homeProfile.sampleSize === 0 || analysisBundle.awayProfile.sampleSize === 0) && (
              <button
                type="button"
                onClick={() => onNavigate('data-entry')}
                className="font-semibold text-[#FF5B64] hover:underline"
              >
                Enter Missing Team Data
              </button>
            )}
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist">
            {(
              [
                ['prediction', 'Prediction Results'],
                ['comparison', 'Team Comparison'],
                ['engine', 'Analytical Engine'],
                ['markets', 'Betting Markets'],
              ] as Array<[AnalysisTab, string]>
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={activeTab === tabId}
                onClick={() => setActiveTab(tabId)}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-sm px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                  activeTab === tabId
                    ? 'bg-[#D9232E] text-white'
                    : 'border border-[#1E2B44] bg-[#111A2B] text-slate-300 hover:border-[#D9232E] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* TAB 1: PREDICTION RESULTS */}
          {activeTab === 'prediction' && (
            <div className="space-y-6">
              {(analysisBundle.prediction.smallSampleWarning || !analysisBundle.prediction.available) && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-slate-100">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                    <div className="space-y-1 text-sm">
                      <div className="font-bold text-amber-300">
                        {!analysisBundle.prediction.available
                          ? 'Prediction Limited — Missing Required Statistics'
                          : 'Small Sample Size Warning'}
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs text-slate-300">
                        {analysisBundle.prediction.smallSampleWarning && (
                          <li>
                            At least one team has fewer than 3 entered match records. Probability estimates carry elevated variance.
                          </li>
                        )}
                        {analysisBundle.prediction.limitedReasons.map((reason, i) => (
                          <li key={i}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Primary Prediction Card */}
              <section className="overflow-hidden rounded-lg border border-[#D9232E] bg-[#111A2B] text-slate-100">
                <div
                  className="flex flex-wrap items-center justify-between gap-4 border-b border-[#253552] px-5 py-4 sm:px-6"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                  }}
                >
                  <div>
                    <div className="text-xs font-medium text-slate-300">
                      {selectedMatchDate || 'Date not set'}
                    </div>
                    <h2 className="mt-0.5 font-display text-2xl font-bold uppercase tracking-wide text-white">
                      {analysisBundle.homeProfile.team} <span className="text-[#FF4D58]">vs</span> {analysisBundle.awayProfile.team}
                    </h2>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-medium text-slate-400">Data Reliability</div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className={`text-sm font-bold ${confidenceColor(analysisBundle.prediction.confidence)}`}>
                        {analysisBundle.prediction.confidence} Confidence
                      </span>
                      {analysisBundle.prediction.confidenceBreakdown.dataCompleteness < 70 && (
                        <span
                          title={`Data completeness is ${analysisBundle.prediction.confidenceBreakdown.dataCompleteness}%`}
                          className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                        >
                          Low data completeness
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  {/* Key Prediction Grid */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-medium text-slate-400">Predicted Match Result</div>
                      <div className="mt-1.5 text-lg font-bold text-white">
                        {analysisBundle.prediction.predictedResult}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-medium text-slate-400">Expected Goals (xG)</div>
                      <div className="mt-1.5 font-mono-num text-lg font-bold text-emerald-400">
                        {analysisBundle.prediction.available
                          ? `${analysisBundle.prediction.homeExpectedGoals} – ${analysisBundle.prediction.awayExpectedGoals}`
                          : 'N/A'}
                      </div>
                      <div className="mt-0.5 font-mono-num text-xs text-slate-400">
                        Total: {fmt(analysisBundle.prediction.totalExpectedGoals)}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-medium text-slate-400">Over / Under 2.5</div>
                      <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
                        {analysisBundle.prediction.over25Prob !== null
                          ? `${analysisBundle.prediction.over25Prob}% / ${analysisBundle.prediction.under25Prob}%`
                          : 'N/A'}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-medium text-slate-400">BTTS (Yes / No)</div>
                      <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
                        {analysisBundle.prediction.bttsYesProb !== null
                          ? `${analysisBundle.prediction.bttsYesProb}% / ${analysisBundle.prediction.bttsNoProb}%`
                          : 'N/A'}
                      </div>
                    </div>
                  </div>

                  {/* 1X2 Probability Bars */}
                  {analysisBundle.prediction.available && (
                    <div className="mt-6 space-y-3 rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="grid grid-cols-3 gap-3 text-sm">
                        <div>
                          <div className="text-xs font-medium text-slate-400">{analysisBundle.homeProfile.team} Win</div>
                          <div className="font-mono-num text-xl font-bold text-emerald-400">
                            {analysisBundle.prediction.homeWinProb}%
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-xs font-medium text-slate-400">Draw</div>
                          <div className="font-mono-num text-xl font-bold text-amber-300">
                            {analysisBundle.prediction.drawProb}%
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-medium text-slate-400">{analysisBundle.awayProfile.team} Win</div>
                          <div className="font-mono-num text-xl font-bold text-[#FF5B64]">
                            {analysisBundle.prediction.awayWinProb}%
                          </div>
                        </div>
                      </div>

                      <div className="flex h-3 w-full overflow-hidden rounded-sm bg-[#1B2842]">
                        <div
                          className="bg-emerald-500"
                          style={{ width: `${analysisBundle.prediction.homeWinProb ?? 0}%` }}
                        />
                        <div
                          className="bg-amber-400"
                          style={{ width: `${analysisBundle.prediction.drawProb ?? 0}%` }}
                        />
                        <div
                          className="bg-[#D9232E]"
                          style={{ width: `${analysisBundle.prediction.awayWinProb ?? 0}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Most Likely Scorelines + Confidence Breakdown */}
                  <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#1E2B44] pt-5 md:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#FF4D58]">
                        Most Likely Scorelines
                      </h3>
                      {analysisBundle.prediction.topScorelines.length === 0 ? (
                        <p className="mt-2.5 text-xs text-slate-400">
                          N/A — Enter attacking and defensive rates for both teams.
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2">
                          {analysisBundle.prediction.topScorelines.map((s, idx) => (
                            <div
                              key={`${s.homeGoals}-${s.awayGoals}`}
                              className="flex items-center justify-between rounded-sm border border-[#1E2B44] bg-[#0D1524] px-3.5 py-2 text-sm"
                            >
                              <span className="font-mono-num font-bold text-white">
                                {idx === 0 ? 'Primary: ' : ''}
                                {s.homeGoals} – {s.awayGoals}
                              </span>
                              <span className="font-mono-num font-bold text-emerald-400">{s.probability}%</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#FF4D58]">
                        Confidence Factors
                      </h3>
                      <div className="mt-3 space-y-2.5 rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4 text-xs">
                        {(
                          [
                            ['Data Completeness', analysisBundle.prediction.confidenceBreakdown.dataCompleteness],
                            ['Sample Size Adequacy', analysisBundle.prediction.confidenceBreakdown.sampleAdequacy],
                            ['Statistical Consistency', analysisBundle.prediction.confidenceBreakdown.statisticalConsistency],
                            ['Evidence Alignment', analysisBundle.prediction.confidenceBreakdown.evidenceStrength],
                          ] as Array<[string, number]>
                        ).map(([factor, score]) => (
                          <div key={factor}>
                            <div className="flex justify-between font-medium text-slate-300">
                              <span>{factor}</span>
                              <span className="font-mono-num font-bold text-white">{score}%</span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-sm bg-[#1B2842]">
                              <div
                                className={`h-full rounded-sm ${
                                  score >= 70 ? 'bg-emerald-500' : score >= 45 ? 'bg-amber-400' : 'bg-[#D9232E]'
                                }`}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Strongest Advantage & Main Risk Factors */}
                  <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#1E2B44] pt-5 md:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#FF4D58]">
                        Strongest Statistical Advantage
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                        {analysisBundle.findings.strongerTeam}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">
                        {analysisBundle.findings.attackingAdvantage}
                      </p>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#FF4D58]">
                        Main Risk Factors
                      </h3>
                      {analysisBundle.findings.potentialRisks.length === 0 ? (
                        <p className="mt-2.5 text-sm text-slate-400">
                          No elevated risk flags triggered from current inputs.
                        </p>
                      ) : (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm font-medium text-amber-300">
                          {analysisBundle.findings.potentialRisks.slice(0, 5).map((r, idx) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Analysis Notes for Saving */}
                  <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#1E2B44] pt-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="analysis-notes" className="mb-1.5 block text-xs font-semibold text-slate-400">
                        Analyst Notes (Saved to History)
                      </label>
                      <input
                        id="analysis-notes"
                        type="text"
                        placeholder="Optional tactical or selection notes"
                        value={userNotes}
                        onChange={(e) => setUserNotes(e.target.value)}
                        className="min-h-[40px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="actual-result-note" className="mb-1.5 block text-xs font-semibold text-slate-400">
                        Final Score / Actual Outcome (Optional)
                      </label>
                      <input
                        id="actual-result-note"
                        type="text"
                        placeholder="e.g. 2-1 Home Win"
                        value={actualResultNote}
                        onChange={(e) => setActualResultNote(e.target.value)}
                        className="min-h-[40px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Head to Head Statistics & Prediction Stats Card */}
              <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                <div
                  className="border-b border-[#253552] px-5 py-3.5 text-center sm:px-6"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                  }}
                >
                  <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                    HEAD TO HEAD <span className="text-[#FF4D58]">STATISTICS</span>
                  </h2>
                </div>

                <div className="space-y-6 p-5 sm:p-6">
                  {h2hStats && h2hStats.total > 0 ? (
                    <>
                      {/* Win / Draw / Win Bar */}
                      <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4 sm:p-5">
                        <div className="text-center">
                          <div className="font-mono-num text-xl font-bold text-white">
                            {h2hStats.total}
                          </div>
                          <div className="text-xs font-medium text-slate-400">
                            {h2hStats.total === 1 ? 'Match' : 'Matches'}
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[140px_1fr_140px]">
                          <div className="text-center sm:text-left">
                            <div className="text-sm font-bold text-white">
                              {analysisBundle.homeProfile.team}
                            </div>
                            <div className="font-mono-num text-xs text-slate-400">
                              ({h2hStats.homeWinPct}%) · {h2hStats.homeWins}{' '}
                              {h2hStats.homeWins === 1 ? 'Win' : 'Wins'}
                            </div>
                          </div>

                          <div>
                            <div className="flex h-7 w-full overflow-hidden rounded-sm bg-[#1B2842] font-mono-num text-xs font-bold">
                              {h2hStats.homeWinPct > 0 && (
                                <div
                                  className="flex items-center justify-center bg-emerald-500 text-slate-950"
                                  style={{ width: `${h2hStats.homeWinPct}%` }}
                                >
                                  {h2hStats.homeWinPct}%
                                </div>
                              )}
                              {h2hStats.drawPct > 0 && (
                                <div
                                  className="flex items-center justify-center bg-amber-400 text-slate-950"
                                  style={{ width: `${h2hStats.drawPct}%` }}
                                >
                                  {h2hStats.drawPct}%
                                </div>
                              )}
                              {h2hStats.awayWinPct > 0 && (
                                <div
                                  className="flex items-center justify-center bg-[#D9232E] text-white"
                                  style={{ width: `${h2hStats.awayWinPct}%` }}
                                >
                                  {h2hStats.awayWinPct}%
                                </div>
                              )}
                            </div>
                            <div className="mt-1.5 text-center font-mono-num text-xs font-medium text-slate-400">
                              {h2hStats.draws} {h2hStats.draws === 1 ? 'Draw' : 'Draws'} ({h2hStats.drawPct}%)
                            </div>
                          </div>

                          <div className="text-center sm:text-right">
                            <div className="text-sm font-bold text-white">
                              {analysisBundle.awayProfile.team}
                            </div>
                            <div className="font-mono-num text-xs text-slate-400">
                              ({h2hStats.awayWinPct}%) · {h2hStats.awayWins}{' '}
                              {h2hStats.awayWins === 1 ? 'Win' : 'Wins'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 6 H2H Metric Stat Tiles */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {(
                          [
                            {
                              pct: h2hStats.over15Pct,
                              title: 'Over 1.5',
                              sub: `${h2hStats.over15} / ${h2hStats.total} matches`,
                              high: 65,
                              mid: 45,
                            },
                            {
                              pct: h2hStats.over25Pct,
                              title: 'Over 2.5',
                              sub: `${h2hStats.over25} / ${h2hStats.total} matches`,
                              high: 60,
                              mid: 45,
                            },
                            {
                              pct: h2hStats.over35Pct,
                              title: 'Over 3.5',
                              sub: `${h2hStats.over35} / ${h2hStats.total} matches`,
                              high: 50,
                              mid: 35,
                            },
                            {
                              pct: h2hStats.bttsPct,
                              title: 'BTTS',
                              sub: `${h2hStats.btts} / ${h2hStats.total} matches`,
                              high: 60,
                              mid: 45,
                            },
                            {
                              pct: h2hStats.homeCsPct,
                              title: 'Clean Sheets',
                              sub: `${analysisBundle.homeProfile.team} (${h2hStats.homeCleanSheets} / ${h2hStats.total})`,
                              high: 40,
                              mid: 25,
                            },
                            {
                              pct: h2hStats.awayCsPct,
                              title: 'Clean Sheets',
                              sub: `${analysisBundle.awayProfile.team} (${h2hStats.awayCleanSheets} / ${h2hStats.total})`,
                              high: 40,
                              mid: 25,
                            },
                          ] as const
                        ).map((card, idx) => (
                          <div
                            key={`${card.title}-${idx}`}
                            className="overflow-hidden rounded-sm border border-[#1E2B44] bg-[#0D1524]"
                          >
                            <div className="px-4 py-3">
                              <div className="flex items-baseline gap-2">
                                <span className="font-mono-num text-xl font-bold text-white">
                                  {card.pct}%
                                </span>
                                <span className="text-sm font-semibold text-slate-200">
                                  {card.title}
                                </span>
                              </div>
                              <div className="mt-1 font-mono-num text-xs text-slate-400">
                                {card.sub}
                              </div>
                            </div>
                            <div
                              className={`h-1 w-full ${rateAccentBarColor(card.pct, card.high, card.mid)}`}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Past H2H Results Horizontal Strip */}
                      <div>
                        <div className="mb-2.5 text-center text-xs font-semibold text-slate-400">
                          {analysisBundle.homeProfile.team} v {analysisBundle.awayProfile.team} Past H2H Results
                        </div>
                        <div className="flex gap-3 overflow-x-auto pb-2">
                          {h2hStats.matches.map((m) => {
                            const homeWon = m.hg > m.ag;
                            const awayWon = m.ag > m.hg;
                            return (
                              <div
                                key={m.id}
                                className="min-w-[170px] shrink-0 rounded-sm border border-[#1E2B44] bg-[#0D1524] p-3"
                              >
                                <div className="text-[11px] font-medium text-slate-400">
                                  {m.label}
                                </div>
                                <div className="mt-2 space-y-1.5 text-xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`truncate ${
                                        homeWon ? 'font-bold text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      {m.homeTeam}
                                    </span>
                                    <span className="font-mono-num font-bold text-white">
                                      {m.hg}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`truncate ${
                                        awayWon ? 'font-bold text-white' : 'text-slate-400'
                                      }`}
                                    >
                                      {m.awayTeam}
                                    </span>
                                    <span className="font-mono-num font-bold text-white">
                                      {m.ag}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-sm border border-dashed border-[#253552] bg-[#0D1524] px-4 py-5 text-center text-xs text-slate-400">
                      No Head-to-Head matches recorded yet between{' '}
                      <strong className="text-white">{analysisBundle.homeProfile.team}</strong> and{' '}
                      <strong className="text-white">{analysisBundle.awayProfile.team}</strong> in Saved Weeks or Formation H2H.
                    </div>
                  )}

                  {/* Prediction Stats vs League Average */}
                  {predictionStats && (
                    <div className="border-t border-[#1E2B44] pt-5">
                      <div className="mb-4 text-center">
                        <h3 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                          PREDICTION <span className="text-[#FF4D58]">STATS</span>
                        </h3>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Combined season rates across {predictionStats.sampleMatches} team matches vs EPL League Average
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {(
                          [
                            {
                              value: `${predictionStats.over25Pct}%`,
                              label: 'Over 2.5',
                              leagueAvg: `League Average : ${predictionStats.leagueOver25Pct}%`,
                              barColor: rateAccentBarColor(predictionStats.over25Pct, 60, 42),
                            },
                            {
                              value: `${predictionStats.over15Pct}%`,
                              label: 'Over 1.5',
                              leagueAvg: `League Average : ${predictionStats.leagueOver15Pct}%`,
                              barColor: rateAccentBarColor(predictionStats.over15Pct, 65, 45),
                            },
                            {
                              value: `${predictionStats.bttsPct}%`,
                              label: 'BTTS',
                              leagueAvg: `League Average : ${predictionStats.leagueBttsPct}%`,
                              barColor: rateAccentBarColor(predictionStats.bttsPct, 60, 45),
                            },
                            {
                              value: `${predictionStats.goalsPerMatch}`,
                              label: 'Goals / Match',
                              leagueAvg: `League Average : ${predictionStats.leagueGoalsPerMatch}`,
                              barColor: rateAccentBarColor(
                                predictionStats.goalsPerMatch >= 2.8
                                  ? 70
                                  : predictionStats.goalsPerMatch >= 2.2
                                    ? 50
                                    : 30,
                                65,
                                45
                              ),
                            },
                            {
                              value: `${predictionStats.over35Pct}%`,
                              label: 'Over 3.5',
                              leagueAvg: `League Average : ${predictionStats.leagueOver35Pct}%`,
                              barColor: rateAccentBarColor(predictionStats.over35Pct, 45, 28),
                            },
                            {
                              value: `${predictionStats.cleanSheetPct}%`,
                              label: 'Clean Sheet',
                              leagueAvg: `League Average : ${predictionStats.leagueCleanSheetPct}%`,
                              barColor: rateAccentBarColor(predictionStats.cleanSheetPct, 35, 22),
                            },
                          ] as const
                        ).map((stat) => (
                          <div
                            key={stat.label}
                            className="overflow-hidden rounded-sm border border-[#1E2B44] bg-[#0D1524]"
                          >
                            <div className="px-4 py-3">
                              <div className="flex items-baseline gap-2">
                                <span className="font-mono-num text-xl font-bold text-white">
                                  {stat.value}
                                </span>
                                <span className="text-sm font-semibold text-slate-200">
                                  {stat.label}
                                </span>
                              </div>
                              <div className="mt-1 font-mono-num text-xs text-slate-400">
                                {stat.leagueAvg}
                              </div>
                            </div>
                            <div className={`h-1 w-full ${stat.barColor}`} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: SIDE-BY-SIDE COMPARISON */}
          {activeTab === 'comparison' && (
            <div className="space-y-6">
              {/* Header Banner */}
              <div
                className="grid grid-cols-3 items-center rounded-lg border border-[#D9232E] bg-[#111A2B] px-5 py-4 text-slate-100"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                }}
              >
                <div>
                  <div className="text-xs font-medium text-slate-400">Home</div>
                  <div className="text-base font-bold text-[#FF4D58]">{analysisBundle.homeProfile.team}</div>
                </div>
                <div className="text-center text-xs font-bold uppercase tracking-wider text-slate-200">Side-by-Side Metrics</div>
                <div className="text-right">
                  <div className="text-xs font-medium text-slate-400">Away</div>
                  <div className="text-base font-bold text-[#FF4D58]">{analysisBundle.awayProfile.team}</div>
                </div>
              </div>

              {/* A. Team Performance */}
              <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                <div className="border-b border-[#253552] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#FF4D58]">Team Performance &amp; Home/Away Split</h2>
                </div>
                <div className="p-5">
                  <ComparisonRow
                    label="Last 5 Matches"
                    homeVal={null}
                    awayVal={null}
                    noBar
                    homeText={
                      analysisBundle.homeProfile.last5Matches?.filter(Boolean).join('-') || 'N/A'
                    }
                    awayText={
                      analysisBundle.awayProfile.last5Matches?.filter(Boolean).join('-') || 'N/A'
                    }
                  />
                  <ComparisonRow
                    label="Goals Scored (Venue Avg)"
                    homeVal={analysisBundle.homeProfile.goalsScoredVenue ?? analysisBundle.homeProfile.goalsScored}
                    awayVal={analysisBundle.awayProfile.goalsScoredVenue ?? analysisBundle.awayProfile.goalsScored}
                  />
                  <ComparisonRow
                    label="Goals Conceded (Venue Avg)"
                    homeVal={analysisBundle.homeProfile.goalsConcededVenue ?? analysisBundle.homeProfile.goalsConceded}
                    awayVal={analysisBundle.awayProfile.goalsConcededVenue ?? analysisBundle.awayProfile.goalsConceded}
                    higherIsBetter={false}
                  />
                  <ComparisonRow
                    label="Points per Game"
                    homeVal={analysisBundle.homeProfile.pointsPerGame}
                    awayVal={analysisBundle.awayProfile.pointsPerGame}
                  />
                  <ComparisonRow
                    label="Expected Points (xPTS)"
                    homeVal={analysisBundle.homeProfile.xpts}
                    awayVal={analysisBundle.awayProfile.xpts}
                  />
                  <ComparisonRow
                    label="League Position"
                    homeVal={analysisBundle.homeProfile.leaguePosition}
                    awayVal={analysisBundle.awayProfile.leaguePosition}
                    higherIsBetter={false}
                  />
                </div>
              </section>

              {/* B. Core Expected & Attacking/Defensive Quality */}
              <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                <div className="border-b border-[#253552] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#FF4D58]">Core Betting Metrics</h2>
                </div>
                <div className="p-5">
                  <ComparisonRow label="xG" homeVal={analysisBundle.homeProfile.xg} awayVal={analysisBundle.awayProfile.xg} />
                  <ComparisonRow label="NP-xG (Non-Penalty)" homeVal={analysisBundle.homeProfile.npXg} awayVal={analysisBundle.awayProfile.npXg} />
                  <ComparisonRow label="xGA" homeVal={analysisBundle.homeProfile.xga} awayVal={analysisBundle.awayProfile.xga} higherIsBetter={false} />
                  <ComparisonRow label="xGD (xG − xGA)" homeVal={analysisBundle.homeProfile.xgd} awayVal={analysisBundle.awayProfile.xgd} />
                  <ComparisonRow label="Shots / Match" homeVal={analysisBundle.homeProfile.shots} awayVal={analysisBundle.awayProfile.shots} />
                  <ComparisonRow label="Shots on Target (SOT)" homeVal={analysisBundle.homeProfile.shotsOnTarget} awayVal={analysisBundle.awayProfile.shotsOnTarget} />
                  <ComparisonRow label="SOT Against (SOTA)" homeVal={analysisBundle.homeProfile.shotsOnTargetAgainst} awayVal={analysisBundle.awayProfile.shotsOnTargetAgainst} higherIsBetter={false} />
                  {(analysisBundle.homeProfile.xgot !== null || analysisBundle.awayProfile.xgot !== null) && (
                    <ComparisonRow label="xGOT (Shot Quality)" homeVal={analysisBundle.homeProfile.xgot} awayVal={analysisBundle.awayProfile.xgot} />
                  )}
                  <ComparisonRow label="Big Chances Created" homeVal={analysisBundle.homeProfile.bigChancesCreated} awayVal={analysisBundle.awayProfile.bigChancesCreated} />
                  <ComparisonRow label="Big Chances Missed" homeVal={analysisBundle.homeProfile.bigChancesMissed} awayVal={analysisBundle.awayProfile.bigChancesMissed} higherIsBetter={false} />
                  <ComparisonRow label="GK Save %" homeVal={analysisBundle.homeProfile.gkSavePct} awayVal={analysisBundle.awayProfile.gkSavePct} suffix="%" />
                  {(analysisBundle.homeProfile.gkPsxgGa !== null || analysisBundle.awayProfile.gkPsxgGa !== null) && (
                    <ComparisonRow label="GK PSxG-GA" homeVal={analysisBundle.homeProfile.gkPsxgGa} awayVal={analysisBundle.awayProfile.gkPsxgGa} />
                  )}
                  <ComparisonRow label="Possession %" homeVal={analysisBundle.homeProfile.possessionPct} awayVal={analysisBundle.awayProfile.possessionPct} suffix="%" />
                  <ComparisonRow label="Corners For" homeVal={analysisBundle.homeProfile.cornersFor} awayVal={analysisBundle.awayProfile.cornersFor} />
                  <ComparisonRow label="Corners Against" homeVal={analysisBundle.homeProfile.cornersAgainst} awayVal={analysisBundle.awayProfile.cornersAgainst} higherIsBetter={false} />
                  <ComparisonRow label="Set-Piece Goals" homeVal={analysisBundle.homeProfile.setPieceGoals} awayVal={analysisBundle.awayProfile.setPieceGoals} />
                  <ComparisonRow label="Clean Sheets" homeVal={analysisBundle.homeProfile.cleanSheets} awayVal={analysisBundle.awayProfile.cleanSheets} />
                  <ComparisonRow label="Failed to Score" homeVal={analysisBundle.homeProfile.failedToScore} awayVal={analysisBundle.awayProfile.failedToScore} higherIsBetter={false} />
                  <ComparisonRow label="Over 2.5 Match %" homeVal={analysisBundle.homeProfile.over25Pct} awayVal={analysisBundle.awayProfile.over25Pct} suffix="%" />
                  <ComparisonRow label="BTTS Yes %" homeVal={analysisBundle.homeProfile.bttsPct} awayVal={analysisBundle.awayProfile.bttsPct} suffix="%" />
                  <ComparisonRow
                    label={
                      analysisBundle.homeProfile.ppdaHigherIsBetter || analysisBundle.awayProfile.ppdaHigherIsBetter
                        ? 'PPDA Index (Higher = Stronger Press)'
                        : 'PPDA (Lower = Stronger Press)'
                    }
                    homeVal={analysisBundle.homeProfile.ppda}
                    awayVal={analysisBundle.awayProfile.ppda}
                    higherIsBetter={Boolean(
                      analysisBundle.homeProfile.ppdaHigherIsBetter || analysisBundle.awayProfile.ppdaHigherIsBetter
                    )}
                  />
                  <ComparisonRow label="Rest Days" homeVal={analysisBundle.homeProfile.restDays} awayVal={analysisBundle.awayProfile.restDays} />
                  <ComparisonRow
                    label="Formation"
                    homeVal={null}
                    awayVal={null}
                    noBar
                    homeText={analysisBundle.homeProfile.formation ?? 'N/A'}
                    awayText={analysisBundle.awayProfile.formation ?? 'N/A'}
                  />
                </div>
              </section>

              {/* C. Squad Availability & H2H */}
              <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                <div className="border-b border-[#253552] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#FF4D58]">Squad Availability &amp; Head-to-Head</h2>
                </div>
                <div className="space-y-4 p-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524]">
                      <div className="border-b border-[#1E2B44] px-4 py-2">
                        <h3 className="text-xs font-bold text-[#FF4D58]">Suspended Players</h3>
                      </div>
                      <div className="p-4">
                        {(() => {
                          const suspended = [
                            ...analysisBundle.homeProfile.suspendedPlayers,
                            ...analysisBundle.awayProfile.suspendedPlayers,
                          ].filter((s) => s.playerName.trim() !== '');
                          if (suspended.length === 0) return <p className="text-xs text-slate-400">N/A</p>;
                          return (
                            <ul className="space-y-1 text-xs text-[#FF5B64]">
                              {suspended.map((s, i) => (
                                <li key={i}>
                                  {s.team ? `${s.team}: ` : ''}
                                  {s.playerName}
                                  {s.reason ? ` (${s.reason})` : ''}
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524]">
                      <div className="border-b border-[#1E2B44] px-4 py-2">
                        <h3 className="text-xs font-bold text-[#FF4D58]">Substitutions (Bench)</h3>
                      </div>
                      <div className="p-4">
                        {(() => {
                          const subs = [
                            ...analysisBundle.homeProfile.substitutions,
                            ...analysisBundle.awayProfile.substitutions,
                          ].filter((s) => s.playerName.trim() !== '');
                          if (subs.length === 0) return <p className="text-xs text-slate-400">N/A</p>;
                          return (
                            <ul className="space-y-1 text-xs text-slate-200">
                              {subs.map((s, i) => (
                                <li key={i}>
                                  {s.team ? `${s.team}: ` : ''}
                                  {s.playerName}
                                  {s.roleNote ? ` (${s.roleNote})` : ''}
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524]">
                      <div className="border-b border-[#1E2B44] px-4 py-2">
                        <h3 className="text-xs font-bold text-[#FF4D58]">Injuries &amp; Availability</h3>
                      </div>
                      <div className="p-4">
                        {analysisBundle.findings.importantMissingPlayers.length === 0 ? (
                          <p className="text-xs text-slate-400">N/A</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-200">
                            {analysisBundle.findings.importantMissingPlayers.map((p, i) => (
                              <li key={i}>{p}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524]">
                      <div className="border-b border-[#1E2B44] px-4 py-2">
                        <h3 className="text-xs font-bold text-[#FF4D58]">Head-to-Head (Last 5)</h3>
                      </div>
                      <div className="p-4">
                        {h2hEntries.length === 0 ? (
                          <p className="text-xs text-slate-400">N/A</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-200">
                            {h2hEntries.map((h, i) => (
                              <li key={i} className="font-mono-num">
                                {h.matchDate || 'No date'} · {h.homeTeam} {h.score || '-'} {h.awayTeam} ({h.matchResult || 'N/A'})
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Confirmed Starting XI */}
                  <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524]">
                    <div className="border-b border-[#1E2B44] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#FF4D58]">Confirmed Starting XI</h3>
                    </div>
                    <div className="p-4">
                      {(() => {
                        const xi =
                          analysisBundle.homeProfile.confirmedStartingXI ??
                          analysisBundle.awayProfile.confirmedStartingXI;
                        const homeList = xi?.homePlayers.filter((p) => p.trim() !== '') ?? [];
                        const awayList = xi?.awayPlayers.filter((p) => p.trim() !== '') ?? [];
                        if (homeList.length === 0 && awayList.length === 0) {
                          return <p className="text-xs text-slate-400">N/A</p>;
                        }
                        return (
                          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                            <div>
                              <div className="font-bold text-white">{analysisBundle.homeProfile.team}</div>
                              <p className="mt-1 text-slate-300">
                                {homeList.length > 0 ? homeList.join(', ') : 'N/A'}
                              </p>
                            </div>
                            <div>
                              <div className="font-bold text-white">{analysisBundle.awayProfile.team}</div>
                              <p className="mt-1 text-slate-300">
                                {awayList.length > 0 ? awayList.join(', ') : 'N/A'}
                              </p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: AUTOMATIC ANALYTICAL ENGINE */}
          {activeTab === 'engine' && (
            <div className="space-y-6">
              <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                <div
                  className="border-b border-[#253552] px-5 py-3.5 sm:px-6"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                  }}
                >
                  <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                    STRUCTURED MATCH <span className="text-[#FF4D58]">EVALUATION</span>
                  </h2>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-bold text-emerald-400">Stronger Team Assessment</div>
                      <p className="mt-1.5 text-sm text-slate-200">{analysisBundle.findings.strongerTeam}</p>
                    </div>
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-4">
                      <div className="text-xs font-bold text-slate-400">Underdog / Weaker Side</div>
                      <p className="mt-1.5 text-sm text-slate-200">{analysisBundle.findings.weakerTeam}</p>
                    </div>
                  </div>

                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#253552] text-xs font-semibold uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 pr-3">Dimension</th>
                          <th className="px-3 py-2.5">Edge</th>
                          <th className="pl-3 py-2.5">Analytical Assessment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1C2942]">
                        {analysisBundle.findings.categorySummaries.map((item) => (
                          <tr key={item.category}>
                            <td className="whitespace-nowrap py-3 pr-3 font-semibold text-white">
                              {item.category}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <span
                                className={`text-xs font-bold ${
                                  item.edge === 'Insufficient Data'
                                    ? 'text-amber-300'
                                    : item.edge === 'Balanced'
                                      ? 'text-slate-400'
                                      : 'text-emerald-400'
                                }`}
                              >
                                {item.edge === 'Home'
                                  ? analysisBundle.homeProfile.team
                                  : item.edge === 'Away'
                                    ? analysisBundle.awayProfile.team
                                    : item.edge}
                              </span>
                            </td>
                            <td className="py-3 pl-3 text-slate-300">{item.assessment}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                  <div className="border-b border-[#253552] px-5 py-3">
                    <h3 className="text-sm font-bold text-[#FF4D58]">Statistical Contradictions</h3>
                  </div>
                  <div className="p-5">
                    {analysisBundle.findings.statisticalContradictions.length === 0 ? (
                      <p className="text-sm text-slate-400">No major metric contradictions detected.</p>
                    ) : (
                      <ul className="list-disc space-y-1.5 pl-4 text-sm font-medium text-amber-300">
                        {analysisBundle.findings.statisticalContradictions.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>

                <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                  <div className="border-b border-[#253552] px-5 py-3">
                    <h3 className="text-sm font-bold text-[#FF4D58]">Potential Risks &amp; Absences</h3>
                  </div>
                  <div className="p-5">
                    {analysisBundle.findings.potentialRisks.length === 0 &&
                    analysisBundle.findings.importantMissingPlayers.length === 0 ? (
                      <p className="text-sm text-slate-400">No specific risks or player absences logged.</p>
                    ) : (
                      <ul className="list-disc space-y-1.5 pl-4 text-sm font-medium text-[#FF5B64]">
                        {analysisBundle.findings.potentialRisks.map((r, i) => (
                          <li key={`r-${i}`}>{r}</li>
                        ))}
                        {analysisBundle.findings.importantMissingPlayers.map((p, i) => (
                          <li key={`p-${i}`}>{p}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </div>

              {analysisBundle.findings.missingInformation.length > 0 && (
                <section className="overflow-hidden rounded-lg border border-amber-500/35 bg-[#111A2B] text-slate-100">
                  <div className="border-b border-[#253552] px-5 py-3">
                    <h3 className="text-sm font-bold text-amber-300">
                      Missing Information (Reduces Confidence)
                    </h3>
                  </div>
                  <div className="p-5">
                    <ul className="grid grid-cols-1 gap-1.5 text-xs text-slate-300 sm:grid-cols-2">
                      {analysisBundle.findings.missingInformation.map((m, i) => (
                        <li key={i}>· {m}</li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 4: BETTING MARKETS */}
          {activeTab === 'markets' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2B44] bg-[#111A2B] p-4 text-slate-100">
                <div className="flex flex-wrap gap-1.5">
                  {marketGroups.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setMarketGroupFilter(grp)}
                      className={`min-h-[34px] rounded-sm px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        marketGroupFilter === grp
                          ? 'bg-[#D9232E] text-white'
                          : 'border border-[#253552] bg-[#0D1524] text-slate-300 hover:border-[#D9232E] hover:text-white'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-medium text-slate-400">
                  Probabilities are statistical estimates only; no market is guaranteed.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredMarkets.map((item) => (
                  <article
                    key={`${item.group}-${item.market}`}
                    className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#253552] px-4 py-3 sm:px-5">
                      <div>
                        <div className="text-xs font-medium text-slate-400">{item.group}</div>
                        <h3 className="mt-0.5 text-base font-bold text-white">{item.market}</h3>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-xl font-bold text-emerald-400">
                          {item.probability !== null ? `${item.probability}%` : 'Insufficient Data'}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs font-semibold">
                          <span className={confidenceColor(item.confidence)}>
                            {item.confidence} Confidence
                          </span>
                          {item.dataCompleteness < 70 && (
                            <span
                              title={`Data completeness is ${item.dataCompleteness}%`}
                              className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300"
                            >
                              Low data completeness
                            </span>
                          )}
                          <span className="text-slate-400">· {item.dataCompleteness}% Data</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      {item.probability !== null && (
                        <div className="mb-3 h-2 w-full overflow-hidden rounded-sm bg-[#1B2842]">
                          <div
                            className="h-full rounded-sm bg-emerald-500"
                            style={{ width: `${Math.min(100, Math.max(0, item.probability))}%` }}
                          />
                        </div>
                      )}

                      <p className="mt-3 text-xs leading-relaxed text-slate-300">{item.note}</p>

                      {item.supportingStats.length > 0 && (
                        <div className="mt-3 border-t border-[#1E2B44] pt-2.5 text-xs text-slate-300">
                          <span className="font-semibold text-slate-400">Supporting: </span>
                          {item.supportingStats.join(' · ')}
                        </div>
                      )}

                      {item.riskFactors.length > 0 && (
                        <div className="mt-1.5 text-xs font-medium text-amber-300">
                          <span>Risks: </span>
                          {item.riskFactors[0]}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
