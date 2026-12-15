import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowUp, Check, ChevronDown, Copy, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import {
  ABSENCE_STATUS_OPTIONS,
  EPL_TEAMS,
  FORMATIONS,
  getFormationLines,
  SEASONS,
  type EplTeam,
  type TacticalPosGroup,
} from '../constants/teams';
import { EPL_2026_27_ROSTERS } from '../constants/squads2026_27';
import {
  recordManualColumnSaves,
  syncSheetColumnWeeksFromSeeds,
  WEEKLY_DERIVED_SHEET_KEYS,
  type SheetColumnWeeksMap,
} from '../constants/sheetStatus';
import { buildTeamProfile, resolveFixtureFormations } from '../engine/aggregator';
import {
  applyScoreToSplit,
  applySplitToEntry,
  deriveRecentFormFromWeekly,
  deriveTeamPerformanceFromStandings,
  rankTeamsFromStandings,
  readSplitFromEntry,
  revertScoreFromSplit,
} from '../engine/standings';
import type {
  AbsenceStatus,
  FormToken,
  HomeAway,
  MatchRecord,
  NavSection,
  PlayerAbsence,
  StandingSplit,
  StandingSplitKey,
  SubstitutionEntry,
  SuspendedPlayerEntry,
  TeamPointsEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import { ConfirmDialog } from './ConfirmDialog';

export type WorkspaceSection = 'standing' | 'formation' | 'data-entry';

export interface FormationSeedRequest {
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  nonce: number;
}

interface DataEntryViewProps {
  activeSection: WorkspaceSection;
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  formationSeed?: FormationSeedRequest | null;
  onNavigate: (section: NavSection) => void;
  onSaveStanding: (entry: TeamPointsEntry) => Promise<void>;
  onSaveWeeklyMatch: (entry: WeeklyMatchEntry) => Promise<void>;
  onDeleteWeeklyMatch: (id: string) => Promise<void>;
  onSaveRecord: (record: MatchRecord) => Promise<void>;
  onSaveFormationAnalysis?: (record: MatchRecord) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
}

function createEmptyForm(team: EplTeam | '' = ''): MatchRecord {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    season: SEASONS[0],
    team,
    matchDate: '',
    opponent: '',
    homeAway: '',
    matchResult: '',
    last5Matches: ['', '', '', '', ''],
    homeAwayPerformance: '',
    goalsScored: null,
    goalsConceded: null,
    pointsPerGame: null,
    leaguePosition: null,
    opponentStrength: '',
    xg: null,
    npXg: null,
    xgot: null,
    shots: null,
    shotsOnTarget: null,
    bigChancesCreated: null,
    bigChancesMissed: null,
    cornersFor: null,
    firstHalfGoals: null,
    secondHalfGoals: null,
    xga: null,
    xgotAgainst: null,
    shotsAgainst: null,
    shotsOnTargetAgainst: null,
    cleanSheets: null,
    failedToScore: null,
    cornersAgainst: null,
    firstHalfConceded: null,
    secondHalfConceded: null,
    gkSavePct: null,
    gkPsxgGa: null,
    defensiveErrors: null,
    xpts: null,
    cardsPerMatch: null,
    cardsAgainstPerMatch: null,
    bttsPct: null,
    over25Pct: null,
    ppda: null,
    opponentPpda: null,
    possessionPct: null,
    formation: '',
    opponentFormation: '',
    setPieceGoals: null,
    coachName: team ? EPL_2026_27_ROSTERS[team].coach : '',
    opponentCoachName: '',
    headToHead: [],
    injuriesSuspensions: [],
    suspendedPlayers: [],
    substitutions: [],
    confirmedStartingXI: {
      homePlayers: Array.from({ length: 11 }, () => ''),
      awayPlayers: Array.from({ length: 11 }, () => ''),
    },
    restDays: null,
    fixtureCongestion: [],
    referee: '',
    weather: '',
    motivation: '',
    marketOdds: {
      homeWin: null,
      draw: null,
      awayWin: null,
      over25: null,
      under25: null,
      bttsYes: null,
      bttsNo: null,
      doubleChance1X: null,
      doubleChanceX2: null,
      doubleChance12: null,
      cornersOverUnder: null,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function numVal(n: number | null): string {
  return n === null || n === undefined || Number.isNaN(n) ? '' : String(n);
}

function parseNum(raw: string, integerOnly = false): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = integerOnly ? parseInt(trimmed, 10) : parseFloat(trimmed);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return null;
  return parsed;
}

type StandingDraftRow = {
  played: string;
  won: string;
  drawn: string;
  lost: string;
  goalsFor: string;
  goalsAgainst: string;
  gd: string;
  points: string;
};

type StandingNumericField = keyof StandingDraftRow;

function splitToDraft(split: StandingSplit): StandingDraftRow {
  return {
    played: numVal(split.played),
    won: numVal(split.won),
    drawn: numVal(split.drawn),
    lost: numVal(split.lost),
    goalsFor: numVal(split.goalsFor),
    goalsAgainst: numVal(split.goalsAgainst),
    gd: numVal(split.goalDifference),
    points: numVal(split.points),
  };
}

function nextFormToken(token: FormToken): FormToken {
  if (token === '') return 'W';
  if (token === 'W') return 'D';
  if (token === 'D') return 'L';
  return '';
}

type VenuePerfDraft = {
  last5: [FormToken, FormToken, FormToken, FormToken, FormToken];
  goalsScored: number | null;
  goalsConceded: number | null;
  pointsPerGame: number | null;
  leaguePosition: number | null;
};

function emptyVenuePerf(): VenuePerfDraft {
  return {
    last5: ['', '', '', '', ''],
    goalsScored: null,
    goalsConceded: null,
    pointsPerGame: null,
    leaguePosition: null,
  };
}

function deriveVenuePerf(
  team: EplTeam,
  venue: HomeAway,
  standings: TeamPointsEntry[],
  weeklyMatches: WeeklyMatchEntry[],
  records: MatchRecord[]
): VenuePerfDraft {
  const splitKey: StandingSplitKey = venue === 'Home' ? 'home' : 'away';
  const rankedSplit = rankTeamsFromStandings(standings, splitKey);
  const splitRow = rankedSplit.find((r) => r.team === team);

  const venueWeekly = weeklyMatches.filter((wm) => {
    if (wm.team !== team && wm.opponent !== team) return false;
    const homeTeam = wm.homeAway === 'Home' ? wm.team : wm.opponent;
    return venue === 'Home' ? homeTeam === team : homeTeam !== team;
  });

  const venueRecords = records
    .filter((r) => r.team === team && r.homeAway === venue)
    .sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || '') || b.updatedAt.localeCompare(a.updatedAt));

  let last5: [FormToken, FormToken, FormToken, FormToken, FormToken] =
    splitRow?.recentForm ?? ['', '', '', '', ''];
  if (!last5.some((t) => t !== '') && venueWeekly.length > 0) {
    last5 = deriveRecentFormFromWeekly(team, weeklyMatches, venue);
  }
  if (!last5.some((t) => t !== '')) {
    const recForm = venueRecords.find((r) => r.last5Matches.some((t) => t !== ''))?.last5Matches;
    if (recForm) last5 = recForm;
  }

  const avgRecordNum = (getter: (r: MatchRecord) => number | null): number | null => {
    const vals = venueRecords.map(getter).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
    if (vals.length === 0) return null;
    return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
  };

  let goalsScored: number | null = null;
  let goalsConceded: number | null = null;
  let pointsPerGame: number | null = null;

  if (splitRow?.played && splitRow.played > 0) {
    if (splitRow.goalsFor !== null && splitRow.goalsFor !== undefined) {
      goalsScored = Number((splitRow.goalsFor / splitRow.played).toFixed(2));
    }
    if (splitRow.goalsAgainst !== null && splitRow.goalsAgainst !== undefined) {
      goalsConceded = Number((splitRow.goalsAgainst / splitRow.played).toFixed(2));
    }
    if (splitRow.points !== null && splitRow.points !== undefined) {
      pointsPerGame = Number((splitRow.points / splitRow.played).toFixed(2));
    }
  }

  if (goalsScored === null && venueWeekly.length > 0) {
    const sum = venueWeekly.reduce((s, wm) => s + (wm.team === team ? wm.teamGoals : wm.opponentGoals), 0);
    goalsScored = Number((sum / venueWeekly.length).toFixed(2));
  }
  if (goalsConceded === null && venueWeekly.length > 0) {
    const sum = venueWeekly.reduce((s, wm) => s + (wm.team === team ? wm.opponentGoals : wm.teamGoals), 0);
    goalsConceded = Number((sum / venueWeekly.length).toFixed(2));
  }
  if (pointsPerGame === null && venueWeekly.length > 0) {
    const pts = venueWeekly.reduce((s, wm) => {
      const gf = wm.team === team ? wm.teamGoals : wm.opponentGoals;
      const ga = wm.team === team ? wm.opponentGoals : wm.teamGoals;
      return s + (gf > ga ? 3 : gf === ga ? 1 : 0);
    }, 0);
    pointsPerGame = Number((pts / venueWeekly.length).toFixed(2));
  }

  if (goalsScored === null) goalsScored = avgRecordNum((r) => r.goalsScored);
  if (goalsConceded === null) goalsConceded = avgRecordNum((r) => r.goalsConceded);
  if (pointsPerGame === null) {
    pointsPerGame = venueRecords.find((r) => r.pointsPerGame !== null)?.pointsPerGame ?? null;
  }

  const leaguePosition =
    splitRow?.rank ??
    venueRecords.find((r) => r.leaguePosition !== null)?.leaguePosition ??
    null;

  return {
    last5,
    goalsScored,
    goalsConceded,
    pointsPerGame,
    leaguePosition,
  };
}

interface SheetColumnDef {
  key: string;
  label: string;
  bnLabel: string;
  tooltip: string;
  step?: string;
  min?: string;
  max?: string;
  integer?: boolean;
  readOnly?: boolean;
  widthClass: string;
}

const ESSENTIAL_SHEET_COLUMNS: SheetColumnDef[] = [
  { key: 'xg', label: 'xG', bnLabel: 'প্রত্যাশিত গোল', tooltip: 'Expected Goals per match', step: '0.01', min: '0', widthClass: 'w-[64px]' },
  { key: 'xga', label: 'xGA', bnLabel: 'প্রত্যাশিত গোল বিপক্ষে', tooltip: 'Expected Goals Conceded per match', step: '0.01', min: '0', widthClass: 'w-[68px]' },
  { key: 'npXg', label: 'NP-xG', bnLabel: 'পেনাল্টি ছাড়া xG', tooltip: 'Non-Penalty Expected Goals per match', step: '0.01', min: '0', widthClass: 'w-[66px]' },
  { key: 'xgd', label: 'xGD', bnLabel: 'xG ব্যবধান', tooltip: 'Expected Goal Difference (Auto: xG − xGA)', readOnly: true, widthClass: 'w-[60px]' },
  { key: 'xpts', label: 'xPTS', bnLabel: 'প্রত্যাশিত পয়েন্ট', tooltip: 'Expected Points', step: '0.01', min: '0', widthClass: 'w-[64px]' },
  { key: 'shots', label: 'Shots', bnLabel: 'মোট শট / ম্যাচ', tooltip: 'Total Shots per match (Attacking volume)', step: '0.1', min: '0', widthClass: 'w-[60px]' },
  { key: 'shotsOnTarget', label: 'SOT', bnLabel: 'লক্ষ্যে শট / ম্যাচ', tooltip: 'Shots on Target per match (Replaces xGOT)', step: '0.1', min: '0', widthClass: 'w-[58px]' },
  { key: 'shotsOnTargetAgainst', label: 'SOTA', bnLabel: 'বিপক্ষে লক্ষ্যে শট', tooltip: 'Shots on Target Against per match (Defensive exposure)', step: '0.1', min: '0', widthClass: 'w-[60px]' },
  { key: 'bigChancesCreated', label: 'BCC', bnLabel: 'বড় সুযোগ তৈরি', tooltip: 'Big Chances Created per match', step: '0.1', min: '0', widthClass: 'w-[62px]' },
  { key: 'bigChancesMissed', label: 'BCM', bnLabel: 'বড় সুযোগ নষ্ট', tooltip: 'Big Chances Missed per match', step: '0.1', min: '0', widthClass: 'w-[62px]' },
  { key: 'gkSavePct', label: 'Save%', bnLabel: 'গোলকিপার সেভ %', tooltip: 'Goalkeeper Save Percentage (Replaces PSxG-GA)', step: '0.1', min: '0', max: '100', widthClass: 'w-[64px]' },
  { key: 'ppda', label: 'PPDA', bnLabel: 'প্রেসিং তীব্রতা', tooltip: 'Passes Allowed Per Defensive Action', step: '0.1', min: '0', widthClass: 'w-[62px]' },
  { key: 'possessionPct', label: 'Poss%', bnLabel: 'বল দখল %', tooltip: 'Average Possession % (Game control)', step: '0.1', min: '0', max: '100', widthClass: 'w-[62px]' },
  { key: 'setPieceGoals', label: 'SP', bnLabel: 'সেট-পিস গোল', tooltip: 'Set-Piece Goals (Dead-ball & corner threat)', step: '1', min: '0', integer: true, widthClass: 'w-[60px]' },
  { key: 'cornersFor', label: 'Cor', bnLabel: 'কর্নার পক্ষে', tooltip: 'Corners Won per match (Unlocks Corners market)', step: '0.1', min: '0', widthClass: 'w-[58px]' },
  { key: 'cornersAgainst', label: 'CorA', bnLabel: 'কর্নার বিপক্ষে', tooltip: 'Corners Conceded per match (Unlocks Corners market)', step: '0.1', min: '0', widthClass: 'w-[58px]' },
  { key: 'restDays', label: 'Rest', bnLabel: 'বিশ্রামের দিন', tooltip: 'Rest Days / Fixture Congestion', step: '1', min: '0', integer: true, widthClass: 'w-[60px]' },
  { key: 'over25Pct', label: 'O2.5%', bnLabel: '২.৫+ গোল %', tooltip: 'Over 2.5 Goals % (Auto-filled from weekly scores)', step: '0.1', min: '0', max: '100', widthClass: 'w-[62px]' },
  { key: 'bttsPct', label: 'BTTS%', bnLabel: 'উভয় দল গোল %', tooltip: 'Both Teams To Score % (Auto-filled from weekly scores)', step: '0.1', min: '0', max: '100', widthClass: 'w-[64px]' },
  { key: 'cleanSheets', label: 'CS', bnLabel: 'ক্লিন শিট', tooltip: 'Clean Sheets (Auto-filled from weekly scores)', step: '1', min: '0', integer: true, widthClass: 'w-[56px]' },
  { key: 'failedToScore', label: 'FTS', bnLabel: 'গোলহীন ম্যাচ', tooltip: 'Failed to Score matches (Auto-filled from weekly scores)', step: '1', min: '0', integer: true, widthClass: 'w-[58px]' },
];

