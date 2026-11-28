import React, { useMemo, useState } from 'react';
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
  if (level === 'High') return 'text-[#15803D]';
  if (level === 'Moderate') return 'text-[#B45309]';
  return 'text-[#B91C1C]';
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
    <div className="border-b border-[#E8D8C5] py-3 last:border-b-0">
      <div className="grid grid-cols-3 items-center gap-2 text-sm">
        <div
          className={`font-mono-num font-bold ${
            advantage === 'home' ? 'text-[#15803D]' : 'text-[#181A1F]'
          }`}
        >
          {homeText ?? fmt(homeVal, suffix)}
        </div>
        <div className="text-center text-xs font-semibold text-[#5E564D]">{label}</div>
        <div
          className={`text-right font-mono-num font-bold ${
            advantage === 'away' ? 'text-[#15803D]' : 'text-[#181A1F]'
          }`}
        >
          {awayText ?? fmt(awayVal, suffix)}
        </div>
      </div>

      {!noBar && bothNumeric && (
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <div className="flex h-2 justify-end overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full ${advantage === 'home' ? 'bg-[#16A34A]' : 'bg-[#B9AFA2]'}`}
              style={{ width: `${homePct}%` }}
            />
          </div>
          <div className="flex h-2 justify-start overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full ${advantage === 'away' ? 'bg-[#16A34A]' : 'bg-[#B9AFA2]'}`}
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

  const marketGroups = [
    'All',
    'Match Result',
    'Double Chance',
    'Goals',
    'Both Teams to Score',
    'Half-Time',
    'Corners',
    'Cards',
    'Other Markets',
  ];

  const filteredMarkets = useMemo(() => {
    if (!analysisBundle) return [];
    if (marketGroupFilter === 'All') return analysisBundle.markets;
    return analysisBundle.markets.filter((m) => m.group === marketGroupFilter);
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

  return (
    <div className="space-y-6">
      {/* Match Selector Bar (Warm Cream Card) */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2D0BA] px-4 py-3.5 sm:px-6">
          <h1 className="text-lg font-bold text-[#EAB308]">Match Analysis</h1>
          {analysisBundle && (
            <button
              type="button"
              onClick={handleSaveToHistory}
              className="flex min-h-[38px] items-center gap-2 rounded-full bg-[#F6C945] px-5 py-1.5 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] sm:text-sm"
            >
              <BookmarkCheck className="h-4 w-4" />
              <span>{editingAnalysis ? 'Update Saved Analysis' : 'Save Analysis'}</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="ma-home" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
              Home Team
            </label>
            <select
              id="ma-home"
              value={selectedHomeTeam}
              onChange={(e) => onChangeSelection(e.target.value as EplTeam | '', selectedAwayTeam, selectedMatchDate)}
              className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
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
            <label htmlFor="ma-away" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
              Away Team
            </label>
            <select
              id="ma-away"
              value={selectedAwayTeam}
              onChange={(e) => onChangeSelection(selectedHomeTeam, e.target.value as EplTeam | '', selectedMatchDate)}
              className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none"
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
            <label htmlFor="ma-date" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
              Match Date
            </label>
            <input
              id="ma-date"
              type="date"
              value={selectedMatchDate}
              onChange={(e) => onChangeSelection(selectedHomeTeam, selectedAwayTeam, e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-medium text-[#181A1F] focus:border-[#D9A418] focus:outline-none font-mono-num"
            />
          </div>
        </div>

        {selectedHomeTeam && selectedAwayTeam && selectedHomeTeam === selectedAwayTeam && (
          <p className="mt-3 text-xs font-semibold text-[#B91C1C]">
            Home Team and Away Team must be different.
          </p>
        )}

        {saveFeedback && (
          <p className="mt-3 text-xs font-semibold text-[#15803D]" role="status">
            {saveFeedback}
          </p>
        )}
        </div>
      </section>

      {!analysisBundle ? (
        <section className="rounded-2xl border border-dashed border-[#E6D5C0]/40 bg-[#1F2228] p-8 text-center">
          <p className="text-sm text-[#D1D5DB]">
            Select a Home Team and Away Team above to retrieve local data and run offline match analysis.
          </p>
        </section>
      ) : (
        <>
          {/* Retrieved Local Sample Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2D313A] bg-[#1F2228] px-4 py-3 text-xs text-slate-200">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                <strong className="text-white">{analysisBundle.homeProfile.team}</strong>:{' '}
                <span className="font-mono-num text-[#F6C945]">{analysisBundle.homeProfile.sampleSize}</span> records (
                {analysisBundle.homeProfile.completenessPct}% data completeness)
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span>
                <strong className="text-white">{analysisBundle.awayProfile.team}</strong>:{' '}
                <span className="font-mono-num text-[#F6C945]">{analysisBundle.awayProfile.sampleSize}</span> records (
                {analysisBundle.awayProfile.completenessPct}% data completeness)
              </span>
            </div>
            {(analysisBundle.homeProfile.sampleSize === 0 || analysisBundle.awayProfile.sampleSize === 0) && (
              <button
                type="button"
                onClick={() => onNavigate('data-entry')}
                className="font-semibold text-[#F6C945] hover:underline"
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
                className={`min-h-[42px] shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  activeTab === tabId
                    ? 'bg-[#F6C945] text-[#181A1F]'
                    : 'border border-[#2D313A] bg-[#1F2228] text-slate-200 hover:bg-[#2A2E37] hover:text-white'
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
                <div className="rounded-2xl border border-[#F6C945]/50 bg-[#FBF2E6] p-4 text-[#181A1F]">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
                    <div className="space-y-1 text-sm">
                      <div className="font-bold text-[#9A3412]">
                        {!analysisBundle.prediction.available
                          ? 'Prediction Limited — Missing Required Statistics'
                          : 'Small Sample Size Warning'}
                      </div>
                      <ul className="list-disc space-y-0.5 pl-4 text-xs text-[#5E564D]">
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

              {/* Primary Prediction Card (Warm Peach-Cream like screenshot centerpiece) */}
              <section className="rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] text-[#181A1F]">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2CBB2] px-5 py-3.5 sm:px-6">
                  <div>
                    <div className="text-xs font-medium text-[#5E564D]">
                      {selectedMatchDate || 'Date not set'}
                    </div>
                    <h2 className="mt-0.5 text-xl font-bold text-[#EAB308]">
                      {analysisBundle.homeProfile.team} vs {analysisBundle.awayProfile.team}
                    </h2>
                  </div>

                  <div className="rounded-full border border-[#DECBB5] bg-white px-4 py-1.5 text-right">
                    <div className="text-[11px] font-medium text-[#5E564D]">Data Reliability</div>
                    <div className={`text-sm font-bold ${confidenceColor(analysisBundle.prediction.confidence)}`}>
                      {analysisBundle.prediction.confidence} Confidence
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                {/* Key Prediction Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-medium text-[#5E564D]">Predicted Match Result</div>
                    <div className="mt-1.5 text-lg font-bold text-[#181A1F]">
                      {analysisBundle.prediction.predictedResult}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-medium text-[#5E564D]">Expected Goals (xG)</div>
                    <div className="mt-1.5 font-mono-num text-lg font-bold text-[#15803D]">
                      {analysisBundle.prediction.available
                        ? `${analysisBundle.prediction.homeExpectedGoals} – ${analysisBundle.prediction.awayExpectedGoals}`
                        : 'N/A'}
                    </div>
                    <div className="mt-0.5 font-mono-num text-xs text-[#5E564D]">
                      Total: {fmt(analysisBundle.prediction.totalExpectedGoals)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-medium text-[#5E564D]">Over / Under 2.5</div>
                    <div className="mt-1.5 font-mono-num text-lg font-bold text-[#181A1F]">
                      {analysisBundle.prediction.over25Prob !== null
                        ? `${analysisBundle.prediction.over25Prob}% / ${analysisBundle.prediction.under25Prob}%`
                        : 'N/A'}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-medium text-[#5E564D]">BTTS (Yes / No)</div>
                    <div className="mt-1.5 font-mono-num text-lg font-bold text-[#181A1F]">
                      {analysisBundle.prediction.bttsYesProb !== null
                        ? `${analysisBundle.prediction.bttsYesProb}% / ${analysisBundle.prediction.bttsNoProb}%`
                        : 'N/A'}
                    </div>
                  </div>
                </div>

                {/* 1X2 Probability Bars */}
                {analysisBundle.prediction.available && (
                  <div className="mt-6 space-y-3 rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="grid grid-cols-3 gap-3 text-sm">
                      <div>
                        <div className="text-xs font-medium text-[#5E564D]">{analysisBundle.homeProfile.team} Win</div>
                        <div className="font-mono-num text-xl font-bold text-[#15803D]">
                          {analysisBundle.prediction.homeWinProb}%
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs font-medium text-[#5E564D]">Draw</div>
                        <div className="font-mono-num text-xl font-bold text-[#B45309]">
                          {analysisBundle.prediction.drawProb}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-medium text-[#5E564D]">{analysisBundle.awayProfile.team} Win</div>
                        <div className="font-mono-num text-xl font-bold text-[#181A1F]">
                          {analysisBundle.prediction.awayWinProb}%
                        </div>
                      </div>
                    </div>

                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EFE4D6]">
                      <div
                        className="bg-[#16A34A]"
                        style={{ width: `${analysisBundle.prediction.homeWinProb ?? 0}%` }}
                      />
                      <div
                        className="bg-[#F6C945]"
                        style={{ width: `${analysisBundle.prediction.drawProb ?? 0}%` }}
                      />
                      <div
                        className="bg-[#181A1F]"
                        style={{ width: `${analysisBundle.prediction.awayWinProb ?? 0}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Most Likely Scorelines + Confidence Breakdown */}
                <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E2CBB2] pt-5 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#EAB308]">
                      Most Likely Scorelines
                    </h3>
                    {analysisBundle.prediction.topScorelines.length === 0 ? (
                      <p className="mt-2.5 text-xs text-[#5E564D]">
                        N/A — Enter attacking and defensive rates for both teams.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {analysisBundle.prediction.topScorelines.map((s, idx) => (
                          <div
                            key={`${s.homeGoals}-${s.awayGoals}`}
                            className="flex items-center justify-between rounded-xl border border-[#DECBB5] bg-white px-3.5 py-2 text-sm"
                          >
                            <span className="font-mono-num font-bold text-[#181A1F]">
                              {idx === 0 ? 'Primary: ' : ''}
                              {s.homeGoals} – {s.awayGoals}
                            </span>
                            <span className="font-mono-num font-bold text-[#15803D]">{s.probability}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#EAB308]">
                      Confidence Factors
                    </h3>
                    <div className="mt-3 space-y-2.5 rounded-xl border border-[#DECBB5] bg-white p-4 text-xs">
                      {(
                        [
                          ['Data Completeness', analysisBundle.prediction.confidenceBreakdown.dataCompleteness],
                          ['Sample Size Adequacy', analysisBundle.prediction.confidenceBreakdown.sampleAdequacy],
                          ['Statistical Consistency', analysisBundle.prediction.confidenceBreakdown.statisticalConsistency],
                          ['Evidence Alignment', analysisBundle.prediction.confidenceBreakdown.evidenceStrength],
                        ] as Array<[string, number]>
                      ).map(([factor, score]) => (
                        <div key={factor}>
                          <div className="flex justify-between font-medium text-[#4A433B]">
                            <span>{factor}</span>
                            <span className="font-mono-num font-bold text-[#181A1F]">{score}%</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#EFE4D6]">
                            <div
                              className={`h-full rounded-full ${
                                score >= 70 ? 'bg-[#16A34A]' : score >= 45 ? 'bg-[#F6C945]' : 'bg-[#DC2626]'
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
                <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#E2CBB2] pt-5 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#EAB308]">
                      Strongest Statistical Advantage
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#3B352F]">
                      {analysisBundle.findings.strongerTeam}
                    </p>
                    <p className="mt-2 text-xs text-[#5E564D]">
                      {analysisBundle.findings.attackingAdvantage}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#EAB308]">
                      Main Risk Factors
                    </h3>
                    {analysisBundle.findings.potentialRisks.length === 0 ? (
                      <p className="mt-2.5 text-sm text-[#5E564D]">
                        No elevated risk flags triggered from current inputs.
                      </p>
                    ) : (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm font-medium text-[#9A3412]">
                        {analysisBundle.findings.potentialRisks.slice(0, 5).map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Analysis Notes for Saving */}
                <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E2CBB2] pt-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="analysis-notes" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
                      Analyst Notes (Saved to History)
                    </label>
                    <input
                      id="analysis-notes"
                      type="text"
                      placeholder="Optional tactical or selection notes"
                      value={userNotes}
                      onChange={(e) => setUserNotes(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="actual-result-note" className="mb-1.5 block text-xs font-semibold text-[#4A433B]">
                      Final Score / Actual Outcome (Optional)
                    </label>
                    <input
                      id="actual-result-note"
                      type="text"
                      placeholder="e.g. 2-1 Home Win"
                      value={actualResultNote}
                      onChange={(e) => setActualResultNote(e.target.value)}
                      className="min-h-[40px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none"
                    />
                  </div>
                </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: SIDE-BY-SIDE COMPARISON */}
          {activeTab === 'comparison' && (
            <div className="space-y-6">
              {/* Header Banner */}
              <div className="grid grid-cols-3 items-center rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] px-5 py-4 text-[#181A1F]">
                <div>
                  <div className="text-xs font-medium text-[#5E564D]">Home</div>
                  <div className="text-base font-bold text-[#EAB308]">{analysisBundle.homeProfile.team}</div>
                </div>
                <div className="text-center text-xs font-bold text-[#4A433B]">Side-by-Side Metrics</div>
                <div className="text-right">
                  <div className="text-xs font-medium text-[#5E564D]">Away</div>
                  <div className="text-base font-bold text-[#EAB308]">{analysisBundle.awayProfile.team}</div>
                </div>
              </div>

              {/* A. Team Performance */}
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#EAB308]">Team Performance Comparison</h2>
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
                  label="Home/Away Performance"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.homeAwayPerformance ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.homeAwayPerformance ?? 'N/A'}
                />
                <ComparisonRow
                  label="Goals Scored (Avg)"
                  homeVal={analysisBundle.homeProfile.goalsScored}
                  awayVal={analysisBundle.awayProfile.goalsScored}
                />
                <ComparisonRow
                  label="Goals Conceded (Avg)"
                  homeVal={analysisBundle.homeProfile.goalsConceded}
                  awayVal={analysisBundle.awayProfile.goalsConceded}
                  higherIsBetter={false}
                />
                <ComparisonRow
                  label="Points per Game"
                  homeVal={analysisBundle.homeProfile.pointsPerGame}
                  awayVal={analysisBundle.awayProfile.pointsPerGame}
                />
                <ComparisonRow
                  label="League Position"
                  homeVal={analysisBundle.homeProfile.leaguePosition}
                  awayVal={analysisBundle.awayProfile.leaguePosition}
                  higherIsBetter={false}
                />
                <ComparisonRow
                  label="Opponent Strength"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.opponentStrength ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.opponentStrength ?? 'N/A'}
                />
                </div>
              </section>

              {/* B. Attacking Comparison */}
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#EAB308]">Attacking Comparison</h2>
                </div>
                <div className="p-5">
                <ComparisonRow label="xG" homeVal={analysisBundle.homeProfile.xg} awayVal={analysisBundle.awayProfile.xg} />
                <ComparisonRow label="xGOT" homeVal={analysisBundle.homeProfile.xgot} awayVal={analysisBundle.awayProfile.xgot} />
                <ComparisonRow label="Shots" homeVal={analysisBundle.homeProfile.shots} awayVal={analysisBundle.awayProfile.shots} />
                <ComparisonRow label="Shots on Target" homeVal={analysisBundle.homeProfile.shotsOnTarget} awayVal={analysisBundle.awayProfile.shotsOnTarget} />
                <ComparisonRow label="Big Chances Created" homeVal={analysisBundle.homeProfile.bigChancesCreated} awayVal={analysisBundle.awayProfile.bigChancesCreated} />
                <ComparisonRow label="Big Chances Missed" homeVal={analysisBundle.homeProfile.bigChancesMissed} awayVal={analysisBundle.awayProfile.bigChancesMissed} higherIsBetter={false} />
                <ComparisonRow label="Corners For" homeVal={analysisBundle.homeProfile.cornersFor} awayVal={analysisBundle.awayProfile.cornersFor} />
                <ComparisonRow label="1st Half Goals" homeVal={analysisBundle.homeProfile.firstHalfGoals} awayVal={analysisBundle.awayProfile.firstHalfGoals} />
                <ComparisonRow label="2nd Half Goals" homeVal={analysisBundle.homeProfile.secondHalfGoals} awayVal={analysisBundle.awayProfile.secondHalfGoals} />
                </div>
              </section>

              {/* C. Defensive Comparison */}
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#EAB308]">Defensive Comparison</h2>
                </div>
                <div className="p-5">
                <ComparisonRow label="xGA" homeVal={analysisBundle.homeProfile.xga} awayVal={analysisBundle.awayProfile.xga} higherIsBetter={false} />
                <ComparisonRow label="xGOT Against" homeVal={analysisBundle.homeProfile.xgotAgainst} awayVal={analysisBundle.awayProfile.xgotAgainst} higherIsBetter={false} />
                <ComparisonRow label="Shots Against" homeVal={analysisBundle.homeProfile.shotsAgainst} awayVal={analysisBundle.awayProfile.shotsAgainst} higherIsBetter={false} />
                <ComparisonRow label="Shots on Target Against" homeVal={analysisBundle.homeProfile.shotsOnTargetAgainst} awayVal={analysisBundle.awayProfile.shotsOnTargetAgainst} higherIsBetter={false} />
                <ComparisonRow label="1st Half Conceded" homeVal={analysisBundle.homeProfile.firstHalfConceded} awayVal={analysisBundle.awayProfile.firstHalfConceded} higherIsBetter={false} />
                <ComparisonRow label="2nd Half Conceded" homeVal={analysisBundle.homeProfile.secondHalfConceded} awayVal={analysisBundle.awayProfile.secondHalfConceded} higherIsBetter={false} />
                <ComparisonRow label="Clean Sheets" homeVal={analysisBundle.homeProfile.cleanSheets} awayVal={analysisBundle.awayProfile.cleanSheets} />
                <ComparisonRow label="Failed to Score" homeVal={analysisBundle.homeProfile.failedToScore} awayVal={analysisBundle.awayProfile.failedToScore} higherIsBetter={false} />
                <ComparisonRow label="Corners Against" homeVal={analysisBundle.homeProfile.cornersAgainst} awayVal={analysisBundle.awayProfile.cornersAgainst} higherIsBetter={false} />
                <ComparisonRow label="Goalkeeper Save %" homeVal={analysisBundle.homeProfile.gkSavePct} awayVal={analysisBundle.awayProfile.gkSavePct} suffix="%" />
                <ComparisonRow label="Defensive Errors" homeVal={analysisBundle.homeProfile.defensiveErrors} awayVal={analysisBundle.awayProfile.defensiveErrors} higherIsBetter={false} />
                <ComparisonRow label="Cards / Match" homeVal={analysisBundle.homeProfile.cardsPerMatch} awayVal={analysisBundle.awayProfile.cardsPerMatch} higherIsBetter={false} />
                <ComparisonRow label="Over 2.5 Match %" homeVal={analysisBundle.homeProfile.over25Pct} awayVal={analysisBundle.awayProfile.over25Pct} suffix="%" />
                <ComparisonRow label="BTTS Yes %" homeVal={analysisBundle.homeProfile.bttsPct} awayVal={analysisBundle.awayProfile.bttsPct} suffix="%" />
                </div>
              </section>

              {/* D. Tactical Comparison */}
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#EAB308]">Tactical Comparison</h2>
                </div>
                <div className="p-5">
                <ComparisonRow label="PPDA (Lower = Stronger Press)" homeVal={analysisBundle.homeProfile.ppda} awayVal={analysisBundle.awayProfile.ppda} higherIsBetter={false} />
                <ComparisonRow label="Opponent PPDA" homeVal={analysisBundle.homeProfile.opponentPpda} awayVal={analysisBundle.awayProfile.opponentPpda} />
                <ComparisonRow label="Possession %" homeVal={analysisBundle.homeProfile.possessionPct} awayVal={analysisBundle.awayProfile.possessionPct} suffix="%" />
                <ComparisonRow
                  label="Formation"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.formation ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.formation ?? 'N/A'}
                />
                <ComparisonRow label="Set Piece Goals" homeVal={analysisBundle.homeProfile.setPieceGoals} awayVal={analysisBundle.awayProfile.setPieceGoals} />
                </div>
              </section>

              {/* E. Match Information */}
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3">
                  <h2 className="text-sm font-bold text-[#EAB308]">Match Information</h2>
                </div>
                <div className="p-5 space-y-4">
                <ComparisonRow
                  label="Head Coach / Manager"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.coachName ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.coachName ?? 'N/A'}
                />
                <ComparisonRow label="Rest Days" homeVal={analysisBundle.homeProfile.restDays} awayVal={analysisBundle.awayProfile.restDays} />
                <ComparisonRow
                  label="Motivation"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.motivation ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.motivation ?? 'N/A'}
                />
                <ComparisonRow
                  label="Referee"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.referee ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.referee ?? 'N/A'}
                />
                <ComparisonRow
                  label="Weather"
                  homeVal={null}
                  awayVal={null}
                  noBar
                  homeText={analysisBundle.homeProfile.weather ?? 'N/A'}
                  awayText={analysisBundle.awayProfile.weather ?? 'N/A'}
                />

                {/* H2H, Suspended, Substitutions, Injuries, Fixture Congestion, Odds */}
                <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Suspended Players</h3>
                    </div>
                    <div className="p-4">
                    {(() => {
                      const suspended = [
                        ...analysisBundle.homeProfile.suspendedPlayers,
                        ...analysisBundle.awayProfile.suspendedPlayers,
                      ].filter((s) => s.playerName.trim() !== '');
                      if (suspended.length === 0) return <p className="text-xs text-[#5E564D]">N/A</p>;
                      return (
                        <ul className="space-y-1 text-xs text-[#B91C1C]">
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

                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Substitutions (Bench)</h3>
                    </div>
                    <div className="p-4">
                    {(() => {
                      const subs = [
                        ...analysisBundle.homeProfile.substitutions,
                        ...analysisBundle.awayProfile.substitutions,
                      ].filter((s) => s.playerName.trim() !== '');
                      if (subs.length === 0) return <p className="text-xs text-[#5E564D]">N/A</p>;
                      return (
                        <ul className="space-y-1 text-xs text-[#181A1F]">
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

                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Injuries & Availability</h3>
                    </div>
                    <div className="p-4">
                    {analysisBundle.findings.importantMissingPlayers.length === 0 ? (
                      <p className="text-xs text-[#5E564D]">N/A</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[#181A1F]">
                        {analysisBundle.findings.importantMissingPlayers.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Head-to-Head (Last 5)</h3>
                    </div>
                    <div className="p-4">
                    {h2hEntries.length === 0 ? (
                      <p className="text-xs text-[#5E564D]">N/A</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-[#181A1F]">
                        {h2hEntries.map((h, i) => (
                          <li key={i} className="font-mono-num">
                            {h.matchDate || 'No date'} · {h.homeTeam} {h.score || '-'} {h.awayTeam} ({h.matchResult || 'N/A'})
                          </li>
                        ))}
                      </ul>
                    )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Fixture Congestion</h3>
                    </div>
                    <div className="p-4 space-y-1 text-xs text-[#181A1F]">
                      <div>
                        <span className="font-semibold text-[#5E564D]">{analysisBundle.homeProfile.team}: </span>
                        {analysisBundle.homeProfile.fixtureCongestion.length === 0
                          ? 'N/A'
                          : analysisBundle.homeProfile.fixtureCongestion
                              .map((f) => `${f.matchDate} vs ${f.opponent}`)
                              .join(', ')}
                      </div>
                      <div>
                        <span className="font-semibold text-[#5E564D]">{analysisBundle.awayProfile.team}: </span>
                        {analysisBundle.awayProfile.fixtureCongestion.length === 0
                          ? 'N/A'
                          : analysisBundle.awayProfile.fixtureCongestion
                              .map((f) => `${f.matchDate} vs ${f.opponent}`)
                              .join(', ')}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#DECBB5] bg-white">
                    <div className="border-b border-[#EFE4D6] px-4 py-2">
                      <h3 className="text-xs font-bold text-[#EAB308]">Entered Market Odds</h3>
                    </div>
                    <div className="p-4">
                    {(() => {
                      const odds = analysisBundle.homeProfile.marketOdds ?? analysisBundle.awayProfile.marketOdds;
                      if (!odds) return <p className="text-xs text-[#5E564D]">N/A</p>;
                      return (
                        <div className="grid grid-cols-3 gap-2 font-mono-num text-xs font-semibold text-[#181A1F]">
                          <div>1: {fmt(odds.homeWin)}</div>
                          <div>X: {fmt(odds.draw)}</div>
                          <div>2: {fmt(odds.awayWin)}</div>
                          <div>O2.5: {fmt(odds.over25)}</div>
                          <div>U2.5: {fmt(odds.under25)}</div>
                          <div>BTTS Y: {fmt(odds.bttsYes)}</div>
                        </div>
                      );
                    })()}
                    </div>
                  </div>
                </div>

                {/* Confirmed Starting XI */}
                <div className="rounded-xl border border-[#DECBB5] bg-white">
                  <div className="border-b border-[#EFE4D6] px-4 py-2">
                    <h3 className="text-xs font-bold text-[#EAB308]">Confirmed Starting XI</h3>
                  </div>
                  <div className="p-4">
                  {(() => {
                    const xi =
                      analysisBundle.homeProfile.confirmedStartingXI ??
                      analysisBundle.awayProfile.confirmedStartingXI;
                    const homeList = xi?.homePlayers.filter((p) => p.trim() !== '') ?? [];
                    const awayList = xi?.awayPlayers.filter((p) => p.trim() !== '') ?? [];
                    if (homeList.length === 0 && awayList.length === 0) {
                      return <p className="text-xs text-[#5E564D]">N/A</p>;
                    }
                    return (
                      <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                        <div>
                          <div className="font-bold text-[#181A1F]">{analysisBundle.homeProfile.team}</div>
                          <p className="mt-1 text-[#4A433B]">
                            {homeList.length > 0 ? homeList.join(', ') : 'N/A'}
                          </p>
                        </div>
                        <div>
                          <div className="font-bold text-[#181A1F]">{analysisBundle.awayProfile.team}</div>
                          <p className="mt-1 text-[#4A433B]">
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
              <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                <div className="border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
                  <h2 className="text-base font-bold text-[#EAB308]">Structured Match Evaluation</h2>
                </div>
                <div className="p-5 sm:p-6">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-bold text-[#15803D]">Stronger Team Assessment</div>
                    <p className="mt-1.5 text-sm text-[#181A1F]">{analysisBundle.findings.strongerTeam}</p>
                  </div>
                  <div className="rounded-xl border border-[#DECBB5] bg-white p-4">
                    <div className="text-xs font-bold text-[#5E564D]">Underdog / Weaker Side</div>
                    <p className="mt-1.5 text-sm text-[#181A1F]">{analysisBundle.findings.weakerTeam}</p>
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2D0BA] text-xs font-semibold text-[#5E564D]">
                        <th className="py-2.5 pr-3">Dimension</th>
                        <th className="px-3 py-2.5">Edge</th>
                        <th className="pl-3 py-2.5">Analytical Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8D8C5]">
                      {analysisBundle.findings.categorySummaries.map((item) => (
                        <tr key={item.category}>
                          <td className="py-3 pr-3 font-semibold text-[#181A1F] whitespace-nowrap">
                            {item.category}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span
                              className={`text-xs font-bold ${
                                item.edge === 'Insufficient Data'
                                  ? 'text-[#B45309]'
                                  : item.edge === 'Balanced'
                                    ? 'text-[#5E564D]'
                                    : 'text-[#15803D]'
                              }`}
                            >
                              {item.edge === 'Home'
                                ? analysisBundle.homeProfile.team
                                : item.edge === 'Away'
                                  ? analysisBundle.awayProfile.team
                                  : item.edge}
                            </span>
                          </td>
                          <td className="pl-3 py-3 text-[#3B352F]">{item.assessment}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                  <div className="border-b border-[#E2D0BA] px-5 py-3">
                    <h3 className="text-sm font-bold text-[#EAB308]">Statistical Contradictions</h3>
                  </div>
                  <div className="p-5">
                  {analysisBundle.findings.statisticalContradictions.length === 0 ? (
                    <p className="text-sm text-[#5E564D]">No major metric contradictions detected.</p>
                  ) : (
                    <ul className="list-disc space-y-1.5 pl-4 text-sm font-medium text-[#B45309]">
                      {analysisBundle.findings.statisticalContradictions.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  )}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                  <div className="border-b border-[#E2D0BA] px-5 py-3">
                    <h3 className="text-sm font-bold text-[#EAB308]">Potential Risks & Absences</h3>
                  </div>
                  <div className="p-5">
                  {analysisBundle.findings.potentialRisks.length === 0 &&
                  analysisBundle.findings.importantMissingPlayers.length === 0 ? (
                    <p className="text-sm text-[#5E564D]">No specific risks or player absences logged.</p>
                  ) : (
                    <ul className="list-disc space-y-1.5 pl-4 text-sm font-medium text-[#B91C1C]">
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
                <section className="rounded-2xl border border-[#E6D1BA] bg-[#FCEAD7] text-[#181A1F]">
                  <div className="border-b border-[#E2CBB2] px-5 py-3">
                    <h3 className="text-sm font-bold text-[#EAB308]">
                      Missing Information (Reduces Confidence)
                    </h3>
                  </div>
                  <div className="p-5">
                  <ul className="grid grid-cols-1 gap-1.5 text-xs text-[#4A433B] sm:grid-cols-2">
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] p-4 text-[#181A1F]">
                <div className="flex flex-wrap gap-1.5">
                  {marketGroups.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setMarketGroupFilter(grp)}
                      className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        marketGroupFilter === grp
                          ? 'bg-[#181A1F] text-[#F6C945]'
                          : 'border border-[#DECBB5] bg-white text-[#4A433B] hover:bg-[#F3E5D3]'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-medium text-[#5E564D]">
                  Probabilities are statistical estimates only; no market is guaranteed.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredMarkets.map((item) => (
                  <article
                    key={`${item.group}-${item.market}`}
                    className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-[#E2D0BA] px-4 py-3 sm:px-5">
                      <div>
                        <div className="text-xs font-medium text-[#5E564D]">{item.group}</div>
                        <h3 className="mt-0.5 text-base font-bold text-[#EAB308]">{item.market}</h3>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-xl font-bold text-[#15803D]">
                          {item.probability !== null ? `${item.probability}%` : 'Insufficient Data'}
                        </div>
                        <div className="text-xs font-semibold">
                          <span className={confidenceColor(item.confidence)}>
                            {item.confidence} Confidence
                          </span>{' '}
                          <span className="text-[#5E564D]">· {item.dataCompleteness}% Data</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5">
                      {item.probability !== null && (
                        <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-[#16A34A]"
                          style={{ width: `${Math.min(100, Math.max(0, item.probability))}%` }}
                        />
                      </div>
                    )}

                    <p className="mt-3 text-xs text-[#3B352F]">{item.note}</p>

                    {item.supportingStats.length > 0 && (
                      <div className="mt-3 border-t border-[#E2D0BA] pt-2.5 text-xs text-[#3B352F]">
                        <span className="font-semibold text-[#5E564D]">Supporting: </span>
                        {item.supportingStats.join(' · ')}
                      </div>
                    )}

                    {item.riskFactors.length > 0 && (
                      <div className="mt-1.5 text-xs font-medium text-[#B45309]">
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