export const DataEntryView: React.FC<DataEntryViewProps> = ({
  activeSection,
  records,
  standings,
  weeklyMatches,
  formationSeed,
  onNavigate,
  onSaveStanding,
  onSaveWeeklyMatch,
  onDeleteWeeklyMatch,
  onSaveRecord,
  onSaveFormationAnalysis,
  onDeleteRecord,
}) => {
  const formSectionRef = useRef<HTMLFormElement | null>(null);
  const weeklySectionRef = useRef<HTMLElement | null>(null);

  const [form, setForm] = useState<MatchRecord>(() => createEmptyForm(''));
  const [homePerf, setHomePerf] = useState<VenuePerfDraft>(() => emptyVenuePerf());
  const [awayPerf, setAwayPerf] = useState<VenuePerfDraft>(() => emptyVenuePerf());
  const [manualFields, setManualFields] = useState<Set<string>>(() => new Set());
  const manualFieldsRef = useRef<Set<string>>(manualFields);
  manualFieldsRef.current = manualFields;
  const [, setAutoFilledFields] = useState<Set<string>>(() => new Set());
  const [isEditing, setIsEditing] = useState(false);
  const [, setFormationMode] = useState<'preset' | 'custom'>('preset');
  const [sheetDrafts, setSheetDrafts] = useState<Partial<Record<EplTeam, Record<string, string>>>>({});
  const [sheetManualKeys, setSheetManualKeys] = useState<Partial<Record<EplTeam, Set<string>>>>({});
  const [dirtySheetTeams, setDirtySheetTeams] = useState<Set<EplTeam>>(() => new Set());
  const [sheetStatus, setSheetStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingSheet, setSavingSheet] = useState(false);
  const [columnWeeks, setColumnWeeks] = useState<SheetColumnWeeksMap>(() =>
    syncSheetColumnWeeksFromSeeds()
  );
  const [copiedTeam, setCopiedTeam] = useState<EplTeam | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [swapTargetSubId, setSwapTargetSubId] = useState<string | null>(null);

  // Standings controls: Overall | Home | Away, Enter Scores
  const [standingSplit, setStandingSplit] = useState<StandingSplitKey>('overall');
  const [showEnterScores, setShowEnterScores] = useState(false);
  const [scoreHomeTeam, setScoreHomeTeam] = useState<EplTeam | ''>('');
  const [scoreAwayTeam, setScoreAwayTeam] = useState<EplTeam | ''>('');
  const [scoreHomeGoals, setScoreHomeGoals] = useState('');
  const [scoreAwayGoals, setScoreAwayGoals] = useState('');
  const [scoreFeedback, setScoreFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Local draft strings keyed by `${split}:${team}` for smooth editing before sorting on blur/Enter/debounce
  const [draftStandings, setDraftStandings] = useState<Record<string, StandingDraftRow>>({});
  const debounceTimers = useRef<Record<string, number>>({});

  // Weekly Match Record Input state (Home Team 0-0 Away Team + Week 1-38)
  const [weeklyHomeTeam, setWeeklyHomeTeam] = useState<EplTeam | ''>('');
  const [weeklyHomeGoals, setWeeklyHomeGoals] = useState('');
  const [weeklyAwayGoals, setWeeklyAwayGoals] = useState('');
  const [weeklyAwayTeam, setWeeklyAwayTeam] = useState<EplTeam | ''>('');
  const [weeklyWeek, setWeeklyWeek] = useState('');
  const [weeklyFeedback, setWeeklyFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showWeeklyList, setShowWeeklyList] = useState(false);
  const [editingWeeklyMatch, setEditingWeeklyMatch] = useState<WeeklyMatchEntry | null>(null);

  // Sync draft values when standings prop updates from IndexedDB
  useEffect(() => {
    setDraftStandings((prev) => {
      const next: Record<string, StandingDraftRow> = { ...prev };
      const splits: StandingSplitKey[] = ['overall', 'home', 'away'];
      for (const team of EPL_TEAMS) {
        const found = standings.find((s) => s.team === team);
        for (const sp of splits) {
          const splitData = readSplitFromEntry(found, sp);
          next[`${sp}:${team}`] = splitToDraft(splitData);
        }
      }
      return next;
    });
  }, [standings]);

  const lastHandledSeedNonceRef = useRef<number | null>(null);
  useEffect(() => {
    if (!formationSeed || lastHandledSeedNonceRef.current === formationSeed.nonce) return;
    lastHandledSeedNonceRef.current = formationSeed.nonce;
    setStatusMessage(null);

    const status = resolveFixtureFormations(
      formationSeed.homeTeam,
      formationSeed.awayTeam,
      formationSeed.matchDate,
      records
    );

    if (status.sourceRecord) {
      const src = status.sourceRecord;
      if (src.team === formationSeed.homeTeam) {
        setForm({
          ...src,
          opponent: formationSeed.awayTeam,
          homeAway: src.homeAway || 'Home',
          matchDate: formationSeed.matchDate || src.matchDate,
        });
      } else {
        setForm({
          ...src,
          team: formationSeed.homeTeam,
          opponent: formationSeed.awayTeam,
          homeAway: 'Home',
          matchDate: formationSeed.matchDate || src.matchDate,
          formation: src.opponentFormation ?? '',
          opponentFormation: src.formation,
          coachName: src.opponentCoachName || EPL_2026_27_ROSTERS[formationSeed.homeTeam].coach,
          opponentCoachName: src.coachName || EPL_2026_27_ROSTERS[formationSeed.awayTeam].coach,
          confirmedStartingXI: {
            homePlayers: src.confirmedStartingXI?.awayPlayers ?? Array.from({ length: 11 }, () => ''),
            awayPlayers: src.confirmedStartingXI?.homePlayers ?? Array.from({ length: 11 }, () => ''),
          },
        });
      }
      setManualFields(new Set(['formation']));
      setIsEditing(true);
      return;
    }

    const base = createEmptyForm(formationSeed.homeTeam);
    setForm({
      ...base,
      team: formationSeed.homeTeam,
      opponent: formationSeed.awayTeam,
      homeAway: 'Home',
      matchDate: formationSeed.matchDate || new Date().toISOString().slice(0, 10),
      coachName: EPL_2026_27_ROSTERS[formationSeed.homeTeam].coach,
      opponentCoachName: EPL_2026_27_ROSTERS[formationSeed.awayTeam].coach,
      formation: '',
      opponentFormation: '',
    });
    setManualFields(new Set(['formation']));
    setIsEditing(false);
  }, [formationSeed, records]);

  const standingsMap = useMemo(() => {
    const map = new Map<EplTeam, TeamPointsEntry>();
    for (const entry of standings) {
      map.set(entry.team, entry);
    }
    return map;
  }, [standings]);

  const weekMatchCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const wm of weeklyMatches) {
      counts.set(wm.week, (counts.get(wm.week) ?? 0) + 1);
    }
    return counts;
  }, [weeklyMatches]);

  const groupedWeeklyMatches = useMemo(() => {
    const groups = new Map<number, WeeklyMatchEntry[]>();
    for (const wm of weeklyMatches) {
      const list = groups.get(wm.week) ?? [];
      list.push(wm);
      groups.set(wm.week, list);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0] - a[0]);
  }, [weeklyMatches]);

  const usedTeamsInSelectedWeek = useMemo(() => {
    const set = new Set<EplTeam>();
    const w = parseInt(weeklyWeek, 10);
    if (Number.isNaN(w)) return set;
    for (const wm of weeklyMatches) {
      if (editingWeeklyMatch && wm.id === editingWeeklyMatch.id) continue;
      if (wm.week === w) {
        set.add(wm.team);
        set.add(wm.opponent);
      }
    }
    return set;
  }, [weeklyMatches, weeklyWeek, editingWeeklyMatch]);

  useEffect(() => {
    if (!weeklyWeek) return;
    const w = parseInt(weeklyWeek, 10);
    if (editingWeeklyMatch && editingWeeklyMatch.week === w) return;
    if (!Number.isNaN(w) && (weekMatchCounts.get(w) ?? 0) >= 10) {
      setWeeklyWeek('');
    }
  }, [weekMatchCounts, weeklyWeek, editingWeeklyMatch]);

  useEffect(() => {
    if (weeklyHomeTeam && usedTeamsInSelectedWeek.has(weeklyHomeTeam)) {
      setWeeklyHomeTeam('');
    }
    if (weeklyAwayTeam && usedTeamsInSelectedWeek.has(weeklyAwayTeam)) {
      setWeeklyAwayTeam('');
    }
  }, [usedTeamsInSelectedWeek, weeklyHomeTeam, weeklyAwayTeam]);

  // Auto-fill Home/Away Performance and available team stats from existing app data
  useEffect(() => {
    if (!form.team) {
      setHomePerf(emptyVenuePerf());
      setAwayPerf(emptyVenuePerf());
      setAutoFilledFields(new Set());
      return;
    }

    const selectedTeam: EplTeam = form.team;
    const derivedHome = deriveVenuePerf(selectedTeam, 'Home', standings, weeklyMatches, records);
    const derivedAway = deriveVenuePerf(form.team, 'Away', standings, weeklyMatches, records);
    const manual = manualFieldsRef.current;

    const autoSet = new Set<string>(['team']);
    const markAuto = (key: string, val: unknown) => {
      if (!manual.has(key) && val !== null && val !== undefined && val !== '') {
        autoSet.add(key);
      }
    };

    derivedHome.last5.forEach((tok, idx) => markAuto(`homePerf.last5.${idx}`, tok));
    markAuto('homePerf.goalsScored', derivedHome.goalsScored);
    markAuto('homePerf.goalsConceded', derivedHome.goalsConceded);
    markAuto('homePerf.pointsPerGame', derivedHome.pointsPerGame);
    markAuto('homePerf.leaguePosition', derivedHome.leaguePosition);

    derivedAway.last5.forEach((tok, idx) => markAuto(`awayPerf.last5.${idx}`, tok));
    markAuto('awayPerf.goalsScored', derivedAway.goalsScored);
    markAuto('awayPerf.goalsConceded', derivedAway.goalsConceded);
    markAuto('awayPerf.pointsPerGame', derivedAway.pointsPerGame);
    markAuto('awayPerf.leaguePosition', derivedAway.leaguePosition);

    setHomePerf((prev) => ({
      last5: [
        manual.has('homePerf.last5.0') ? prev.last5[0] : derivedHome.last5[0],
        manual.has('homePerf.last5.1') ? prev.last5[1] : derivedHome.last5[1],
        manual.has('homePerf.last5.2') ? prev.last5[2] : derivedHome.last5[2],
        manual.has('homePerf.last5.3') ? prev.last5[3] : derivedHome.last5[3],
        manual.has('homePerf.last5.4') ? prev.last5[4] : derivedHome.last5[4],
      ],
      goalsScored: manual.has('homePerf.goalsScored') ? prev.goalsScored : derivedHome.goalsScored,
      goalsConceded: manual.has('homePerf.goalsConceded') ? prev.goalsConceded : derivedHome.goalsConceded,
      pointsPerGame: manual.has('homePerf.pointsPerGame') ? prev.pointsPerGame : derivedHome.pointsPerGame,
      leaguePosition: manual.has('homePerf.leaguePosition') ? prev.leaguePosition : derivedHome.leaguePosition,
    }));

    setAwayPerf((prev) => ({
      last5: [
        manual.has('awayPerf.last5.0') ? prev.last5[0] : derivedAway.last5[0],
        manual.has('awayPerf.last5.1') ? prev.last5[1] : derivedAway.last5[1],
        manual.has('awayPerf.last5.2') ? prev.last5[2] : derivedAway.last5[2],
        manual.has('awayPerf.last5.3') ? prev.last5[3] : derivedAway.last5[3],
        manual.has('awayPerf.last5.4') ? prev.last5[4] : derivedAway.last5[4],
      ],
      goalsScored: manual.has('awayPerf.goalsScored') ? prev.goalsScored : derivedAway.goalsScored,
      goalsConceded: manual.has('awayPerf.goalsConceded') ? prev.goalsConceded : derivedAway.goalsConceded,
      pointsPerGame: manual.has('awayPerf.pointsPerGame') ? prev.pointsPerGame : derivedAway.pointsPerGame,
      leaguePosition: manual.has('awayPerf.leaguePosition') ? prev.leaguePosition : derivedAway.leaguePosition,
    }));

    if (isEditing) {
      setAutoFilledFields(autoSet);
      return;
    }

    const activeVenue: HomeAway = form.homeAway === 'Away' ? 'Away' : 'Home';
    const derived = deriveTeamPerformanceFromStandings(
      form.team,
      form.opponent,
      activeVenue,
      standings,
      weeklyMatches
    );
    const profile = buildTeamProfile(
      form.team,
      activeVenue,
      '',
      form.opponent || form.team,
      records,
      standings,
      weeklyMatches
    );

    const teamWeekly = weeklyMatches.filter((wm) => wm.team === form.team || wm.opponent === form.team);
    const weeklyCleanSheets =
      teamWeekly.length > 0
        ? teamWeekly.filter((wm) => (wm.team === form.team ? wm.opponentGoals === 0 : wm.teamGoals === 0)).length
        : null;
    const weeklyFailedToScore =
      teamWeekly.length > 0
        ? teamWeekly.filter((wm) => (wm.team === form.team ? wm.teamGoals === 0 : wm.opponentGoals === 0)).length
        : null;

    const teamStanding = standings.find((s) => s.team === selectedTeam);
    const standingPlayed = teamStanding?.played ?? null;
    const standingCleanSheets =
      standingPlayed !== null && standingPlayed > 0 && teamStanding?.goalsAgainst === 0
        ? standingPlayed
        : null;
    const standingFailedToScore =
      standingPlayed !== null && standingPlayed > 0 && teamStanding?.goalsFor === 0
        ? standingPlayed
        : null;

    const teamOwnRecords = records
      .filter((r) => r.team === selectedTeam)
      .sort((a, b) => (b.matchDate || '').localeCompare(a.matchDate || '') || b.updatedAt.localeCompare(a.updatedAt));
    const savedOppFormation =
      records.find((r) => r.opponent === selectedTeam && r.opponentFormation?.trim())?.opponentFormation?.trim() ?? '';
    const savedH2H =
      teamOwnRecords.find((r) => r.headToHead && r.headToHead.length > 0)?.headToHead ?? [];

    const activeSplit = activeVenue === 'Away' ? derivedAway : derivedHome;

    const resolvedCleanSheets = profile.cleanSheets ?? weeklyCleanSheets ?? standingCleanSheets;
    const resolvedFailedToScore = profile.failedToScore ?? weeklyFailedToScore ?? standingFailedToScore;
    const resolvedFormation = profile.formation || savedOppFormation || '';
    const resolvedCoachName = profile.coachName || EPL_2026_27_ROSTERS[selectedTeam].coach;
    const resolvedOppCoachName = form.opponent
      ? EPL_2026_27_ROSTERS[form.opponent].coach
      : '';

    markAuto('xg', profile.xg);
    markAuto('xgot', profile.xgot);
    markAuto('shots', profile.shots);
    markAuto('shotsOnTarget', profile.shotsOnTarget);
    markAuto('bigChancesCreated', profile.bigChancesCreated);
    markAuto('bigChancesMissed', profile.bigChancesMissed);
    markAuto('cornersFor', profile.cornersFor);
    markAuto('firstHalfGoals', profile.firstHalfGoals);
    markAuto('secondHalfGoals', profile.secondHalfGoals);
    markAuto('xga', profile.xga);
    markAuto('xgotAgainst', profile.xgotAgainst);
    markAuto('shotsAgainst', profile.shotsAgainst);
    markAuto('shotsOnTargetAgainst', profile.shotsOnTargetAgainst);
    markAuto('cleanSheets', resolvedCleanSheets);
    markAuto('failedToScore', resolvedFailedToScore);
    markAuto('cornersAgainst', profile.cornersAgainst);
    markAuto('firstHalfConceded', profile.firstHalfConceded);
    markAuto('secondHalfConceded', profile.secondHalfConceded);
    markAuto('gkSavePct', profile.gkSavePct);
    markAuto('defensiveErrors', profile.defensiveErrors);
    markAuto('cardsPerMatch', profile.cardsPerMatch);
    markAuto('cardsAgainstPerMatch', profile.cardsAgainstPerMatch);
    markAuto('bttsPct', profile.bttsPct);
    markAuto('over25Pct', profile.over25Pct);
    markAuto('ppda', profile.ppda);
    markAuto('opponentPpda', profile.opponentPpda);
    markAuto('possessionPct', profile.possessionPct);
    markAuto('formation', resolvedFormation);
    markAuto('setPieceGoals', profile.setPieceGoals);
    markAuto('restDays', profile.restDays);
    markAuto('referee', profile.referee ?? '');
    markAuto('weather', profile.weather ?? '');
    markAuto('motivation', profile.motivation ?? '');
    markAuto('coachName', resolvedCoachName);
    markAuto('opponentCoachName', resolvedOppCoachName);
    markAuto('marketOdds.homeWin', profile.marketOdds?.homeWin ?? null);
    markAuto('marketOdds.draw', profile.marketOdds?.draw ?? null);
    markAuto('marketOdds.awayWin', profile.marketOdds?.awayWin ?? null);
    markAuto('marketOdds.over25', profile.marketOdds?.over25 ?? null);
    markAuto('marketOdds.under25', profile.marketOdds?.under25 ?? null);
    markAuto('marketOdds.bttsYes', profile.marketOdds?.bttsYes ?? null);
    markAuto('marketOdds.bttsNo', profile.marketOdds?.bttsNo ?? null);
    markAuto('marketOdds.doubleChance1X', profile.marketOdds?.doubleChance1X ?? null);
    markAuto('marketOdds.doubleChanceX2', profile.marketOdds?.doubleChanceX2 ?? null);
    markAuto('marketOdds.doubleChance12', profile.marketOdds?.doubleChance12 ?? null);
    markAuto('marketOdds.cornersOverUnder', profile.marketOdds?.cornersOverUnder ?? null);

    setAutoFilledFields(autoSet);

    setForm((prev) => {
      if (prev.team !== selectedTeam) return prev;
      return {
        ...prev,
        last5Matches: activeSplit.last5,
        homeAwayPerformance: prev.homeAway || activeVenue,
        goalsScored: activeSplit.goalsScored,
        goalsConceded: activeSplit.goalsConceded,
        pointsPerGame: activeSplit.pointsPerGame,
        leaguePosition: activeSplit.leaguePosition ?? derived.leaguePosition,
        xg: manual.has('xg') ? prev.xg : profile.xg,
        xgot: manual.has('xgot') ? prev.xgot : profile.xgot,
        shots: manual.has('shots') ? prev.shots : profile.shots,
        shotsOnTarget: manual.has('shotsOnTarget') ? prev.shotsOnTarget : profile.shotsOnTarget,
        bigChancesCreated: manual.has('bigChancesCreated') ? prev.bigChancesCreated : profile.bigChancesCreated,
        bigChancesMissed: manual.has('bigChancesMissed') ? prev.bigChancesMissed : profile.bigChancesMissed,
        cornersFor: manual.has('cornersFor') ? prev.cornersFor : profile.cornersFor,
        firstHalfGoals: manual.has('firstHalfGoals') ? prev.firstHalfGoals : profile.firstHalfGoals,
        secondHalfGoals: manual.has('secondHalfGoals') ? prev.secondHalfGoals : profile.secondHalfGoals,
        xga: manual.has('xga') ? prev.xga : profile.xga,
        xgotAgainst: manual.has('xgotAgainst') ? prev.xgotAgainst : profile.xgotAgainst,
        shotsAgainst: manual.has('shotsAgainst') ? prev.shotsAgainst : profile.shotsAgainst,
        shotsOnTargetAgainst: manual.has('shotsOnTargetAgainst')
          ? prev.shotsOnTargetAgainst ?? null
          : profile.shotsOnTargetAgainst,
        cleanSheets: manual.has('cleanSheets') ? prev.cleanSheets : resolvedCleanSheets,
        failedToScore: manual.has('failedToScore') ? prev.failedToScore : resolvedFailedToScore,
        cornersAgainst: manual.has('cornersAgainst') ? prev.cornersAgainst : profile.cornersAgainst,
        firstHalfConceded: manual.has('firstHalfConceded')
          ? prev.firstHalfConceded ?? null
          : profile.firstHalfConceded,
        secondHalfConceded: manual.has('secondHalfConceded')
          ? prev.secondHalfConceded ?? null
          : profile.secondHalfConceded,
        gkSavePct: manual.has('gkSavePct') ? prev.gkSavePct : profile.gkSavePct,
        defensiveErrors: manual.has('defensiveErrors') ? prev.defensiveErrors : profile.defensiveErrors,
        cardsPerMatch: manual.has('cardsPerMatch')
          ? prev.cardsPerMatch ?? null
          : profile.cardsPerMatch,
        cardsAgainstPerMatch: manual.has('cardsAgainstPerMatch')
          ? prev.cardsAgainstPerMatch ?? null
          : profile.cardsAgainstPerMatch,
        bttsPct: manual.has('bttsPct') ? prev.bttsPct ?? null : profile.bttsPct,
        over25Pct: manual.has('over25Pct') ? prev.over25Pct ?? null : profile.over25Pct,
        ppda: manual.has('ppda') ? prev.ppda : profile.ppda,
        opponentPpda: manual.has('opponentPpda') ? prev.opponentPpda : profile.opponentPpda,
        possessionPct: manual.has('possessionPct') ? prev.possessionPct : profile.possessionPct,
        formation: manual.has('formation')
          ? prev.formation
          : prev.formation || resolvedFormation,
        setPieceGoals: manual.has('setPieceGoals') ? prev.setPieceGoals : profile.setPieceGoals,
        restDays: manual.has('restDays') ? prev.restDays : profile.restDays,
        referee: manual.has('referee') ? prev.referee : profile.referee ?? '',
        weather: manual.has('weather') ? prev.weather : profile.weather ?? '',
        motivation: manual.has('motivation') ? prev.motivation : profile.motivation ?? '',
        coachName: manual.has('coachName') ? prev.coachName : resolvedCoachName,
        opponentCoachName: manual.has('opponentCoachName')
          ? prev.opponentCoachName
          : prev.opponent
            ? prev.opponentCoachName || resolvedOppCoachName
            : prev.opponentCoachName,
        marketOdds: {
          homeWin: manual.has('marketOdds.homeWin') ? prev.marketOdds.homeWin : profile.marketOdds?.homeWin ?? null,
          draw: manual.has('marketOdds.draw') ? prev.marketOdds.draw : profile.marketOdds?.draw ?? null,
          awayWin: manual.has('marketOdds.awayWin') ? prev.marketOdds.awayWin : profile.marketOdds?.awayWin ?? null,
          over25: manual.has('marketOdds.over25') ? prev.marketOdds.over25 : profile.marketOdds?.over25 ?? null,
          under25: manual.has('marketOdds.under25') ? prev.marketOdds.under25 : profile.marketOdds?.under25 ?? null,
          bttsYes: manual.has('marketOdds.bttsYes') ? prev.marketOdds.bttsYes : profile.marketOdds?.bttsYes ?? null,
          bttsNo: manual.has('marketOdds.bttsNo') ? prev.marketOdds.bttsNo : profile.marketOdds?.bttsNo ?? null,
          doubleChance1X: manual.has('marketOdds.doubleChance1X')
            ? prev.marketOdds.doubleChance1X
            : profile.marketOdds?.doubleChance1X ?? null,
          doubleChanceX2: manual.has('marketOdds.doubleChanceX2')
            ? prev.marketOdds.doubleChanceX2
            : profile.marketOdds?.doubleChanceX2 ?? null,
          doubleChance12: manual.has('marketOdds.doubleChance12')
            ? prev.marketOdds.doubleChance12
            : profile.marketOdds?.doubleChance12 ?? null,
          cornersOverUnder: manual.has('marketOdds.cornersOverUnder')
            ? prev.marketOdds.cornersOverUnder
            : profile.marketOdds?.cornersOverUnder ?? null,
        },
        headToHead: manual.has('headToHead')
          ? prev.headToHead
          : prev.opponent && profile.headToHead.length > 0
            ? profile.headToHead
            : savedH2H.length > 0
              ? savedH2H
              : prev.headToHead,
      };
    });
  }, [isEditing, form.team, form.opponent, form.homeAway, standings, weeklyMatches, records]);

  // Dynamic sorted 20-team list for the active split (Overall / Home / Away)
  const rankedTeams = useMemo(
    () => rankTeamsFromStandings(standings, standingSplit, records, weeklyMatches),
    [standings, standingSplit, records, weeklyMatches]
  );

  const commitTeamStanding = async (
    team: EplTeam,
    splitKey: StandingSplitKey,
    override?: StandingDraftRow,
    formOverride?: [FormToken, FormToken, FormToken, FormToken, FormToken]
  ) => {
    const existing = standingsMap.get(team);
    const currentSplit = readSplitFromEntry(existing, splitKey);
    const draftKey = `${splitKey}:${team}`;
    const current = override ?? draftStandings[draftKey] ?? splitToDraft(currentSplit);

    const nextSplit: StandingSplit = {
      played: parseNum(current.played, true),
      won: parseNum(current.won, true),
      drawn: parseNum(current.drawn, true),
      lost: parseNum(current.lost, true),
      goalsFor: parseNum(current.goalsFor, true),
      goalsAgainst: parseNum(current.goalsAgainst, true),
      goalDifference: parseNum(current.gd, true),
      points: parseNum(current.points, true),
      recentForm: formOverride ?? currentSplit.recentForm,
    };

    const entry = applySplitToEntry(existing, team, splitKey, nextSplit);
    await onSaveStanding(entry);
  };

  const handleStandingChange = (
    team: EplTeam,
    field: StandingNumericField,
    value: string
  ) => {
    const draftKey = `${standingSplit}:${team}`;
    const currentSplit = readSplitFromEntry(standingsMap.get(team), standingSplit);
    const updatedDraft: StandingDraftRow = {
      ...(draftStandings[draftKey] ?? splitToDraft(currentSplit)),
      [field]: value,
    };

    // Auto-calculate GD when GF and GA are entered
    if (field === 'goalsFor' || field === 'goalsAgainst') {
      const gf = parseNum(updatedDraft.goalsFor, true);
      const ga = parseNum(updatedDraft.goalsAgainst, true);
      if (gf !== null && ga !== null) {
        updatedDraft.gd = String(gf - ga);
      }
    }

    // Auto-calculate MP and PTS when W, D, and L are all entered
    if (field === 'won' || field === 'drawn' || field === 'lost') {
      const w = parseNum(updatedDraft.won, true);
      const d = parseNum(updatedDraft.drawn, true);
      const l = parseNum(updatedDraft.lost, true);
      if (w !== null && d !== null && l !== null) {
        updatedDraft.played = String(w + d + l);
        updatedDraft.points = String(w * 3 + d);
      }
    }

    setDraftStandings((prev) => ({
      ...prev,
      [draftKey]: updatedDraft,
    }));

    if (debounceTimers.current[draftKey]) {
      window.clearTimeout(debounceTimers.current[draftKey]);
    }
    const activeSplit = standingSplit;
    debounceTimers.current[draftKey] = window.setTimeout(() => {
      void commitTeamStanding(team, activeSplit, updatedDraft);
    }, 900);
  };

  const handleStandingBlurOrEnter = (team: EplTeam) => {
    const draftKey = `${standingSplit}:${team}`;
    if (debounceTimers.current[draftKey]) {
      window.clearTimeout(debounceTimers.current[draftKey]);
    }
    void commitTeamStanding(team, standingSplit);
  };

  const handleCycleFormBadge = (team: EplTeam, idx: number) => {
    const existing = standingsMap.get(team);
    const currentSplit = readSplitFromEntry(existing, standingSplit);
    const nextForm: [FormToken, FormToken, FormToken, FormToken, FormToken] = [
      ...currentSplit.recentForm,
    ];
    nextForm[idx] = nextFormToken(nextForm[idx]);
    void commitTeamStanding(team, standingSplit, undefined, nextForm);
  };

  const handleApplyMatchScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setScoreFeedback(null);

    if (!scoreHomeTeam || !scoreAwayTeam) {
      setScoreFeedback({ type: 'error', text: 'Select both Home Team and Away Team.' });
      return;
    }
    if (scoreHomeTeam === scoreAwayTeam) {
      setScoreFeedback({ type: 'error', text: 'Home Team and Away Team must be different.' });
      return;
    }

    const hg = parseNum(scoreHomeGoals, true);
    const ag = parseNum(scoreAwayGoals, true);
    if (hg === null || ag === null || hg < 0 || ag < 0) {
      setScoreFeedback({ type: 'error', text: 'Enter valid non-negative goals for both teams.' });
      return;
    }

    const homeExisting = standingsMap.get(scoreHomeTeam);
    const awayExisting = standingsMap.get(scoreAwayTeam);

    let updatedHome = applySplitToEntry(
      homeExisting,
      scoreHomeTeam,
      'overall',
      applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), hg, ag)
    );
    updatedHome = applySplitToEntry(
      updatedHome,
      scoreHomeTeam,
      'home',
      applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), hg, ag)
    );

    let updatedAway = applySplitToEntry(
      awayExisting,
      scoreAwayTeam,
      'overall',
      applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), ag, hg)
    );
    updatedAway = applySplitToEntry(
      updatedAway,
      scoreAwayTeam,
      'away',
      applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), ag, hg)
    );

    await onSaveStanding(updatedHome);
    await onSaveStanding(updatedAway);

    setScoreFeedback({
      type: 'success',
      text: `Updated standings: ${scoreHomeTeam} ${hg}–${ag} ${scoreAwayTeam}`,
    });
    setScoreHomeGoals('');
    setScoreAwayGoals('');
  };

  const handleSelectTeamFromTable = (team: EplTeam, _rank: number | null) => {
    setStatusMessage(null);
    setManualFields(new Set());
    setForm((prev) => ({
      ...createEmptyForm(team),
      opponent: prev.opponent === team ? '' : prev.opponent,
      opponentCoachName: prev.opponent === team ? '' : prev.opponentCoachName,
    }));
    onNavigate('data-entry');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearWeeklyMatch = () => {
    setEditingWeeklyMatch(null);
    setWeeklyHomeTeam('');
    setWeeklyHomeGoals('');
    setWeeklyAwayGoals('');
    setWeeklyAwayTeam('');
    setWeeklyWeek('');
    setWeeklyFeedback(null);
  };

  const handleEditWeeklyMatch = (wm: WeeklyMatchEntry) => {
    const displayHome = wm.homeAway === 'Home' ? wm.team : wm.opponent;
    const displayAway = wm.homeAway === 'Home' ? wm.opponent : wm.team;
    const displayHg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
    const displayAg = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;

    setEditingWeeklyMatch(wm);
    setWeeklyWeek(String(wm.week));
    setWeeklyHomeTeam(displayHome);
    setWeeklyAwayTeam(displayAway);
    setWeeklyHomeGoals(String(displayHg));
    setWeeklyAwayGoals(String(displayAg));
    setWeeklyFeedback(null);
    weeklySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeleteWeeklyScore = async (wm: WeeklyMatchEntry) => {
    const displayHome = wm.homeAway === 'Home' ? wm.team : wm.opponent;
    const displayAway = wm.homeAway === 'Home' ? wm.opponent : wm.team;
    const displayHg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
    const displayAg = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;

    if (editingWeeklyMatch?.id === wm.id) {
      handleClearWeeklyMatch();
    }

    await onDeleteWeeklyMatch(wm.id);
    setWeeklyFeedback({
      type: 'success',
      text: `Removed Week ${wm.week}: ${displayHome} ${displayHg}–${displayAg} ${displayAway} from Saved Match Records (Standing preserved).`,
    });
  };

  const handleSaveWeeklyScore = async (e: React.FormEvent) => {
    e.preventDefault();
    setWeeklyFeedback(null);

    const parsedWeek = parseNum(weeklyWeek, true);
    if (parsedWeek === null || parsedWeek < 1 || parsedWeek > 38) {
      setWeeklyFeedback({ type: 'error', text: 'Select a valid Week (1–38) before entering a match.' });
      return;
    }
    const currentWeekCount = weekMatchCounts.get(parsedWeek) ?? 0;
    const effectiveWeekCount =
      editingWeeklyMatch && editingWeeklyMatch.week === parsedWeek
        ? Math.max(0, currentWeekCount - 1)
        : currentWeekCount;
    if (effectiveWeekCount >= 10) {
      setWeeklyWeek('');
      setWeeklyFeedback({
        type: 'error',
        text: `Week ${parsedWeek} already has 10/10 matches entered. Select another Week.`,
      });
      return;
    }
    if (!weeklyHomeTeam || !weeklyAwayTeam) {
      setWeeklyFeedback({ type: 'error', text: 'Select both Home Team and Away Team.' });
      return;
    }
    if (weeklyHomeTeam === weeklyAwayTeam) {
      setWeeklyFeedback({ type: 'error', text: 'Home Team and Away Team cannot be the same club.' });
      return;
    }
    if (usedTeamsInSelectedWeek.has(weeklyHomeTeam) || usedTeamsInSelectedWeek.has(weeklyAwayTeam)) {
      setWeeklyFeedback({
        type: 'error',
        text: `One or both teams already have a match saved in Week ${parsedWeek}.`,
      });
      return;
    }

    const hg = parseNum(weeklyHomeGoals, true);
    const ag = parseNum(weeklyAwayGoals, true);
    if (hg === null || ag === null || hg < 0 || ag < 0) {
      setWeeklyFeedback({ type: 'error', text: 'Enter valid scores (0 or higher) for both teams.' });
      return;
    }

    const homeTeam = weeklyHomeTeam;
    const awayTeam = weeklyAwayTeam;

    const weeklyEntry: WeeklyMatchEntry = {
      id: editingWeeklyMatch
        ? editingWeeklyMatch.id
        : crypto.randomUUID
          ? crypto.randomUUID()
          : `wk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      week: parsedWeek,
      team: homeTeam,
      opponent: awayTeam,
      homeAway: 'Home',
      teamGoals: hg,
      opponentGoals: ag,
      createdAt: editingWeeklyMatch ? editingWeeklyMatch.createdAt : new Date().toISOString(),
    };

    if (editingWeeklyMatch) {
      const nextWeeklyList = weeklyMatches.map((m) =>
        m.id === editingWeeklyMatch.id ? weeklyEntry : m
      );
      const workingMap = new Map<EplTeam, TeamPointsEntry>();
      const getEntry = (t: EplTeam) => workingMap.get(t) ?? standingsMap.get(t);

      const oldHome =
        editingWeeklyMatch.homeAway === 'Home'
          ? editingWeeklyMatch.team
          : editingWeeklyMatch.opponent;
      const oldAway =
        editingWeeklyMatch.homeAway === 'Home'
          ? editingWeeklyMatch.opponent
          : editingWeeklyMatch.team;
      const oldHg =
        editingWeeklyMatch.homeAway === 'Home'
          ? editingWeeklyMatch.teamGoals
          : editingWeeklyMatch.opponentGoals;
      const oldAg =
        editingWeeklyMatch.homeAway === 'Home'
          ? editingWeeklyMatch.opponentGoals
          : editingWeeklyMatch.teamGoals;

      // 1. Revert previous match impact from old teams
      const oldHomeEntry = getEntry(oldHome);
      if (oldHomeEntry) {
        let reverted = applySplitToEntry(
          oldHomeEntry,
          oldHome,
          'overall',
          revertScoreFromSplit(readSplitFromEntry(oldHomeEntry, 'overall'), oldHg, oldAg)
        );
        reverted = applySplitToEntry(
          reverted,
          oldHome,
          'home',
          revertScoreFromSplit(readSplitFromEntry(reverted, 'home'), oldHg, oldAg)
        );
        workingMap.set(oldHome, reverted);
      }

      const oldAwayEntry = getEntry(oldAway);
      if (oldAwayEntry) {
        let reverted = applySplitToEntry(
          oldAwayEntry,
          oldAway,
          'overall',
          revertScoreFromSplit(readSplitFromEntry(oldAwayEntry, 'overall'), oldAg, oldHg)
        );
        reverted = applySplitToEntry(
          reverted,
          oldAway,
          'away',
          revertScoreFromSplit(readSplitFromEntry(reverted, 'away'), oldAg, oldHg)
        );
        workingMap.set(oldAway, reverted);
      }

      // 2. Apply updated match impact to current teams
      const curHomeEntry = getEntry(homeTeam);
      let updatedHome = applySplitToEntry(
        curHomeEntry,
        homeTeam,
        'overall',
        applyScoreToSplit(readSplitFromEntry(curHomeEntry, 'overall'), hg, ag)
      );
      updatedHome = applySplitToEntry(
        updatedHome,
        homeTeam,
        'home',
        applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), hg, ag)
      );
      workingMap.set(homeTeam, updatedHome);

      const curAwayEntry = getEntry(awayTeam);
      let updatedAway = applySplitToEntry(
        curAwayEntry,
        awayTeam,
        'overall',
        applyScoreToSplit(readSplitFromEntry(curAwayEntry, 'overall'), ag, hg)
      );
      updatedAway = applySplitToEntry(
        updatedAway,
        awayTeam,
        'away',
        applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), ag, hg)
      );
      workingMap.set(awayTeam, updatedAway);

      // 3. Re-sync chronological Last 5 form for affected teams when weekly history covers their form
      for (const [teamKey, entry] of workingMap.entries()) {
        let synced = entry;
        const splits: Array<{ key: StandingSplitKey; venue?: HomeAway }> = [
          { key: 'overall', venue: undefined },
          { key: 'home', venue: 'Home' },
          { key: 'away', venue: 'Away' },
        ];
        for (const { key, venue } of splits) {
          const sp = readSplitFromEntry(synced, key);
          const derived = deriveRecentFormFromWeekly(teamKey, nextWeeklyList, venue);
          const derivedCount = derived.filter((t) => t !== '').length;
          if (derivedCount >= Math.min(5, sp.played ?? 0)) {
            synced = applySplitToEntry(synced, teamKey, key, {
              ...sp,
              recentForm: derived,
            });
          }
        }
        await onSaveStanding(synced);
      }

      await onSaveWeeklyMatch(weeklyEntry);
      setEditingWeeklyMatch(null);
      setWeeklyFeedback({
        type: 'success',
        text: `Updated Week ${parsedWeek}: ${homeTeam} (H) ${hg}–${ag} ${awayTeam} (A) & Standings synced.`,
      });
      setWeeklyHomeTeam('');
      setWeeklyHomeGoals('');
      setWeeklyAwayGoals('');
      setWeeklyAwayTeam('');
      setWeeklyWeek('');
      return;
    }

    const homeExisting = standingsMap.get(homeTeam);
    const awayExisting = standingsMap.get(awayTeam);

    let updatedHome = applySplitToEntry(
      homeExisting,
      homeTeam,
      'overall',
      applyScoreToSplit(readSplitFromEntry(homeExisting, 'overall'), hg, ag)
    );
    updatedHome = applySplitToEntry(
      updatedHome,
      homeTeam,
      'home',
      applyScoreToSplit(readSplitFromEntry(updatedHome, 'home'), hg, ag)
    );

    let updatedAway = applySplitToEntry(
      awayExisting,
      awayTeam,
      'overall',
      applyScoreToSplit(readSplitFromEntry(awayExisting, 'overall'), ag, hg)
    );
    updatedAway = applySplitToEntry(
      updatedAway,
      awayTeam,
      'away',
      applyScoreToSplit(readSplitFromEntry(updatedAway, 'away'), ag, hg)
    );

    await onSaveStanding(updatedHome);
    await onSaveStanding(updatedAway);
    await onSaveWeeklyMatch(weeklyEntry);

    const nextCount = effectiveWeekCount + 1;
    setWeeklyFeedback({
      type: 'success',
      text:
        nextCount >= 10
          ? `Week ${parsedWeek}: ${homeTeam} (H) ${hg}–${ag} ${awayTeam} (A) saved — Week ${parsedWeek} Complete (10/10 matches).`
          : `Week ${parsedWeek}: ${homeTeam} (H) ${hg}–${ag} ${awayTeam} (A) saved (${nextCount}/10) & Standings updated.`,
    });
    setWeeklyHomeTeam('');
    setWeeklyHomeGoals('');
    setWeeklyAwayGoals('');
    setWeeklyAwayTeam('');
    if (nextCount >= 10) {
      setWeeklyWeek('');
    }
  };

  const handleClear = () => {
    setForm(createEmptyForm(''));
    setHomePerf(emptyVenuePerf());
    setAwayPerf(emptyVenuePerf());
    setManualFields(new Set());
    setAutoFilledFields(new Set());
    setIsEditing(false);
    setFormationMode('preset');
    setStatusMessage(null);
  };

  // Compute baseline auto-filled spreadsheet values for all 20 EPL teams from existing app data
  const sheetBaselineMap = useMemo(() => {
    const out = {} as Record<EplTeam, { values: Record<string, string>; autoKeys: Set<string> }>;

    for (const club of EPL_TEAMS) {
      const profile = buildTeamProfile(club, 'Home', '', club, records, standings, weeklyMatches);

      const teamWeekly = weeklyMatches.filter((wm) => wm.team === club || wm.opponent === club);
      const weeklyCleanSheets =
        teamWeekly.length > 0
          ? teamWeekly.filter((wm) => (wm.team === club ? wm.opponentGoals === 0 : wm.teamGoals === 0)).length
          : null;

      const weeklyFailedToScore =
        teamWeekly.length > 0
          ? teamWeekly.filter((wm) => (wm.team === club ? wm.teamGoals === 0 : wm.opponentGoals === 0)).length
          : null;

      const teamStanding = standings.find((s) => s.team === club);
      const standingPlayed = teamStanding?.played ?? null;
      const standingCleanSheets =
        standingPlayed !== null && standingPlayed > 0 && teamStanding?.goalsAgainst === 0
          ? standingPlayed
          : null;
      const standingFailedToScore =
        standingPlayed !== null && standingPlayed > 0 && teamStanding?.goalsFor === 0
          ? standingPlayed
          : null;

      const resolvedCleanSheets = profile.cleanSheets ?? weeklyCleanSheets ?? standingCleanSheets;
      const resolvedFailedToScore = profile.failedToScore ?? weeklyFailedToScore ?? standingFailedToScore;

      const values: Record<string, string> = {
        xg: numVal(profile.xg),
        xga: numVal(profile.xga),
        npXg: numVal(profile.npXg),
        xgd:
          profile.xgd !== null
            ? `${profile.xgd > 0 ? '+' : ''}${profile.xgd.toFixed(2)}`
            : '',
        xpts: numVal(profile.xpts),
        shots: numVal(profile.shots),
        shotsOnTarget: numVal(profile.shotsOnTarget),
        shotsOnTargetAgainst: numVal(profile.shotsOnTargetAgainst),
        bigChancesCreated: numVal(profile.bigChancesCreated),
        bigChancesMissed: numVal(profile.bigChancesMissed),
        gkSavePct: numVal(profile.gkSavePct),
        ppda: numVal(profile.ppda),
        possessionPct: numVal(profile.possessionPct),
        setPieceGoals: numVal(profile.setPieceGoals),
        cornersFor: numVal(profile.cornersFor),
        cornersAgainst: numVal(profile.cornersAgainst),
        restDays: numVal(profile.restDays),
        over25Pct: numVal(profile.over25Pct),
        bttsPct: numVal(profile.bttsPct),
        cleanSheets: numVal(resolvedCleanSheets),
        failedToScore: numVal(resolvedFailedToScore),
      };

      const autoKeys = new Set<string>(['xgd']);
      for (const [k, v] of Object.entries(values)) {
        if (v.trim() !== '') autoKeys.add(k);
      }

      out[club] = { values, autoKeys };
    }

    return out;
  }, [records, standings, weeklyMatches]);

  useEffect(() => {
    setSheetDrafts((prev) => {
      const next: Partial<Record<EplTeam, Record<string, string>>> = {};
      for (const club of EPL_TEAMS) {
        if (dirtySheetTeams.has(club) && prev[club]) {
          next[club] = prev[club];
        } else {
          next[club] = { ...sheetBaselineMap[club].values };
        }
      }
      return next;
    });
  }, [sheetBaselineMap, dirtySheetTeams]);

  useEffect(() => {
    setColumnWeeks(syncSheetColumnWeeksFromSeeds());
  }, [records, weeklyMatches]);

  const currentTargetWeek = useMemo(() => {
    let maxWeek = 0;
    for (const wm of weeklyMatches) {
      if (wm.week > maxWeek) maxWeek = wm.week;
    }
    if (maxWeek > 0) return maxWeek;
    let maxPlayed = 0;
    for (const st of standings) {
      if (typeof st.played === 'number' && st.played > maxPlayed) {
        maxPlayed = st.played;
      }
    }
    return maxPlayed;
  }, [weeklyMatches, standings]);

  const teamsPlayedInTargetWeek = useMemo(() => {
    if (currentTargetWeek <= 0) return EPL_TEAMS.length;
    const teams = new Set<EplTeam>();
    for (const wm of weeklyMatches) {
      if (wm.week === currentTargetWeek) {
        teams.add(wm.team);
        teams.add(wm.opponent);
      }
    }
    return teams.size > 0 ? teams.size : EPL_TEAMS.length;
  }, [weeklyMatches, currentTargetWeek]);

  const computeAllFilledByColumn = useCallback(
    (overrideClub?: EplTeam, overrideDraft?: Record<string, string>): Record<string, boolean> => {
      const result: Record<string, boolean> = {};
      for (const col of ESSENTIAL_SHEET_COLUMNS) {
        if (col.key === 'xgd') {
          result.xgd = EPL_TEAMS.every((club) => {
            const draft =
              club === overrideClub && overrideDraft
                ? overrideDraft
                : sheetDrafts[club] ?? sheetBaselineMap[club].values;
            return parseNum(draft.xg ?? '') !== null && parseNum(draft.xga ?? '') !== null;
          });
          continue;
        }
        result[col.key] = EPL_TEAMS.every((club) => {
          const draft =
            club === overrideClub && overrideDraft
              ? overrideDraft
              : sheetDrafts[club] ?? sheetBaselineMap[club].values;
          return (draft[col.key] ?? '').trim() !== '';
        });
      }
      return result;
    },
    [sheetDrafts, sheetBaselineMap]
  );

  const sheetColumnPendingMap = useMemo(() => {
    const allFilled = computeAllFilledByColumn();
    const pending: Record<string, boolean> = {};

    for (const col of ESSENTIAL_SHEET_COLUMNS) {
      if (col.key === 'xgd' || WEEKLY_DERIVED_SHEET_KEYS.has(col.key)) continue;
      const colWeek = columnWeeks[col.key] ?? 0;
      pending[col.key] =
        !allFilled[col.key] || (currentTargetWeek > 0 && colWeek < currentTargetWeek);
    }

    for (const colKey of WEEKLY_DERIVED_SHEET_KEYS) {
      pending[colKey] = !allFilled[colKey];
    }

    pending.xgd = !allFilled.xgd || Boolean(pending.xg) || Boolean(pending.xga);
    return pending;
  }, [computeAllFilledByColumn, columnWeeks, currentTargetWeek]);

  const handleSheetCellChange = (club: EplTeam, key: string, value: string) => {
    setSheetStatus(null);
    setSheetDrafts((prev) => ({
      ...prev,
      [club]: {
        ...(prev[club] ?? sheetBaselineMap[club].values),
        [key]: value,
      },
    }));
    setSheetManualKeys((prev) => {
      const nextSet = new Set(prev[club] ?? []);
      nextSet.add(key);
      return { ...prev, [club]: nextSet };
    });
    setDirtySheetTeams((prev) => {
      const next = new Set(prev);
      next.add(club);
      return next;
    });
  };

  const commitSheetRow = async (
    club: EplTeam,
    overrideDraft?: Record<string, string>,
    silentSuccess = false
  ): Promise<boolean> => {
    const baseline = sheetBaselineMap[club];
    const draft = overrideDraft ?? sheetDrafts[club] ?? baseline.values;

    const pctChecks: Array<[string, string]> = [
      ['gkSavePct', 'GK Save %'],
      ['possessionPct', 'Possession %'],
      ['over25Pct', 'Over 2.5 %'],
      ['bttsPct', 'BTTS %'],
    ];
    for (const [k, label] of pctChecks) {
      const n = parseNum(draft[k] ?? '');
      if (n !== null && (n < 0 || n > 100)) {
        setSheetStatus({ type: 'error', text: `${club}: ${label} must be between 0 and 100.` });
        return false;
      }
    }

    const existingHomeRec = records.find(
      (r) => r.team === club && !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
    );
    const derivedOverall = deriveTeamPerformanceFromStandings(
      club,
      '',
      'Home',
      standings,
      weeklyMatches
    );

    const nowIso = new Date().toISOString();
    const todayDate = nowIso.slice(0, 10);

    const baseHome = existingHomeRec ?? createEmptyForm(club);
    const homePayload: MatchRecord = {
      ...baseHome,
      team: club,
      opponent: '',
      homeAway: 'Home',
      homeAwayPerformance: 'Home',
      matchResult: baseHome.matchResult || 'Upcoming',
      matchDate: baseHome.matchDate || todayDate,
      last5Matches: derivedOverall.last5Matches.some((t) => t !== '')
        ? derivedOverall.last5Matches
        : baseHome.last5Matches,
      goalsScored: derivedOverall.goalsScored ?? baseHome.goalsScored,
      goalsConceded: derivedOverall.goalsConceded ?? baseHome.goalsConceded,
      pointsPerGame: derivedOverall.pointsPerGame ?? baseHome.pointsPerGame,
      leaguePosition: derivedOverall.leaguePosition ?? baseHome.leaguePosition,
      xg: parseNum(draft.xg ?? ''),
      xga: parseNum(draft.xga ?? ''),
      npXg: parseNum(draft.npXg ?? ''),
      xpts: parseNum(draft.xpts ?? ''),
      shots: parseNum(draft.shots ?? ''),
      shotsOnTarget: parseNum(draft.shotsOnTarget ?? ''),
      shotsOnTargetAgainst: parseNum(draft.shotsOnTargetAgainst ?? ''),
      bigChancesCreated: parseNum(draft.bigChancesCreated ?? ''),
      bigChancesMissed: parseNum(draft.bigChancesMissed ?? ''),
      gkSavePct: parseNum(draft.gkSavePct ?? ''),
      ppda: parseNum(draft.ppda ?? ''),
      possessionPct: parseNum(draft.possessionPct ?? ''),
      setPieceGoals: parseNum(draft.setPieceGoals ?? '', true),
      cornersFor: parseNum(draft.cornersFor ?? ''),
      cornersAgainst: parseNum(draft.cornersAgainst ?? ''),
      restDays: parseNum(draft.restDays ?? '', true),
      over25Pct: parseNum(draft.over25Pct ?? ''),
      bttsPct: parseNum(draft.bttsPct ?? ''),
      cleanSheets: parseNum(draft.cleanSheets ?? '', true),
      failedToScore: parseNum(draft.failedToScore ?? '', true),
      createdAt: existingHomeRec?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    try {
      const editedColumns: string[] = [];
      for (const col of ESSENTIAL_SHEET_COLUMNS) {
        if (col.readOnly || WEEKLY_DERIVED_SHEET_KEYS.has(col.key)) continue;
        const nextRaw = (draft[col.key] ?? '').trim();
        const prevRaw = (baseline.values[col.key] ?? '').trim();
        const wasManual = Boolean(sheetManualKeys[club]?.has(col.key));
        if (nextRaw !== '' && (nextRaw !== prevRaw || wasManual)) {
          editedColumns.push(col.key);
        }
      }

      await onSaveRecord(homePayload);

      if (editedColumns.length > 0) {
        const updatedAllFilled = computeAllFilledByColumn(club, draft);
        const minThreshold = Math.min(10, Math.max(1, teamsPlayedInTargetWeek));
        const nextColumnWeeks = recordManualColumnSaves(
          club,
          editedColumns,
          currentTargetWeek,
          updatedAllFilled,
          minThreshold
        );
        setColumnWeeks(nextColumnWeeks);
      }

      setDirtySheetTeams((prev) => {
        if (!prev.has(club)) return prev;
        const next = new Set(prev);
        next.delete(club);
        return next;
      });
      setSheetManualKeys((prev) => {
        if (!prev[club]) return prev;
        const next = { ...prev };
        delete next[club];
        return next;
      });

      if (!silentSuccess) {
        setSheetStatus({ type: 'success', text: `Saved ${club}` });
      }
      return true;
    } catch (err) {
      setSheetStatus({
        type: 'error',
        text: err instanceof Error ? err.message : `Unable to save ${club}.`,
      });
      return false;
    }
  };

  const commitAllDirtySheetRows = async () => {
    const dirtyList = Array.from(dirtySheetTeams);
    if (dirtyList.length === 0) {
      setSheetStatus({ type: 'success', text: 'All team sheet data is saved.' });
      return;
    }
    setSavingSheet(true);
    let savedCount = 0;
    for (const club of dirtyList) {
      const ok = await commitSheetRow(club, undefined, true);
      if (ok) savedCount += 1;
    }
    setSavingSheet(false);
    if (savedCount === dirtyList.length) {
      setSheetStatus({
        type: 'success',
        text: savedCount === 1 ? `Saved ${dirtyList[0]}` : `Saved ${savedCount} teams`,
      });
    }
  };

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyTeamName = async (club: EplTeam) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(club);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = club;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedTeam(club);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedTeam((prev) => (prev === club ? null : prev));
      }, 1500);
    } catch {
      setSheetStatus({ type: 'error', text: `${club} কপি করা যায়নি।` });
    }
  };
  const submitFormRecord = async (): Promise<boolean> => {
    setStatusMessage(null);

    if (!form.team) {
      setStatusMessage({ type: 'error', text: 'Please select a Team.' });
      return false;
    }
    if (!form.opponent) {
      setStatusMessage({ type: 'error', text: 'Please select an Away Team.' });
      return false;
    }
    if (form.team === form.opponent) {
      setStatusMessage({ type: 'error', text: 'Team and Opponent cannot be the same club.' });
      return false;
    }

    const effectiveMatchDate =
      form.matchDate || new Date().toISOString().slice(0, 10);
    const effectiveHomeAway: HomeAway = form.homeAway || 'Home';
    const effectiveMatchResult = form.matchResult || 'Upcoming';

    const activePerf = effectiveHomeAway === 'Away' ? awayPerf : homePerf;
    const effectivePos = activePerf.leaguePosition ?? form.leaguePosition;

    if (effectivePos !== null && (effectivePos < 1 || effectivePos > 20)) {
      setStatusMessage({ type: 'error', text: 'League Position must be between 1 and 20.' });
      return false;
    }

    try {
      const savedTeam = form.team;
      const nowIso = new Date().toISOString();
      const payload: MatchRecord = {
        ...form,
        last5Matches: activePerf.last5,
        homeAwayPerformance: effectiveHomeAway,
        goalsScored: activePerf.goalsScored,
        goalsConceded: activePerf.goalsConceded,
        pointsPerGame: activePerf.pointsPerGame,
        leaguePosition: activePerf.leaguePosition,
        matchDate: effectiveMatchDate,
        homeAway: effectiveHomeAway,
        matchResult: effectiveMatchResult,
        updatedAt: nowIso,
        createdAt: isEditing ? form.createdAt : nowIso,
      };
      await onSaveRecord(payload);
      if (activeSection === 'formation' && onSaveFormationAnalysis) {
        await onSaveFormationAnalysis(payload);
      }

      setManualFields(new Set());
      setStatusMessage({
        type: 'success',
        text: isEditing ? `Updated match record for ${savedTeam}.` : `Saved match record for ${savedTeam}.`,
      });
      if (activeSection === 'formation') {
        setForm(payload);
        setIsEditing(true);
      } else if (!isEditing) {
        setForm(createEmptyForm(savedTeam));
      }
      return true;
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save match record.',
      });
      return false;
    }
  };

  const validateAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitFormRecord();
  };

  const handleConfirmDelete = async () => {
    setDeleteDialogOpen(false);
    try {
      await onDeleteRecord(form.id);
      handleClear();
      setStatusMessage({ type: 'success', text: 'Match record deleted.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete record.',
      });
    }
  };

  const addAbsence = () => {
    const entry: PlayerAbsence = {
      id: `abs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerName: '',
      team: form.team || '',
      status: 'Injured',
      impactNote: '',
    };
    setForm((prev) => ({ ...prev, injuriesSuspensions: [...prev.injuriesSuspensions, entry] }));
  };

  const syncTeamSubstitutions = (
    prev: MatchRecord,
    team: EplTeam | '',
    nextStarters: string[],
    prevStarters?: string[],
    forceFull = false
  ): SubstitutionEntry[] => {
    const existing = prev.substitutions ?? [];
    if (!team) return existing;

    const otherTeams = existing.filter((s) => s.team !== team);
    const starterSet = new Set(nextStarters.filter(Boolean));
    if (starterSet.size === 0 && !forceFull) {
      return otherTeams;
    }

    const unavailableSet = new Set<string>();
    for (const sp of prev.suspendedPlayers ?? []) {
      if (sp.team === team && sp.playerName) unavailableSet.add(sp.playerName);
    }
    for (const abs of prev.injuriesSuspensions ?? []) {
      if (
        abs.team === team &&
        abs.playerName &&
        (abs.status === 'Injured' || abs.status === 'Suspended')
      ) {
        unavailableSet.add(abs.playerName);
      }
    }

    const roster = EPL_2026_27_ROSTERS[team]?.players ?? [];
    const currentTeamBench = existing.filter((s) => s.team === team);
    const hadAnyStarterBefore = (prevStarters ?? []).some(Boolean);

    // If first starter is being picked (or forceFull), populate all available non-starters
    if (forceFull || (!hadAnyStarterBefore && currentTeamBench.length === 0)) {
      const existingForTeam = new Map<string, SubstitutionEntry>();
      for (const s of currentTeamBench) {
        if (s.playerName) existingForTeam.set(s.playerName, s);
      }
      const benchForTeam: SubstitutionEntry[] = roster
        .filter((pl) => !starterSet.has(pl.name) && !unavailableSet.has(pl.name))
        .map((pl, idx) => {
          const prevEntry = existingForTeam.get(pl.name);
          if (prevEntry) return prevEntry;
          return {
            id: `sub_${team}_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            team,
            playerName: pl.name,
            roleNote: `Bench (${pl.position})`,
          };
        });
      return [...otherTeams, ...benchForTeam];
    }

    // Incremental sync: remove newly promoted starters & return replaced starters to bench (preserving manual deletes)
    const filteredTeamBench = currentTeamBench.filter(
      (s) => s.playerName && !starterSet.has(s.playerName) && !unavailableSet.has(s.playerName)
    );
    const benchNames = new Set(filteredTeamBench.map((s) => s.playerName));
    const returnedStarters: SubstitutionEntry[] = [];

    for (const oldName of prevStarters ?? []) {
      if (
        oldName &&
        !starterSet.has(oldName) &&
        !unavailableSet.has(oldName) &&
        !benchNames.has(oldName)
      ) {
        const rosterMeta = roster.find((pl) => pl.name === oldName);
        returnedStarters.push({
          id: `sub_${team}_ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          team,
          playerName: oldName,
          roleNote: rosterMeta ? `Bench (${rosterMeta.position})` : 'Bench',
        });
        benchNames.add(oldName);
      }
    }

    return [...otherTeams, ...filteredTeamBench, ...returnedStarters];
  };

  const renderRosterOptions = (
    team: EplTeam | '',
    currentValue: string,
    excludedPlayers?: Set<string>,
    preferredPos?: TacticalPosGroup,
    gkFilter?: 'only' | 'exclude'
  ) => {
    if (!team) {
      return currentValue ? <option value={currentValue}>{currentValue}</option> : null;
    }
    const roster = EPL_2026_27_ROSTERS[team]?.players ?? [];
    const baseGroups: Array<{ label: string; pos: TacticalPosGroup }> = [
      { label: 'Goalkeepers', pos: 'GK' },
      { label: 'Defenders', pos: 'DEF' },
      { label: 'Midfielders', pos: 'MID' },
      { label: 'Forwards', pos: 'FWD' },
    ];
    const allowedGroups =
      gkFilter === 'only'
        ? baseGroups.filter((g) => g.pos === 'GK')
        : gkFilter === 'exclude'
          ? baseGroups.filter((g) => g.pos !== 'GK')
          : baseGroups;

    const orderedGroups = preferredPos
      ? [
          ...allowedGroups.filter((g) => g.pos === preferredPos),
          ...allowedGroups.filter((g) => g.pos !== preferredPos),
        ]
      : allowedGroups;

    const visiblePositions = new Set(orderedGroups.map((g) => g.pos));
    const hasOutOfScopeCurrent =
      currentValue !== '' &&
      (!roster.some((pl) => pl.name === currentValue) ||
        !visiblePositions.has(
          roster.find((pl) => pl.name === currentValue)?.position ?? 'MID'
        ));

    return (
      <>
        {hasOutOfScopeCurrent && <option value={currentValue}>{currentValue}</option>}
        {orderedGroups.map((grp) => {
          const players = roster.filter(
            (pl) =>
              pl.position === grp.pos &&
              (pl.name === currentValue || !excludedPlayers?.has(pl.name))
          );
          if (players.length === 0) return null;
          return (
            <optgroup key={grp.pos} label={grp.label}>
              {players.map((pl) => (
                <option key={pl.name} value={pl.name}>
                  {pl.name} ({pl.position})
                </option>
              ))}
            </optgroup>
          );
        })}
      </>
    );
  };

  const inputCls =
    'min-h-[42px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none font-mono-num';
  const compactInputCls =
    'h-[24px] w-full rounded-sm border border-[#253552] bg-[#0B111E]/85 px-1 text-center text-[11px] font-semibold text-slate-100 placeholder:text-slate-600 focus:border-[#D9232E] focus:outline-none font-mono-num [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';
  const selectCls =
    'min-h-[42px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-3 text-sm text-slate-100 focus:border-[#D9232E] focus:outline-none';
  const miniSelectCls =
    'h-[34px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-xs text-slate-100 focus:border-[#D9232E] focus:outline-none disabled:opacity-50';
  const miniInputCls =
    'h-[34px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none font-mono-num';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-slate-300';

  return (
    <div className="space-y-5">
      {/* STEP 1: PREMIER LEAGUE STANDING (Standing Tab) */}
      {activeSection === 'standing' && (
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B]/72 text-slate-100">
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253552] px-4 py-3 sm:px-5"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.24) 0%, rgba(17, 26, 43, 0.80) 55%)',
          }}
        >
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#FF4D58]" />
            <h1 className="font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
              <span className="text-white">Premier League </span>
              <span className="text-[#FF4D58]">Standing</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowEnterScores((v) => !v);
                setScoreFeedback(null);
              }}
              aria-expanded={showEnterScores}
              className={`inline-flex h-[30px] items-center gap-1.5 rounded-sm px-3 text-xs font-bold transition-colors ${
                showEnterScores
                  ? 'bg-[#D9232E] text-white'
                  : 'border border-[#253552] bg-[#162136] text-slate-200 hover:border-[#D9232E] hover:text-white'
              }`}
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              <span>Enter Scores</span>
            </button>

            <div className="inline-flex rounded-sm border border-[#253552] bg-[#0B111E] p-0.5" role="group" aria-label="Standings Split">
              {(
                [
                  ['overall', 'Overall'],
                  ['home', 'Home'],
                  ['away', 'Away'],
                ] as Array<[StandingSplitKey, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStandingSplit(key)}
                  aria-pressed={standingSplit === key}
                  className={`h-[26px] rounded-sm px-3 text-[11px] font-bold transition-colors ${
                    standingSplit === key
                      ? 'bg-[#D9232E] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Enter Scores Collapsible Panel */}
        {showEnterScores && (
          <form
            onSubmit={handleApplyMatchScore}
            className="border-b border-[#253552] bg-[#0D1524] px-4 py-4 sm:px-6"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#FF4D58]">
                Record Match Result (Updates Overall &amp; Home/Away Standings)
              </div>
              <button
                type="button"
                onClick={() => setShowEnterScores(false)}
                className="text-xs font-semibold text-slate-400 hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label htmlFor="score-home-team" className={labelCls}>
                  Home Team
                </label>
                <select
                  id="score-home-team"
                  value={scoreHomeTeam}
                  onChange={(e) => setScoreHomeTeam(e.target.value as EplTeam | '')}
                  className={selectCls}
                >
                  <option value="">Select Home Club</option>
                  {EPL_TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="score-home-goals" className={labelCls}>
                  Home Goals
                </label>
                <input
                  id="score-home-goals"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={scoreHomeGoals}
                  onChange={(e) => setScoreHomeGoals(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="score-away-goals" className={labelCls}>
                  Away Goals
                </label>
                <input
                  id="score-away-goals"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={scoreAwayGoals}
                  onChange={(e) => setScoreAwayGoals(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="score-away-team" className={labelCls}>
                  Away Team
                </label>
                <select
                  id="score-away-team"
                  value={scoreAwayTeam}
                  onChange={(e) => setScoreAwayTeam(e.target.value as EplTeam | '')}
                  className={selectCls}
                >
                  <option value="">Select Away Club</option>
                  {EPL_TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  className="min-h-[42px] w-full rounded-sm bg-[#D9232E] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#EF2B36] sm:text-sm"
                >
                  Apply Score
                </button>
              </div>
            </div>

            {scoreFeedback && (
              <p
                role="status"
                className={`mt-3 text-xs font-semibold ${
                  scoreFeedback.type === 'success' ? 'text-emerald-400' : 'text-[#FF5B64]'
                }`}
              >
                {scoreFeedback.text}
              </p>
            )}
          </form>
        )}

        <div className="overflow-x-auto px-3 py-2 sm:px-5 sm:py-2.5">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#253552] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="w-9 py-2 pr-1.5 text-center">#</th>
                <th className="min-w-[140px] px-1.5 py-2">Club</th>
                <th className="w-11 px-0.5 py-2 text-center">MP</th>
                <th className="w-11 px-0.5 py-2 text-center">W</th>
                <th className="w-11 px-0.5 py-2 text-center">D</th>
                <th className="w-11 px-0.5 py-2 text-center">L</th>
                <th className="w-11 px-0.5 py-2 text-center">GF</th>
                <th className="w-11 px-0.5 py-2 text-center">GA</th>
                <th className="w-11 px-0.5 py-2 text-center">GD</th>
                <th className="w-12 px-0.5 py-2 text-center">PTS</th>
                <th className="w-32 px-1.5 py-2 text-center">Recent Form</th>
                <th className="w-24 pl-1.5 py-2 text-right">Select</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2942]">
              {rankedTeams.map((row) => {
                const isSelected = form.team === row.team;
                const draftKey = `${standingSplit}:${row.team}`;
                const draft = draftStandings[draftKey] ?? splitToDraft(row);

                const rankBadgeClass =
                  row.rank === null
                    ? 'text-slate-500'
                    : row.rank <= 4
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                      : row.rank <= 6
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        : row.rank >= 18
                          ? 'bg-red-500/15 text-[#FF5B64] border border-red-500/35'
                          : 'bg-[#162136] text-slate-300 border border-[#253552]';

                const renderCellInput = (
                  field: StandingNumericField,
                  label: string,
                  minZero = true,
                  extraClass = ''
                ) => (
                  <input
                    type="number"
                    step="1"
                    min={minZero ? '0' : undefined}
                    aria-label={`${row.team} ${standingSplit} ${label}`}
                    placeholder="—"
                    value={draft[field]}
                    onChange={(e) => handleStandingChange(row.team, field, e.target.value)}
                    onBlur={() => handleStandingBlurOrEnter(row.team)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleStandingBlurOrEnter(row.team);
                      }
                    }}
                    className={`${compactInputCls} ${extraClass}`}
                  />
                );

                const gdNum = parseNum(draft.gd, true);
                const gdColorClass =
                  gdNum === null
                    ? ''
                    : gdNum > 0
                      ? 'text-emerald-400'
                      : gdNum < 0
                        ? 'text-[#FF5B64]'
                        : '';

                return (
                  <tr
                    key={row.team}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#231424]/80' : 'hover:bg-[#162238]/75'
                    }`}
                  >
                    <td className="py-[3px] pr-1.5 text-center">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-sm font-mono-num text-[11px] font-bold ${rankBadgeClass}`}
                      >
                        {row.rank !== null ? row.rank : '—'}
                      </span>
                    </td>
                    <td className="px-1.5 py-[3px]">
                      <button
                        type="button"
                        onClick={() => handleSelectTeamFromTable(row.team, row.rank)}
                        className="text-left text-xs font-bold leading-tight text-white hover:text-[#FF4D58]"
                      >
                        {row.team}
                      </button>
                    </td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('played', 'MP')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('won', 'W', true, 'text-emerald-400')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('drawn', 'D', true, 'text-amber-300')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('lost', 'L', true, 'text-[#FF5B64]')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('goalsFor', 'GF')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('goalsAgainst', 'GA')}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('gd', 'GD', false, gdColorClass)}</td>
                    <td className="px-0.5 py-[3px]">{renderCellInput('points', 'PTS', true, 'font-bold text-white')}</td>
                    <td className="px-1.5 py-[3px]">
                      <div className="flex items-center justify-center gap-0.5" title="Click badge to set W / D / L">
                        {row.recentForm.map((token, idx) => (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`${row.team} ${standingSplit} form ${idx + 1}: ${token || 'Empty'}`}
                            onClick={() => handleCycleFormBadge(row.team, idx)}
                            className={`flex h-5 w-5 items-center justify-center rounded-sm text-[10px] font-bold transition-colors ${
                              token === 'W'
                                ? 'bg-emerald-600 text-white'
                                : token === 'D'
                                  ? 'bg-amber-500 text-slate-950'
                                  : token === 'L'
                                    ? 'bg-[#D9232E] text-white'
                                    : 'border border-[#253552] bg-[#0B111E] text-slate-500 hover:bg-[#162136]'
                            }`}
                          >
                            {token || '—'}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="pl-1.5 py-[3px] text-right">
                      <button
                        type="button"
                        onClick={() => handleSelectTeamFromTable(row.team, row.rank)}
                        className={`inline-flex h-[24px] items-center gap-1 rounded-sm px-2.5 text-[11px] font-bold transition-colors ${
                          isSelected
                            ? 'border border-[#D9232E] bg-[#D9232E]/15 text-[#FF4D58]'
                            : 'bg-[#D9232E] text-white hover:bg-[#EF2B36]'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                        <span>{isSelected ? 'Selected' : 'Enter Data'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* STEP 2: EXCEL-SHEET TEAM DATA ENTRY (Essential Betting Only) */}
      {activeSection === 'data-entry' && (
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#253552] px-4 py-3 sm:px-5"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
              <span className="text-white">Data Entry </span>
              <span className="text-[#FF4D58]">Sheet</span>
            </h2>
            {sheetStatus && (
              <span
                role="status"
                className={`text-xs font-semibold ${
                  sheetStatus.type === 'success' ? 'text-emerald-400' : 'text-[#FF5B64]'
                }`}
              >
                · {sheetStatus.text}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <span className="h-3 w-3 rounded-sm border border-[#253552] bg-[#0B111E]" />
              Auto-Filled
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-400">
              <span className="h-3 w-3 rounded-sm border-2 border-blue-500 bg-[#0B111E]" />
              Manual Input
            </span>
            <button
              type="button"
              disabled={savingSheet}
              onClick={commitAllDirtySheetRows}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-sm bg-[#D9232E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              <span>
                {savingSheet
                  ? 'Saving...'
                  : dirtySheetTeams.size > 0
                    ? `Save Sheet (${dirtySheetTeams.size})`
                    : 'Save Sheet'}
              </span>
            </button>
          </div>
        </div>

        <div className="px-3 py-2 sm:px-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#253552] text-[11px] font-semibold uppercase tracking-wide text-slate-200">
                <th className="sticky left-0 z-20 w-9 min-w-[36px] bg-[#111A2B] py-1.5 pr-1 text-center align-top">
                  <div className="flex flex-col items-center justify-start leading-tight">
                    <span>#</span>
                    <span className="mt-0.5 text-[9px] font-medium normal-case tracking-normal text-slate-400">
                      ক্রম
                    </span>
                  </div>
                </th>
                <th className="sticky left-[36px] z-20 min-w-[148px] border-r border-[#253552] bg-[#111A2B] px-2 py-1.5 align-top">
                  <div className="flex flex-col items-start justify-start leading-tight">
                    <span>Team</span>
                    <span className="mt-0.5 text-[9px] font-medium normal-case tracking-normal text-slate-400">
                      দল
                    </span>
                  </div>
                </th>
                {ESSENTIAL_SHEET_COLUMNS.map((col) => {
                  const isPending = Boolean(sheetColumnPendingMap[col.key]);
                  const headingTitle =
                    currentTargetWeek > 0
                      ? `${col.tooltip} (${isPending ? `Week ${currentTargetWeek} আপডেট বাকি` : `Week ${currentTargetWeek} আপডেটেড`})`
                      : col.tooltip;
                  return (
                    <th
                      key={col.key}
                      title={headingTitle}
                      className={`${col.widthClass} px-1 py-1.5 text-center align-top ${
                        isPending ? 'text-[#FF4D58]' : 'text-slate-200'
                      }`}
                    >
                      <div className="flex flex-col items-center justify-start leading-tight">
                        <span className="whitespace-nowrap">{col.label}</span>
                        <span
                          className={`mt-0.5 text-[9px] font-medium normal-case tracking-normal leading-[1.15] ${
                            isPending ? 'text-[#FF4D58]' : 'text-slate-400'
                          }`}
                        >
                          {col.bnLabel}
                        </span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2942]">
              {rankedTeams.map((row) => {
                const club = row.team;
                const baseline = sheetBaselineMap[club];
                const draft = sheetDrafts[club] ?? baseline.values;
                const manualSet = sheetManualKeys[club];
                const isSelected = form.team === club;
                const isDirty = dirtySheetTeams.has(club);

                const xgNum = parseNum(draft.xg ?? '');
                const xgaNum = parseNum(draft.xga ?? '');
                const liveXgd =
                  xgNum !== null && xgaNum !== null
                    ? `${xgNum - xgaNum > 0 ? '+' : ''}${(xgNum - xgaNum).toFixed(2)}`
                    : '';

                const stickyBgCls = isSelected
                  ? 'bg-[#231424]'
                  : 'bg-[#111A2B] group-hover:bg-[#162238]';

                const rankBadgeClass =
                  row.rank === null
                    ? 'text-slate-500'
                    : row.rank <= 4
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                      : row.rank <= 6
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        : row.rank >= 18
                          ? 'bg-red-500/15 text-[#FF5B64] border border-red-500/35'
                          : 'bg-[#162136] text-slate-300 border border-[#253552]';

                return (
                  <tr
                    key={club}
                    className={`group transition-colors ${
                      isSelected ? 'bg-[#231424]' : 'hover:bg-[#162238]'
                    }`}
                  >
                    <td className={`sticky left-0 z-10 py-[3px] pr-1 text-center transition-colors ${stickyBgCls}`}>
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded-sm font-mono-num text-[11px] font-bold ${rankBadgeClass}`}
                      >
                        {row.rank !== null ? row.rank : '—'}
                      </span>
                    </td>
                    <td className={`sticky left-[36px] z-10 border-r border-[#253552] px-2 py-[3px] transition-colors ${stickyBgCls}`}>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, team: club }))}
                          className="flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-bold leading-tight text-white hover:text-[#FF4D58]"
                        >
                          <span className="truncate">{club}</span>
                          {isDirty && (
                            <span className="text-[10px] font-bold text-blue-400" title="Unsaved changes">
                              *
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyTeamName(club)}
                          title={`${club} কপি করুন`}
                          aria-label={`Copy ${club}`}
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm transition-colors ${
                            copiedTeam === club
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'text-slate-400 hover:bg-[#1C2A45] hover:text-white'
                          }`}
                        >
                          {copiedTeam === club ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </td>

                    {ESSENTIAL_SHEET_COLUMNS.map((col) => {
                      if (col.readOnly) {
                        const xgdNum =
                          xgNum !== null && xgaNum !== null ? xgNum - xgaNum : null;
                        const xgdColor =
                          xgdNum === null
                            ? 'text-slate-500'
                            : xgdNum > 0
                              ? 'text-emerald-400'
                              : xgdNum < 0
                                ? 'text-[#FF5B64]'
                                : 'text-slate-200';
                        return (
                          <td key={col.key} className="px-0.5 py-[3px]">
                            <div
                              title={col.tooltip}
                              className={`flex h-[28px] w-full items-center justify-center rounded-sm border border-[#1E2B44] bg-[#0D1524] px-1 text-[11px] font-bold font-mono-num ${xgdColor}`}
                            >
                              {liveXgd || '—'}
                            </div>
                          </td>
                        );
                      }

                      const val = draft[col.key] ?? '';
                      const isManualCell =
                        !baseline.autoKeys.has(col.key) ||
                        Boolean(manualSet?.has(col.key)) ||
                        val.trim() === '';

                      const cellBorderCls = isManualCell
                        ? '!border-2 !border-blue-500'
                        : 'border border-[#253552]';

                      const baseCellCls = `h-[28px] w-full rounded-sm bg-[#0B111E] px-1 text-[11px] font-semibold text-slate-100 placeholder:text-slate-600 focus:border-[#D9232E] focus:outline-none ${cellBorderCls}`;

                      return (
                        <td key={col.key} className="px-0.5 py-[3px]">
                          <input
                            type="number"
                            step={col.step ?? '0.01'}
                            min={col.min}
                            max={col.max}
                            aria-label={`${club} ${col.tooltip}`}
                            placeholder="—"
                            value={val}
                            onChange={(e) => handleSheetCellChange(club, col.key, e.target.value)}
                            onBlur={() => {
                              if (dirtySheetTeams.has(club)) {
                                void commitSheetRow(club);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void commitSheetRow(club);
                              }
                            }}
                            className={`${baseCellCls} text-center font-mono-num [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* STEP 2B: FORMATION & SQUAD FORM */}
      {activeSection === 'formation' && (
      <form
        ref={formSectionRef}
        onSubmit={validateAndSubmit}
        className="space-y-4"
      >
        {statusMessage && (
          <div
            role="status"
            className={`rounded-sm border px-4 py-2.5 text-sm font-semibold ${
              statusMessage.type === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/40 bg-red-500/10 text-red-300'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Confirmed Starting XI (Formation-driven 2026-2027 Squad Dropdowns) */}
        <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
          <div
            className="border-b border-[#253552] px-4 py-3 sm:px-5"
            style={{
              background:
                'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
            }}
          >
            <h4 className="font-display text-lg font-extrabold uppercase tracking-wide">
              <span className="text-white">Confirmed </span>
              <span className="text-[#FF4D58]">Starting XI</span>
            </h4>
          </div>
          <div className="p-4 sm:p-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {(() => {
                const isTeamAway = form.homeAway === 'Away';
                const homeClub: EplTeam | '' = isTeamAway ? form.opponent : form.team;
                const awayClub: EplTeam | '' = isTeamAway ? form.team : form.opponent;
                const homeFormation = isTeamAway ? (form.opponentFormation ?? '') : form.formation;
                const awayFormation = isTeamAway ? form.formation : (form.opponentFormation ?? '');

                const homeSelectedCount = form.confirmedStartingXI.homePlayers.filter(Boolean).length;
                const homeSelectedSet = new Set(form.confirmedStartingXI.homePlayers.filter(Boolean));
                const homeLines = getFormationLines(homeFormation);

                const awaySelectedCount = form.confirmedStartingXI.awayPlayers.filter(Boolean).length;
                const awaySelectedSet = new Set(form.confirmedStartingXI.awayPlayers.filter(Boolean));
                const awayLines = getFormationLines(awayFormation);

                return (
                  <>
                    {/* HOME Starting XI */}
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-2.5 space-y-2">
                      <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                        <span className="rounded-sm bg-[#D9232E] px-3 py-1 text-sm font-extrabold tracking-wide text-white">
                          {homeClub || 'Home Team'}
                        </span>
                        {homeSelectedCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => {
                                const emptyXI = Array.from({ length: 11 }, () => '');
                                const currentHomeClub = p.homeAway === 'Away' ? p.opponent : p.team;
                                return {
                                  ...p,
                                  confirmedStartingXI: {
                                    ...p.confirmedStartingXI,
                                    homePlayers: emptyXI,
                                  },
                                  substitutions: syncTeamSubstitutions(p, currentHomeClub, emptyXI),
                                };
                              })
                            }
                            className="absolute right-0 text-[11px] font-semibold text-[#FF5B64] hover:underline"
                          >
                            Clear XI
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="xi-home-club" className="mb-1 block text-[11px] font-semibold text-slate-300">
                            Home Team
                          </label>
                          <select
                            id="xi-home-club"
                            value={homeClub}
                            onChange={(e) => {
                              const nextClub = e.target.value as EplTeam | '';
                              setForm((p) => {
                                const prevHomeClub = p.homeAway === 'Away' ? p.opponent : p.team;
                                const changed = prevHomeClub !== nextClub;
                                const emptyXI = Array.from({ length: 11 }, () => '');
                                if (p.homeAway === 'Away') {
                                  return {
                                    ...p,
                                    opponent: nextClub,
                                    opponentStrength: '',
                                    opponentCoachName: nextClub ? EPL_2026_27_ROSTERS[nextClub].coach : '',
                                    confirmedStartingXI: changed
                                      ? { ...p.confirmedStartingXI, homePlayers: emptyXI }
                                      : p.confirmedStartingXI,
                                    substitutions: changed
                                      ? (p.substitutions ?? []).filter((s) => s.team !== prevHomeClub)
                                      : p.substitutions,
                                  };
                                }
                                return {
                                  ...p,
                                  team: nextClub,
                                  homeAway: p.homeAway || (nextClub ? 'Home' : ''),
                                  coachName: nextClub ? EPL_2026_27_ROSTERS[nextClub].coach : '',
                                  confirmedStartingXI: changed
                                    ? { ...p.confirmedStartingXI, homePlayers: emptyXI }
                                    : p.confirmedStartingXI,
                                  substitutions: changed
                                    ? (p.substitutions ?? []).filter((s) => s.team !== prevHomeClub)
                                    : p.substitutions,
                                };
                              });
                            }}
                            className={miniSelectCls}
                          >
                            <option value="">Select Home Team</option>
                            {EPL_TEAMS.filter((t) => t !== awayClub).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="xi-home-formation" className="mb-1 block text-[11px] font-semibold text-slate-300">
                            Home Formation
                          </label>
                          <select
                            id="xi-home-formation"
                            value={homeFormation}
                            onChange={(e) => {
                              const val = e.target.value;
                              setForm((p) =>
                                p.homeAway === 'Away'
                                  ? { ...p, opponentFormation: val }
                                  : { ...p, formation: val }
                              );
                            }}
                            className={miniSelectCls}
                          >
                            <option value="">Select Formation</option>
                            {homeFormation &&
                              !FORMATIONS.includes(homeFormation as (typeof FORMATIONS)[number]) && (
                                <option value={homeFormation}>{homeFormation}</option>
                              )}
                            {FORMATIONS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2.5 rounded-sm border border-[#24344F] bg-[#141F35] p-2.5">
                        {[...homeLines].reverse().map((line) => {
                          const isThree = line.slots.length === 3;
                          const isSingle = line.slots.length === 1;
                          return (
                            <div key={line.lineTitle} className="space-y-1">
                              <div className="text-center text-[10px] font-bold uppercase tracking-wider text-[#FF4D58]">
                                {line.lineTitle}
                              </div>
                              <div
                                className={
                                  isThree
                                    ? 'grid grid-cols-1 gap-1.5 sm:grid-cols-3'
                                    : 'flex flex-wrap justify-center gap-1.5'
                                }
                              >
                                {line.slots.map((slot) => {
                                  const player = form.confirmedStartingXI.homePlayers[slot.slotIndex] ?? '';
                                  return (
                                    <div
                                      key={slot.slotIndex}
                                      className={`flex items-center gap-1 ${
                                        isThree
                                          ? 'w-full'
                                          : isSingle
                                            ? 'w-full sm:w-[calc(50%-0.1875rem)]'
                                            : 'w-full sm:w-[calc(50%-0.1875rem)]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-sm border border-[#2A3B5B] bg-[#192742] text-[10px] font-bold text-slate-200 ${
                                          isThree ? 'min-w-[34px] px-1' : 'min-w-[42px] px-1.5'
                                        }`}
                                      >
                                        {slot.roleLabel}
                                      </span>
                                      <select
                                        aria-label={`Home ${homeClub || 'Team'} ${slot.roleLabel} Player ${slot.slotIndex + 1}`}
                                        value={player}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setForm((p) => {
                                            const prevXI = p.confirmedStartingXI.homePlayers;
                                            const next = [...prevXI];
                                            next[slot.slotIndex] = val;
                                            const currentHomeClub =
                                              p.homeAway === 'Away' ? p.opponent : p.team;
                                            return {
                                              ...p,
                                              confirmedStartingXI: {
                                                ...p.confirmedStartingXI,
                                                homePlayers: next,
                                              },
                                              substitutions: syncTeamSubstitutions(
                                                p,
                                                currentHomeClub,
                                                next,
                                                prevXI
                                              ),
                                            };
                                          });
                                        }}
                                        className={miniSelectCls}
                                      >
                                        <option value="">
                                          {homeClub
                                            ? `Select ${slot.roleLabel}`
                                            : 'Select Home Team First'}
                                        </option>
                                        {renderRosterOptions(
                                          homeClub,
                                          player,
                                          homeSelectedSet,
                                          slot.preferredPos,
                                          slot.preferredPos === 'GK' ? 'only' : 'exclude'
                                        )}
                                      </select>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* AWAY Starting XI */}
                    <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-2.5 space-y-2">
                      <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                        <span className="rounded-sm border border-[#2E4166] bg-[#1A2742] px-3 py-1 text-sm font-extrabold tracking-wide text-white">
                          {awayClub || 'Away Team'}
                        </span>
                        {awaySelectedCount > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => {
                                const emptyXI = Array.from({ length: 11 }, () => '');
                                const currentAwayClub = p.homeAway === 'Away' ? p.team : p.opponent;
                                return {
                                  ...p,
                                  confirmedStartingXI: {
                                    ...p.confirmedStartingXI,
                                    awayPlayers: emptyXI,
                                  },
                                  substitutions: syncTeamSubstitutions(p, currentAwayClub, emptyXI),
                                };
                              })
                            }
                            className="absolute right-0 text-[11px] font-semibold text-[#FF5B64] hover:underline"
                          >
                            Clear XI
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="xi-away-club" className="mb-1 block text-[11px] font-semibold text-slate-300">
                            Away Team
                          </label>
                          <select
                            id="xi-away-club"
                            value={awayClub}
                            onChange={(e) => {
                              const nextClub = e.target.value as EplTeam | '';
                              setForm((p) => {
                                const prevAwayClub = p.homeAway === 'Away' ? p.team : p.opponent;
                                const changed = prevAwayClub !== nextClub;
                                const emptyXI = Array.from({ length: 11 }, () => '');
                                if (p.homeAway === 'Away') {
                                  return {
                                    ...p,
                                    team: nextClub,
                                    coachName: nextClub ? EPL_2026_27_ROSTERS[nextClub].coach : '',
                                    confirmedStartingXI: changed
                                      ? { ...p.confirmedStartingXI, awayPlayers: emptyXI }
                                      : p.confirmedStartingXI,
                                    substitutions: changed
                                      ? (p.substitutions ?? []).filter((s) => s.team !== prevAwayClub)
                                      : p.substitutions,
                                  };
                                }
                                return {
                                  ...p,
                                  opponent: nextClub,
                                  opponentStrength: '',
                                  opponentCoachName: nextClub ? EPL_2026_27_ROSTERS[nextClub].coach : '',
                                  confirmedStartingXI: changed
                                    ? { ...p.confirmedStartingXI, awayPlayers: emptyXI }
                                    : p.confirmedStartingXI,
                                  substitutions: changed
                                    ? (p.substitutions ?? []).filter((s) => s.team !== prevAwayClub)
                                    : p.substitutions,
                                };
                              });
                            }}
                            className={miniSelectCls}
                          >
                            <option value="">Select Away Team</option>
                            {EPL_TEAMS.filter((t) => t !== homeClub).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="xi-away-formation" className="mb-1 block text-[11px] font-semibold text-slate-300">
                            Away Formation
                          </label>
                          <select
                            id="xi-away-formation"
                            value={awayFormation}
                            onChange={(e) => {
                              const val = e.target.value;
                              setForm((p) =>
                                p.homeAway === 'Away'
                                  ? { ...p, formation: val }
                                  : { ...p, opponentFormation: val }
                              );
                            }}
                            className={miniSelectCls}
                          >
                            <option value="">Select Formation</option>
                            {awayFormation &&
                              !FORMATIONS.includes(awayFormation as (typeof FORMATIONS)[number]) && (
                                <option value={awayFormation}>{awayFormation}</option>
                              )}
                            {FORMATIONS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2.5 rounded-sm border border-[#24344F] bg-[#141F35] p-2.5">
                        {[...awayLines].reverse().map((line) => {
                          const isThree = line.slots.length === 3;
                          const isSingle = line.slots.length === 1;
                          return (
                            <div key={line.lineTitle} className="space-y-1">
                              <div className="text-center text-[10px] font-bold uppercase tracking-wider text-[#FF4D58]">
                                {line.lineTitle}
                              </div>
                              <div
                                className={
                                  isThree
                                    ? 'grid grid-cols-1 gap-1.5 sm:grid-cols-3'
                                    : 'flex flex-wrap justify-center gap-1.5'
                                }
                              >
                                {line.slots.map((slot) => {
                                  const player = form.confirmedStartingXI.awayPlayers[slot.slotIndex] ?? '';
                                  return (
                                    <div
                                      key={slot.slotIndex}
                                      className={`flex items-center gap-1 ${
                                        isThree
                                          ? 'w-full'
                                          : isSingle
                                            ? 'w-full sm:w-[calc(50%-0.1875rem)]'
                                            : 'w-full sm:w-[calc(50%-0.1875rem)]'
                                      }`}
                                    >
                                      <span
                                        className={`inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-sm border border-[#2A3B5B] bg-[#192742] text-[10px] font-bold text-slate-200 ${
                                          isThree ? 'min-w-[34px] px-1' : 'min-w-[42px] px-1.5'
                                        }`}
                                      >
                                        {slot.roleLabel}
                                      </span>
                                      <select
                                        aria-label={`Away ${awayClub || 'Team'} ${slot.roleLabel} Player ${slot.slotIndex + 1}`}
                                        value={player}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setForm((p) => {
                                            const prevXI = p.confirmedStartingXI.awayPlayers;
                                            const next = [...prevXI];
                                            next[slot.slotIndex] = val;
                                            const currentAwayClub =
                                              p.homeAway === 'Away' ? p.team : p.opponent;
                                            return {
                                              ...p,
                                              confirmedStartingXI: {
                                                ...p.confirmedStartingXI,
                                                awayPlayers: next,
                                              },
                                              substitutions: syncTeamSubstitutions(
                                                p,
                                                currentAwayClub,
                                                next,
                                                prevXI
                                              ),
                                            };
                                          });
                                        }}
                                        className={miniSelectCls}
                                      >
                                        <option value="">
                                          {awayClub
                                            ? `Select ${slot.roleLabel}`
                                            : 'Select Away Team First'}
                                        </option>
                                        {renderRosterOptions(
                                          awayClub,
                                          player,
                                          awaySelectedSet,
                                          slot.preferredPos,
                                          slot.preferredPos === 'GK' ? 'only' : 'exclude'
                                        )}
                                      </select>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
        </section>

          {/* Substitutions (Bench - Compact HOME | AWAY two-box layout with Promote to XI) */}
          {(() => {
            const isTeamAway = form.homeAway === 'Away';
            const homeClub: EplTeam | '' = isTeamAway ? form.opponent : form.team;
            const awayClub: EplTeam | '' = isTeamAway ? form.team : form.opponent;
            const homeFormation = isTeamAway ? (form.opponentFormation ?? '') : form.formation;
            const awayFormation = isTeamAway ? form.formation : (form.opponentFormation ?? '');

            const homeStarterSet = new Set(form.confirmedStartingXI.homePlayers.filter(Boolean));
            const awayStarterSet = new Set(form.confirmedStartingXI.awayPlayers.filter(Boolean));

            const allSubs = form.substitutions ?? [];
            const homeBench = homeClub ? allSubs.filter((s) => s.team === homeClub) : [];
            const awayBench = awayClub ? allSubs.filter((s) => s.team === awayClub) : [];

            const allSuspended = form.suspendedPlayers ?? [];
            const homeSuspended = homeClub ? allSuspended.filter((s) => s.team === homeClub) : [];
            const awaySuspended = awayClub ? allSuspended.filter((s) => s.team === awayClub) : [];

            const moveBenchPlayerToXI = (
              side: 'home' | 'away',
              sub: SubstitutionEntry,
              explicitSlotIndex?: number
            ) => {
              const club = side === 'home' ? homeClub : awayClub;
              const formation = side === 'home' ? homeFormation : awayFormation;
              if (!club || !sub.playerName) return;

              const currentPlayers =
                side === 'home'
                  ? form.confirmedStartingXI.homePlayers
                  : form.confirmedStartingXI.awayPlayers;

              const lines = getFormationLines(formation);
              const allSlots = lines.flatMap((l) => l.slots);
              const playerPos = EPL_2026_27_ROSTERS[club]?.players.find(
                (pl) => pl.name === sub.playerName
              )?.position;

              let targetSlot = explicitSlotIndex;
              if (targetSlot === undefined) {
                const matchingEmpty = allSlots.find(
                  (sl) => sl.preferredPos === playerPos && !currentPlayers[sl.slotIndex]
                );
                const anyEmpty = allSlots.find((sl) => !currentPlayers[sl.slotIndex]);
                targetSlot = matchingEmpty?.slotIndex ?? anyEmpty?.slotIndex;
              }

              if (targetSlot === undefined) {
                setSwapTargetSubId((prevId) => (prevId === sub.id ? null : sub.id));
                return;
              }

              const slotIdx = targetSlot;
              setForm((p) => {
                const prevXI =
                  side === 'home'
                    ? p.confirmedStartingXI.homePlayers
                    : p.confirmedStartingXI.awayPlayers;
                const replacedPlayer = prevXI[slotIdx] ?? '';
                const nextXI = [...prevXI];
                nextXI[slotIdx] = sub.playerName;

                let nextSubs = (p.substitutions ?? []).filter((s) => s.id !== sub.id);
                if (replacedPlayer && !nextSubs.some((s) => s.team === club && s.playerName === replacedPlayer)) {
                  const replacedPos = EPL_2026_27_ROSTERS[club]?.players.find(
                    (pl) => pl.name === replacedPlayer
                  )?.position;
                  nextSubs = [
                    ...nextSubs,
                    {
                      id: `sub_${club}_swap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                      team: club,
                      playerName: replacedPlayer,
                      roleNote: replacedPos ? `Bench (${replacedPos})` : 'Bench',
                    },
                  ];
                }

                return {
                  ...p,
                  confirmedStartingXI:
                    side === 'home'
                      ? { ...p.confirmedStartingXI, homePlayers: nextXI }
                      : { ...p.confirmedStartingXI, awayPlayers: nextXI },
                  substitutions: nextSubs,
                };
              });
              setSwapTargetSubId(null);
            };

            const renderBenchBox = (
              side: 'home' | 'away',
              club: EplTeam | '',
              benchList: SubstitutionEntry[],
              starterSet: Set<string>,
              suspendedList: SuspendedPlayerEntry[],
              xiPlayers: string[],
              formation: string
            ) => {
              const excludedForAdd = new Set<string>([
                ...starterSet,
                ...benchList.map((b) => b.playerName).filter(Boolean),
                ...suspendedList.map((s) => s.playerName).filter(Boolean),
              ]);
              const slots = getFormationLines(formation).flatMap((l) => l.slots);
              const roster = club ? EPL_2026_27_ROSTERS[club]?.players ?? [] : [];

              return (
                <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-2.5 space-y-2">
                  <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                    <span
                      className={`rounded-sm px-3 py-1 text-sm font-extrabold tracking-wide text-white ${
                        side === 'home' ? 'bg-[#D9232E]' : 'border border-[#2E4166] bg-[#1A2742]'
                      }`}
                    >
                      {club || (side === 'home' ? 'Home Team' : 'Away Team')}
                    </span>
                    {club && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            substitutions: syncTeamSubstitutions(p, club, xiPlayers, xiPlayers, true),
                          }))
                        }
                        className="absolute right-0 text-[11px] font-semibold text-[#FF4D58] hover:text-white hover:underline"
                      >
                        Auto Fill
                      </button>
                    )}
                  </div>

                  <select
                    aria-label={`Add ${side} bench player`}
                    value=""
                    disabled={!club}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val || !club) return;
                      const pos = roster.find((pl) => pl.name === val)?.position;
                      const entry: SubstitutionEntry = {
                        id: `sub_${club}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        team: club,
                        playerName: val,
                        roleNote: pos ? `Bench (${pos})` : 'Bench',
                      };
                      setForm((p) => ({
                        ...p,
                        substitutions: [...(p.substitutions ?? []), entry],
                      }));
                    }}
                    className="h-[32px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-[11px] text-slate-100 focus:border-[#D9232E] focus:outline-none disabled:opacity-50"
                  >
                    <option value="">
                      {club ? `+ Add ${club} Bench Player` : `Select ${side === 'home' ? 'Home' : 'Away'} Team First`}
                    </option>
                    {renderRosterOptions(club, '', excludedForAdd)}
                  </select>

                  {benchList.length === 0 ? (
                    <p className="rounded-sm border border-dashed border-[#253552] bg-[#111A2B] px-2 py-1.5 text-center text-[11px] text-slate-400">
                      {club
                        ? 'Remaining squad players appear here automatically when XI is picked.'
                        : `Select ${side === 'home' ? 'Home' : 'Away'} Team above.`}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 xl:grid-cols-3">
                      {benchList.map((sub) => {
                        const pos = roster.find((pl) => pl.name === sub.playerName)?.position;
                        const isSwapping = swapTargetSubId === sub.id;
                        return (
                          <div
                            key={sub.id}
                            className="rounded-sm border border-[#24344F] bg-[#111A2B] px-2 py-1 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="min-w-0 flex-1 truncate font-semibold leading-tight text-slate-100">
                                {sub.playerName}
                                {pos && (
                                  <span className="ml-1 text-[9px] font-bold text-slate-400">
                                    ({pos})
                                  </span>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  title="Move to Starting XI"
                                  onClick={() => moveBenchPlayerToXI(side, sub)}
                                  className="inline-flex items-center gap-0.5 rounded-sm bg-amber-500/15 px-1 py-0.5 text-[9px] font-bold text-amber-300 transition-colors hover:bg-[#D9232E] hover:text-white"
                                >
                                  <ArrowUp className="h-2.5 w-2.5" />
                                  <span>XI</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove ${sub.playerName} from bench`}
                                  onClick={() => {
                                    if (swapTargetSubId === sub.id) setSwapTargetSubId(null);
                                    setForm((p) => ({
                                      ...p,
                                      substitutions: (p.substitutions ?? []).filter(
                                        (s) => s.id !== sub.id
                                      ),
                                    }));
                                  }}
                                  className="rounded-sm p-0.5 text-[#FF5B64] hover:bg-red-500/15"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            {isSwapping && (
                              <select
                                aria-label={`Swap ${sub.playerName} into Starting XI`}
                                value=""
                                onChange={(e) => {
                                  const idx = parseInt(e.target.value, 10);
                                  if (!Number.isNaN(idx)) {
                                    moveBenchPlayerToXI(side, sub, idx);
                                  }
                                }}
                                className="mt-1 h-[26px] w-full rounded-sm border border-[#D9232E] bg-[#231424] px-1 text-[10px] font-semibold text-slate-100 focus:outline-none"
                              >
                                <option value="">Swap with XI slot...</option>
                                {slots.map((sl) => (
                                  <option key={sl.slotIndex} value={sl.slotIndex}>
                                    {sl.roleLabel}: {xiPlayers[sl.slotIndex] || 'Empty'}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            };

            const renderSuspendedBox = (
              side: 'home' | 'away',
              club: EplTeam | '',
              suspendedList: SuspendedPlayerEntry[]
            ) => {
              const excludedSuspended = new Set(
                suspendedList.map((s) => s.playerName).filter(Boolean)
              );

              return (
                <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] p-2.5 space-y-2">
                  <div className="flex min-h-[28px] items-center justify-center gap-2">
                    <span
                      className={`rounded-sm px-3 py-1 text-sm font-extrabold tracking-wide text-white ${
                        side === 'home' ? 'bg-[#D9232E]' : 'border border-[#2E4166] bg-[#1A2742]'
                      }`}
                    >
                      {club || (side === 'home' ? 'Home Team' : 'Away Team')}
                    </span>
                  </div>

                  <select
                    aria-label={`Add ${side} suspended player`}
                    value=""
                    disabled={!club}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val || !club) return;
                      const entry: SuspendedPlayerEntry = {
                        id: `susp_${club}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        team: club,
                        playerName: val,
                        reason: '',
                      };
                      setForm((p) => ({
                        ...p,
                        suspendedPlayers: [...(p.suspendedPlayers ?? []), entry],
                        substitutions: (p.substitutions ?? []).filter(
                          (s) => !(s.team === club && s.playerName === val)
                        ),
                      }));
                    }}
                    className="h-[32px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2 text-[11px] text-slate-100 focus:border-[#D9232E] focus:outline-none disabled:opacity-50"
                  >
                    <option value="">
                      {club
                        ? `+ Add ${club} Suspended Player`
                        : `Select ${side === 'home' ? 'Home' : 'Away'} Team First`}
                    </option>
                    {renderRosterOptions(club, '', excludedSuspended)}
                  </select>

                  {suspendedList.length === 0 ? (
                    <p className="rounded-sm border border-dashed border-[#253552] bg-[#111A2B] px-2 py-1.5 text-center text-[11px] text-slate-400">
                      No suspended players added.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {suspendedList.map((susp) => (
                        <div
                          key={susp.id}
                          className="flex items-center gap-1.5 rounded-sm border border-[#24344F] bg-[#111A2B] px-2 py-1 text-[11px]"
                        >
                          <span className="min-w-0 flex-1 truncate font-semibold text-slate-100">
                            {susp.playerName}
                          </span>
                          <input
                            type="text"
                            placeholder="Reason (Red / 5Y)"
                            value={susp.reason}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                suspendedPlayers: (p.suspendedPlayers ?? []).map((s) =>
                                  s.id === susp.id ? { ...s, reason: e.target.value } : s
                                ),
                              }))
                            }
                            className="h-[24px] w-28 sm:w-32 rounded-sm border border-[#253552] bg-[#0B111E] px-1.5 text-[10px] text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label={`Remove suspended player ${susp.playerName}`}
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                suspendedPlayers: (p.suspendedPlayers ?? []).filter(
                                  (s) => s.id !== susp.id
                                ),
                              }))
                            }
                            className="shrink-0 rounded-sm p-0.5 text-[#FF5B64] hover:bg-red-500/15"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            };

            return (
              <>
                {/* Substitutions (Bench) */}
                <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253552] px-4 py-2.5 sm:px-5"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                    }}
                  >
                    <h4 className="font-display text-lg font-extrabold uppercase tracking-wide">
                      <span className="text-white">Substitutions </span>
                      <span className="text-[#FF4D58]">(Bench)</span>
                    </h4>
                    <span className="font-mono-num text-xs font-semibold text-slate-300">
                      {homeBench.length + awayBench.length} players
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {renderBenchBox(
                      'home',
                      homeClub,
                      homeBench,
                      homeStarterSet,
                      homeSuspended,
                      form.confirmedStartingXI.homePlayers,
                      homeFormation
                    )}
                    {renderBenchBox(
                      'away',
                      awayClub,
                      awayBench,
                      awayStarterSet,
                      awaySuspended,
                      form.confirmedStartingXI.awayPlayers,
                      awayFormation
                    )}
                  </div>
                </section>

                {/* Suspended Players */}
                <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253552] px-4 py-2.5 sm:px-5"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
                    }}
                  >
                    <h4 className="font-display text-lg font-extrabold uppercase tracking-wide">
                      <span className="text-white">Suspended </span>
                      <span className="text-[#FF4D58]">Players</span>
                    </h4>
                    <span className="font-mono-num text-xs font-semibold text-slate-300">
                      {homeSuspended.length + awaySuspended.length} players
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {renderSuspendedBox('home', homeClub, homeSuspended)}
                    {renderSuspendedBox('away', awayClub, awaySuspended)}
                  </div>
                </section>
              </>
            );
          })()}

        {/* Injuries & Availability */}
        <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253552] px-4 py-2.5 sm:px-5"
            style={{
              background:
                'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
            }}
          >
            <h4 className="font-display text-lg font-extrabold uppercase tracking-wide">
              <span className="text-white">Injuries &amp; </span>
              <span className="text-[#FF4D58]">Availability</span>
            </h4>
            <button
              type="button"
              onClick={addAbsence}
              className="flex min-h-[30px] items-center gap-1 rounded-sm bg-[#D9232E] px-3 py-1 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Injury</span>
            </button>
          </div>
          {form.injuriesSuspensions.length > 0 && (
            <div className="p-4 sm:p-5 space-y-1.5">
              {form.injuriesSuspensions.map((abs) => (
                <div
                  key={abs.id}
                  className="grid grid-cols-1 gap-1.5 rounded-sm border border-[#1E2B44] bg-[#0D1524] p-2 sm:grid-cols-5"
                >
                  <select
                    aria-label="Injured Player Team"
                    value={abs.team}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        injuriesSuspensions: p.injuriesSuspensions.map((a) =>
                          a.id === abs.id ? { ...a, team: e.target.value as EplTeam | '', playerName: '' } : a
                        ),
                      }))
                    }
                    className={miniSelectCls}
                  >
                    <option value="">Select Team</option>
                    {EPL_TEAMS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Injured Player Name"
                    value={abs.playerName}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        injuriesSuspensions: p.injuriesSuspensions.map((a) =>
                          a.id === abs.id ? { ...a, playerName: e.target.value } : a
                        ),
                      }))
                    }
                    className={miniSelectCls}
                  >
                    <option value="">
                      {abs.team ? 'Select Player' : 'Select Team First'}
                    </option>
                    {renderRosterOptions(abs.team, abs.playerName)}
                  </select>
                  <select
                    aria-label="Injury Status"
                    value={abs.status}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        injuriesSuspensions: p.injuriesSuspensions.map((a) =>
                          a.id === abs.id ? { ...a, status: e.target.value as AbsenceStatus } : a
                        ),
                      }))
                    }
                    className={miniSelectCls}
                  >
                    {ABSENCE_STATUS_OPTIONS.filter(
                      (st) => st !== 'Suspended' || abs.status === 'Suspended'
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Role / Injury Note"
                    value={abs.impactNote}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        injuriesSuspensions: p.injuriesSuspensions.map((a) =>
                          a.id === abs.id ? { ...a, impactNote: e.target.value } : a
                        ),
                      }))
                    }
                    className={miniInputCls}
                  />
                  <button
                    type="button"
                    aria-label="Remove player injury"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        injuriesSuspensions: p.injuriesSuspensions.filter((a) => a.id !== abs.id),
                      }))
                    }
                    className="flex h-[34px] items-center justify-center rounded-sm border border-red-500/30 bg-[#0B111E] text-[#FF5B64] hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bottom Save / Update Action Card */}
        <section className="rounded-lg border border-[#1E2B44] bg-[#111A2B] px-4 py-3 sm:px-5 space-y-2.5">
          {statusMessage && (
            <div
              role="status"
              className={`rounded-sm border px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                statusMessage.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/10 text-red-300'
              }`}
            >
              {statusMessage.text}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[40px] rounded-sm border border-[#253552] bg-[#162136] px-5 py-1.5 text-sm font-semibold text-slate-200 transition-colors hover:border-[#D9232E] hover:text-white"
            >
              Clear
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(true)}
                className="min-h-[40px] rounded-sm bg-red-600 px-5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-red-700"
              >
                Delete
              </button>
            )}
            <button
              type="submit"
              className="min-h-[40px] rounded-sm bg-[#D9232E] px-7 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#EF2B36]"
            >
              {isEditing ? 'Update Record' : 'Save Record'}
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await submitFormRecord();
                if (ok) onNavigate('ai-team');
              }}
              className="min-h-[40px] rounded-sm border border-[#D9232E] bg-[#162136] px-5 py-1.5 text-sm font-bold text-white transition-colors hover:bg-[#D9232E]"
            >
              Save & Open AI Team
            </button>
          </div>
        </section>
      </form>
      )}

      {/* STEP 3: WEEKLY MATCH RECORD INPUT & SAVED MATCH RECORDS (Under Standing Tab) */}
      {activeSection === 'standing' && (
      <section
        ref={weeklySectionRef}
        className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100"
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253552] px-4 py-3.5 sm:px-6"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
              <span className="text-white">Saved Match </span>
              <span className="text-[#FF4D58]">Records</span>
            </h2>
            {editingWeeklyMatch && (
              <span className="rounded-sm border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">
                Editing Week {editingWeeklyMatch.week}
              </span>
            )}
          </div>
          <span className="font-mono-num text-xs font-medium text-slate-300">
            {weeklyMatches.length} {weeklyMatches.length === 1 ? 'match' : 'matches'}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Simple Weekly Match Entry Bar: Home Team 0-0 Away Team | Week (1-38) */}
          <form onSubmit={handleSaveWeeklyScore} className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[1.6fr_0.7fr_auto_0.7fr_1.6fr_1.1fr_auto]">
              <select
                aria-label="Home Team"
                value={weeklyHomeTeam}
                onChange={(e) => setWeeklyHomeTeam(e.target.value as EplTeam | '')}
                className={selectCls}
              >
                <option value="">Home Team</option>
                {EPL_TEAMS.filter(
                  (t) => !usedTeamsInSelectedWeek.has(t) && t !== weeklyAwayTeam
                ).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min="0"
                step="1"
                aria-label="Home Goals"
                placeholder="0"
                value={weeklyHomeGoals}
                onChange={(e) => setWeeklyHomeGoals(e.target.value)}
                className={`${inputCls} text-center font-bold`}
              />

              <div className="hidden lg:flex items-center justify-center font-bold text-slate-500">
                –
              </div>

              <input
                type="number"
                min="0"
                step="1"
                aria-label="Away Goals"
                placeholder="0"
                value={weeklyAwayGoals}
                onChange={(e) => setWeeklyAwayGoals(e.target.value)}
                className={`${inputCls} text-center font-bold`}
              />

              <select
                aria-label="Away Team"
                value={weeklyAwayTeam}
                onChange={(e) => setWeeklyAwayTeam(e.target.value as EplTeam | '')}
                className={selectCls}
              >
                <option value="">Away Team</option>
                {EPL_TEAMS.filter(
                  (t) => !usedTeamsInSelectedWeek.has(t) && t !== weeklyHomeTeam
                ).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <select
                aria-label="Week 1 to 38"
                value={weeklyWeek}
                onChange={(e) => setWeeklyWeek(e.target.value)}
                className={selectCls}
              >
                <option value="">Week *</option>
                {Array.from({ length: 38 }, (_, i) => i + 1)
                  .filter(
                    (w) => (weekMatchCounts.get(w) ?? 0) < 10 || editingWeeklyMatch?.week === w
                  )
                  .map((w) => (
                    <option key={w} value={String(w)}>
                      Week {w}
                    </option>
                  ))}
              </select>

              <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
                <button
                  type="submit"
                  className="min-h-[42px] flex-1 rounded-sm bg-[#D9232E] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36] sm:text-sm"
                >
                  {editingWeeklyMatch ? 'Update' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleClearWeeklyMatch}
                  className="min-h-[42px] rounded-sm border border-[#253552] bg-[#162136] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-[#D9232E] hover:text-white sm:text-sm"
                >
                  {editingWeeklyMatch ? 'Cancel' : 'Clear'}
                </button>
              </div>
            </div>

            {weeklyFeedback && (
              <p
                role="status"
                className={`text-xs font-semibold ${
                  weeklyFeedback.type === 'success' ? 'text-emerald-400' : 'text-[#FF5B64]'
                }`}
              >
                {weeklyFeedback.text}
              </p>
            )}
          </form>

          {/* Saved Weekly Matches Collapsible Arrow-Down */}
          {weeklyMatches.length === 0 ? (
            <div className="rounded-sm border border-dashed border-[#253552] bg-[#0D1524] px-4 py-6 text-center text-sm font-medium text-slate-400">
              No weekly match records saved yet.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-sm border border-[#1E2B44] bg-[#0D1524] overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={showWeeklyList}
                    onClick={() => setShowWeeklyList((v) => !v)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#162238]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        Saved Weeks
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-slate-400">
                        ({groupedWeeklyMatches.length}{' '}
                        {groupedWeeklyMatches.length === 1 ? 'Week' : 'Weeks'} · {weeklyMatches.length}{' '}
                        {weeklyMatches.length === 1 ? 'Match' : 'Matches'})
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-slate-300 transition-transform duration-200 ${
                        showWeeklyList ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showWeeklyList && (
                    <div className="max-h-[440px] overflow-auto border-t border-[#1E2B44] px-3 py-2 sm:px-4">
                      <table className="w-full min-w-[540px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#253552] text-xs font-semibold uppercase tracking-wider text-slate-400">
                            <th className="w-24 py-2 pr-2">Week</th>
                            <th className="px-2 py-2">Home</th>
                            <th className="w-24 px-2 py-2 text-center">Score</th>
                            <th className="px-2 py-2">Away</th>
                            <th className="w-24 pl-2 py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1C2942]">
                          {groupedWeeklyMatches.map(([weekNum, weekRows]) => (
                            <React.Fragment key={weekNum}>
                              {weekRows.map((wm) => {
                                const displayHome = wm.homeAway === 'Home' ? wm.team : wm.opponent;
                                const displayAway = wm.homeAway === 'Home' ? wm.opponent : wm.team;
                                const displayHg = wm.homeAway === 'Home' ? wm.teamGoals : wm.opponentGoals;
                                const displayAg = wm.homeAway === 'Home' ? wm.opponentGoals : wm.teamGoals;
                                const isEditingRow = editingWeeklyMatch?.id === wm.id;
                                return (
                                  <tr
                                    key={wm.id}
                                    className={`transition-colors ${
                                      isEditingRow ? 'bg-[#231424]' : 'hover:bg-[#162238]'
                                    }`}
                                  >
                                    <td className="py-2 pr-2 font-mono-num text-xs font-bold text-slate-400">
                                      Week {wm.week}
                                    </td>
                                    <td className="px-2 py-2 font-semibold text-slate-100">
                                      {displayHome}
                                    </td>
                                    <td className="px-2 py-2 text-center">
                                      <span className="inline-block rounded-sm border border-[#253552] bg-[#162136] px-2.5 py-0.5 font-mono-num text-xs font-bold text-emerald-400">
                                        {displayHg} - {displayAg}
                                      </span>
                                    </td>
                                    <td className="px-2 py-2 font-semibold text-slate-100">
                                      {displayAway}
                                    </td>
                                    <td className="pl-2 py-2 text-right">
                                      <div className="inline-flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          aria-label="Edit weekly match"
                                          title="Edit match"
                                          onClick={() => handleEditWeeklyMatch(wm)}
                                          className={`inline-flex h-8 w-8 items-center justify-center rounded-sm border transition-colors ${
                                            isEditingRow
                                              ? 'border-[#D9232E] bg-[#D9232E] text-white'
                                              : 'border-[#253552] bg-[#162136] text-slate-200 hover:border-[#D9232E] hover:text-white'
                                          }`}
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Delete weekly match"
                                          title="Delete match"
                                          onClick={() => void handleDeleteWeeklyScore(wm)}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-red-500/30 bg-[#0B111E] text-[#FF5B64] hover:bg-red-500/15"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                              {weekRows.length >= 10 && (
                                <tr className="border-t-2 border-b-2 border-emerald-500/50 bg-emerald-500/10">
                                  <td
                                    colSpan={5}
                                    className="px-3 py-2 text-center text-xs font-bold text-emerald-300"
                                  >
                                    ✓ Week {weekNum} — {weekRows.length} / 10 Matches Completed
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
            </div>
          )}
        </div>
      </section>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete Match Record"
        message={`Delete the saved record for ${form.team || 'this team'} vs ${form.opponent || 'opponent'} (${form.matchDate || 'no date'})? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
};
