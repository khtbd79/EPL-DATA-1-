import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowUp, Check, ChevronDown, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import {
  ABSENCE_STATUS_OPTIONS,
  EPL_TEAMS,
  FORMATIONS,
  getFormationLines,
  MOTIVATION_OPTIONS,
  SEASONS,
  type EplTeam,
  type TacticalPosGroup,
} from '../constants/teams';
import { EPL_2026_27_ROSTERS } from '../constants/squads2026_27';
import { buildTeamProfile } from '../engine/aggregator';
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
  MotivationLevel,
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

interface DataEntryViewProps {
  activeSection: WorkspaceSection;
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  onNavigate: (section: NavSection) => void;
  onSaveStanding: (entry: TeamPointsEntry) => Promise<void>;
  onSaveWeeklyMatch: (entry: WeeklyMatchEntry) => Promise<void>;
  onDeleteWeeklyMatch: (id: string) => Promise<void>;
  onSaveRecord: (record: MatchRecord) => Promise<void>;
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
    defensiveErrors: null,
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

type SheetTabKey = 'core' | 'shooting' | 'tactical' | 'homeAway' | 'odds';

interface SheetColumnDef {
  key: string;
  label: string;
  tooltip: string;
  kind: 'number' | 'text' | 'formation' | 'motivation';
  step?: string;
  min?: string;
  max?: string;
  integer?: boolean;
  widthClass: string;
  placeholder?: string;
}

const SHEET_TABS: Array<{ id: SheetTabKey; label: string }> = [
  { id: 'core', label: 'Core Betting' },
  { id: 'shooting', label: 'Shooting & GK' },
  { id: 'tactical', label: 'Tactical & Info' },
  { id: 'homeAway', label: 'Home / Away' },
  { id: 'odds', label: 'Market Odds' },
];

const SHEET_COLUMNS: Record<SheetTabKey, SheetColumnDef[]> = {
  core: [
    { key: 'xg', label: 'xG', tooltip: 'Expected Goals per match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'xga', label: 'xGA', tooltip: 'Expected Goals Conceded per match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'over25Pct', label: 'O2.5%', tooltip: 'Over 2.5 Goals % (0–100)', kind: 'number', step: '0.1', min: '0', max: '100', widthClass: 'w-[68px]' },
    { key: 'bttsPct', label: 'BTTS%', tooltip: 'Both Teams To Score % (0–100)', kind: 'number', step: '0.1', min: '0', max: '100', widthClass: 'w-[68px]' },
    { key: 'firstHalfGoals', label: '1H GF', tooltip: '1st Half Goals Scored / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'firstHalfConceded', label: '1H GA', tooltip: '1st Half Goals Conceded / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'secondHalfGoals', label: '2H GF', tooltip: '2nd Half Goals Scored / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'secondHalfConceded', label: '2H GA', tooltip: '2nd Half Goals Conceded / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[66px]' },
    { key: 'cleanSheets', label: 'CS', tooltip: 'Clean Sheets', kind: 'number', step: '1', min: '0', integer: true, widthClass: 'w-[56px]' },
    { key: 'failedToScore', label: 'FTS', tooltip: 'Failed To Score matches', kind: 'number', step: '1', min: '0', integer: true, widthClass: 'w-[56px]' },
    { key: 'cornersFor', label: 'CRN F', tooltip: 'Corners Won / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[66px]' },
    { key: 'cornersAgainst', label: 'CRN A', tooltip: 'Corners Conceded / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[66px]' },
    { key: 'cardsPerMatch', label: 'CRD', tooltip: 'Cards Committed / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[64px]' },
    { key: 'cardsAgainstPerMatch', label: 'CRD A', tooltip: 'Opponent Cards Drawn / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[66px]' },
  ],
  shooting: [
    { key: 'shots', label: 'SH', tooltip: 'Shots / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'shotsOnTarget', label: 'SOT', tooltip: 'Shots on Target / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'shotsAgainst', label: 'SH A', tooltip: 'Shots Conceded / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'shotsOnTargetAgainst', label: 'SOT A', tooltip: 'Shots on Target Conceded / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[70px]' },
    { key: 'gkSavePct', label: 'GK%', tooltip: 'Goalkeeper Save % (0–100)', kind: 'number', step: '0.1', min: '0', max: '100', widthClass: 'w-[70px]' },
    { key: 'xgot', label: 'xGOT', tooltip: 'Expected Goals on Target For', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[70px]' },
    { key: 'xgotAgainst', label: 'xGOT A', tooltip: 'Expected Goals on Target Conceded', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[72px]' },
    { key: 'bigChancesCreated', label: 'BCC', tooltip: 'Big Chances Created / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'bigChancesMissed', label: 'BCM', tooltip: 'Big Chances Missed / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'defensiveErrors', label: 'ERR', tooltip: 'Defensive Errors / match', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
  ],
  tactical: [
    { key: 'ppda', label: 'PPDA', tooltip: 'Passes Allowed Per Defensive Action', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[68px]' },
    { key: 'opponentPpda', label: 'Opp PPDA', tooltip: 'Opponent PPDA faced', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[78px]' },
    { key: 'possessionPct', label: 'Poss%', tooltip: 'Possession % (0–100)', kind: 'number', step: '0.1', min: '0', max: '100', widthClass: 'w-[68px]' },
    { key: 'formation', label: 'Formation', tooltip: 'Primary Tactical Formation', kind: 'formation', widthClass: 'w-[106px]' },
    { key: 'setPieceGoals', label: 'SetPc', tooltip: 'Set-Piece Goals', kind: 'number', step: '0.1', min: '0', widthClass: 'w-[66px]' },
    { key: 'restDays', label: 'Rest', tooltip: 'Days of Rest', kind: 'number', step: '1', min: '0', integer: true, widthClass: 'w-[60px]' },
    { key: 'motivation', label: 'Motiv.', tooltip: 'Match / Season Motivation', kind: 'motivation', widthClass: 'w-[122px]' },
    { key: 'coachName', label: 'Coach', tooltip: 'Head Coach Name', kind: 'text', widthClass: 'w-[148px]', placeholder: 'Coach' },
  ],
  homeAway: [
    { key: 'h_gs', label: 'H GF/M', tooltip: 'Home Goals Scored / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[76px]' },
    { key: 'h_gc', label: 'H GA/M', tooltip: 'Home Goals Conceded / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[76px]' },
    { key: 'h_ppg', label: 'H PPG', tooltip: 'Home Points Per Game', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[74px]' },
    { key: 'h_pos', label: 'H Pos', tooltip: 'Home Table Position (1–20)', kind: 'number', step: '1', min: '1', max: '20', integer: true, widthClass: 'w-[68px]' },
    { key: 'a_gs', label: 'A GF/M', tooltip: 'Away Goals Scored / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[76px]' },
    { key: 'a_gc', label: 'A GA/M', tooltip: 'Away Goals Conceded / match', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[76px]' },
    { key: 'a_ppg', label: 'A PPG', tooltip: 'Away Points Per Game', kind: 'number', step: '0.01', min: '0', widthClass: 'w-[74px]' },
    { key: 'a_pos', label: 'A Pos', tooltip: 'Away Table Position (1–20)', kind: 'number', step: '1', min: '1', max: '20', integer: true, widthClass: 'w-[68px]' },
  ],
  odds: [
    { key: 'odd_homeWin', label: '1', tooltip: 'Home Win Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[68px]' },
    { key: 'odd_draw', label: 'X', tooltip: 'Draw Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[68px]' },
    { key: 'odd_awayWin', label: '2', tooltip: 'Away Win Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[68px]' },
    { key: 'odd_over25', label: 'O2.5', tooltip: 'Over 2.5 Goals Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[68px]' },
    { key: 'odd_under25', label: 'U2.5', tooltip: 'Under 2.5 Goals Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[68px]' },
    { key: 'odd_bttsYes', label: 'BTTS Y', tooltip: 'BTTS Yes Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[70px]' },
    { key: 'odd_bttsNo', label: 'BTTS N', tooltip: 'BTTS No Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[70px]' },
    { key: 'odd_doubleChance1X', label: '1X', tooltip: 'Double Chance 1X Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[66px]' },
    { key: 'odd_doubleChanceX2', label: 'X2', tooltip: 'Double Chance X2 Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[66px]' },
    { key: 'odd_doubleChance12', label: '12', tooltip: 'Double Chance 12 Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[66px]' },
    { key: 'odd_cornersOverUnder', label: 'CRN O/U', tooltip: 'Corners Over/Under Odds', kind: 'number', step: '0.01', min: '1', widthClass: 'w-[74px]' },
  ],
};

export const DataEntryView: React.FC<DataEntryViewProps> = ({
  activeSection,
  records,
  standings,
  weeklyMatches,
  onNavigate,
  onSaveStanding,
  onSaveWeeklyMatch,
  onDeleteWeeklyMatch,
  onSaveRecord,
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
  const [activeSheetTab, setActiveSheetTab] = useState<SheetTabKey>('core');
  const [sheetDrafts, setSheetDrafts] = useState<Partial<Record<EplTeam, Record<string, string>>>>({});
  const [sheetManualKeys, setSheetManualKeys] = useState<Partial<Record<EplTeam, Set<string>>>>({});
  const [dirtySheetTeams, setDirtySheetTeams] = useState<Set<EplTeam>>(() => new Set());
  const [sheetStatus, setSheetStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingSheet, setSavingSheet] = useState(false);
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

  const handleLoadRecord = (rec: MatchRecord) => {
    const isPreset = FORMATIONS.includes(rec.formation as (typeof FORMATIONS)[number]) || rec.formation === '';
    setFormationMode(isPreset ? 'preset' : 'custom');
    setManualFields(new Set());
    setForm({
      ...rec,
      opponentFormation: rec.opponentFormation ?? '',
      coachName: rec.coachName ?? (rec.team ? EPL_2026_27_ROSTERS[rec.team].coach : ''),
      opponentCoachName: rec.opponentCoachName ?? (rec.opponent ? EPL_2026_27_ROSTERS[rec.opponent].coach : ''),
      suspendedPlayers: rec.suspendedPlayers ?? [],
      substitutions: rec.substitutions ?? [],
      confirmedStartingXI: {
        homePlayers: Array.from({ length: 11 }, (_, i) => rec.confirmedStartingXI?.homePlayers?.[i] ?? ''),
        awayPlayers: Array.from({ length: 11 }, (_, i) => rec.confirmedStartingXI?.awayPlayers?.[i] ?? ''),
      },
    });
    if (rec.team) {
      const recPerf: VenuePerfDraft = {
        last5: rec.last5Matches,
        goalsScored: rec.goalsScored,
        goalsConceded: rec.goalsConceded,
        pointsPerGame: rec.pointsPerGame,
        leaguePosition: rec.leaguePosition,
      };
      if (rec.homeAway === 'Away') {
        setAwayPerf(recPerf);
        setHomePerf(deriveVenuePerf(rec.team, 'Home', standings, weeklyMatches, records));
      } else {
        setHomePerf(recPerf);
        setAwayPerf(deriveVenuePerf(rec.team, 'Away', standings, weeklyMatches, records));
      }
    }
    setIsEditing(true);
    setStatusMessage(null);
    onNavigate(rec.opponent ? 'formation' : 'data-entry');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const teamReadinessMap = useMemo(() => {
    const map = new Map<EplTeam, 'ready' | 'partial' | 'empty'>();
    for (const club of EPL_TEAMS) {
      const clubRecords = records.filter((r) => r.team === club);
      const hasXg = clubRecords.some((r) => r.xg !== null);
      const hasXga = clubRecords.some((r) => r.xga !== null);
      const hasExtra = clubRecords.some(
        (r) => r.firstHalfGoals !== null || r.cornersFor !== null || (r.cardsPerMatch ?? null) !== null
      );
      if (hasXg && hasXga && hasExtra) {
        map.set(club, 'ready');
      } else {
        const st = standingsMap.get(club);
        const hasStanding = Boolean(st && ((st.played ?? 0) > 0 || (st.home?.played ?? 0) > 0));
        const hasWeekly = weeklyMatches.some((w) => w.team === club || w.opponent === club);
        if (clubRecords.length > 0 || hasStanding || hasWeekly) {
          map.set(club, 'partial');
        } else {
          map.set(club, 'empty');
        }
      }
    }
    return map;
  }, [records, standingsMap, weeklyMatches]);

  const readyTeamsCount = useMemo(
    () => Array.from(teamReadinessMap.values()).filter((v) => v === 'ready').length,
    [teamReadinessMap]
  );

  // Compute baseline auto-filled spreadsheet values for all 20 EPL teams from existing app data
  const sheetBaselineMap = useMemo(() => {
    const out = {} as Record<EplTeam, { values: Record<string, string>; autoKeys: Set<string> }>;

    for (const club of EPL_TEAMS) {
      const derivedHome = deriveVenuePerf(club, 'Home', standings, weeklyMatches, records);
      const derivedAway = deriveVenuePerf(club, 'Away', standings, weeklyMatches, records);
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

      const savedOppFormation =
        records.find((r) => r.opponent === club && r.opponentFormation?.trim())?.opponentFormation?.trim() ?? '';

      const resolvedCleanSheets = profile.cleanSheets ?? weeklyCleanSheets ?? standingCleanSheets;
      const resolvedFailedToScore = profile.failedToScore ?? weeklyFailedToScore ?? standingFailedToScore;
      const resolvedFormation = profile.formation || savedOppFormation || '';
      const resolvedCoachName = profile.coachName || EPL_2026_27_ROSTERS[club].coach;

      const values: Record<string, string> = {
        xg: numVal(profile.xg),
        xga: numVal(profile.xga),
        over25Pct: numVal(profile.over25Pct),
        bttsPct: numVal(profile.bttsPct),
        firstHalfGoals: numVal(profile.firstHalfGoals),
        firstHalfConceded: numVal(profile.firstHalfConceded),
        secondHalfGoals: numVal(profile.secondHalfGoals),
        secondHalfConceded: numVal(profile.secondHalfConceded),
        cleanSheets: numVal(resolvedCleanSheets),
        failedToScore: numVal(resolvedFailedToScore),
        cornersFor: numVal(profile.cornersFor),
        cornersAgainst: numVal(profile.cornersAgainst),
        cardsPerMatch: numVal(profile.cardsPerMatch),
        cardsAgainstPerMatch: numVal(profile.cardsAgainstPerMatch),
        shots: numVal(profile.shots),
        shotsOnTarget: numVal(profile.shotsOnTarget),
        shotsAgainst: numVal(profile.shotsAgainst),
        shotsOnTargetAgainst: numVal(profile.shotsOnTargetAgainst),
        gkSavePct: numVal(profile.gkSavePct),
        xgot: numVal(profile.xgot),
        xgotAgainst: numVal(profile.xgotAgainst),
        bigChancesCreated: numVal(profile.bigChancesCreated),
        bigChancesMissed: numVal(profile.bigChancesMissed),
        defensiveErrors: numVal(profile.defensiveErrors),
        ppda: numVal(profile.ppda),
        opponentPpda: numVal(profile.opponentPpda),
        possessionPct: numVal(profile.possessionPct),
        formation: resolvedFormation,
        setPieceGoals: numVal(profile.setPieceGoals),
        restDays: numVal(profile.restDays),
        motivation: profile.motivation ?? '',
        coachName: resolvedCoachName,
        h_gs: numVal(derivedHome.goalsScored),
        h_gc: numVal(derivedHome.goalsConceded),
        h_ppg: numVal(derivedHome.pointsPerGame),
        h_pos: numVal(derivedHome.leaguePosition),
        a_gs: numVal(derivedAway.goalsScored),
        a_gc: numVal(derivedAway.goalsConceded),
        a_ppg: numVal(derivedAway.pointsPerGame),
        a_pos: numVal(derivedAway.leaguePosition),
        odd_homeWin: numVal(profile.marketOdds?.homeWin ?? null),
        odd_draw: numVal(profile.marketOdds?.draw ?? null),
        odd_awayWin: numVal(profile.marketOdds?.awayWin ?? null),
        odd_over25: numVal(profile.marketOdds?.over25 ?? null),
        odd_under25: numVal(profile.marketOdds?.under25 ?? null),
        odd_bttsYes: numVal(profile.marketOdds?.bttsYes ?? null),
        odd_bttsNo: numVal(profile.marketOdds?.bttsNo ?? null),
        odd_doubleChance1X: numVal(profile.marketOdds?.doubleChance1X ?? null),
        odd_doubleChanceX2: numVal(profile.marketOdds?.doubleChanceX2 ?? null),
        odd_doubleChance12: numVal(profile.marketOdds?.doubleChance12 ?? null),
        odd_cornersOverUnder: numVal(profile.marketOdds?.cornersOverUnder ?? null),
      };

      const autoKeys = new Set<string>();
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
    const manualSet = sheetManualKeys[club];

    const pctChecks: Array<[string, string]> = [
      ['over25Pct', 'Over 2.5 %'],
      ['bttsPct', 'BTTS %'],
      ['gkSavePct', 'GK Save %'],
      ['possessionPct', 'Possession %'],
    ];
    for (const [k, label] of pctChecks) {
      const n = parseNum(draft[k] ?? '');
      if (n !== null && (n < 0 || n > 100)) {
        setSheetStatus({ type: 'error', text: `${club}: ${label} must be between 0 and 100.` });
        return false;
      }
    }
    const posChecks: Array<[string, string]> = [
      ['h_pos', 'Home Position'],
      ['a_pos', 'Away Position'],
    ];
    for (const [k, label] of posChecks) {
      const n = parseNum(draft[k] ?? '', true);
      if (n !== null && (n < 1 || n > 20)) {
        setSheetStatus({ type: 'error', text: `${club}: ${label} must be between 1 and 20.` });
        return false;
      }
    }

    const existingHomeRec = records.find(
      (r) => r.team === club && !r.opponent.trim() && (r.homeAway === 'Home' || r.homeAway === '')
    );
    const existingAwayRec = records.find(
      (r) => r.team === club && !r.opponent.trim() && r.homeAway === 'Away'
    );
    const derivedHome = deriveVenuePerf(club, 'Home', standings, weeklyMatches, records);
    const derivedAway = deriveVenuePerf(club, 'Away', standings, weeklyMatches, records);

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
      last5Matches: baseHome.last5Matches.some((t) => t !== '')
        ? baseHome.last5Matches
        : derivedHome.last5,
      goalsScored: parseNum(draft.h_gs ?? ''),
      goalsConceded: parseNum(draft.h_gc ?? ''),
      pointsPerGame: parseNum(draft.h_ppg ?? ''),
      leaguePosition: parseNum(draft.h_pos ?? '', true),
      xg: parseNum(draft.xg ?? ''),
      xga: parseNum(draft.xga ?? ''),
      over25Pct: parseNum(draft.over25Pct ?? ''),
      bttsPct: parseNum(draft.bttsPct ?? ''),
      firstHalfGoals: parseNum(draft.firstHalfGoals ?? ''),
      firstHalfConceded: parseNum(draft.firstHalfConceded ?? ''),
      secondHalfGoals: parseNum(draft.secondHalfGoals ?? ''),
      secondHalfConceded: parseNum(draft.secondHalfConceded ?? ''),
      cleanSheets: parseNum(draft.cleanSheets ?? '', true),
      failedToScore: parseNum(draft.failedToScore ?? '', true),
      cornersFor: parseNum(draft.cornersFor ?? ''),
      cornersAgainst: parseNum(draft.cornersAgainst ?? ''),
      cardsPerMatch: parseNum(draft.cardsPerMatch ?? ''),
      cardsAgainstPerMatch: parseNum(draft.cardsAgainstPerMatch ?? ''),
      shots: parseNum(draft.shots ?? ''),
      shotsOnTarget: parseNum(draft.shotsOnTarget ?? ''),
      shotsAgainst: parseNum(draft.shotsAgainst ?? ''),
      shotsOnTargetAgainst: parseNum(draft.shotsOnTargetAgainst ?? ''),
      gkSavePct: parseNum(draft.gkSavePct ?? ''),
      xgot: parseNum(draft.xgot ?? ''),
      xgotAgainst: parseNum(draft.xgotAgainst ?? ''),
      bigChancesCreated: parseNum(draft.bigChancesCreated ?? ''),
      bigChancesMissed: parseNum(draft.bigChancesMissed ?? ''),
      defensiveErrors: parseNum(draft.defensiveErrors ?? ''),
      ppda: parseNum(draft.ppda ?? ''),
      opponentPpda: parseNum(draft.opponentPpda ?? ''),
      possessionPct: parseNum(draft.possessionPct ?? ''),
      formation: (draft.formation ?? '').trim(),
      setPieceGoals: parseNum(draft.setPieceGoals ?? ''),
      restDays: parseNum(draft.restDays ?? '', true),
      motivation: (draft.motivation ?? '') as MotivationLevel | '',
      coachName: (draft.coachName ?? '').trim(),
      marketOdds: {
        homeWin: parseNum(draft.odd_homeWin ?? ''),
        draw: parseNum(draft.odd_draw ?? ''),
        awayWin: parseNum(draft.odd_awayWin ?? ''),
        over25: parseNum(draft.odd_over25 ?? ''),
        under25: parseNum(draft.odd_under25 ?? ''),
        bttsYes: parseNum(draft.odd_bttsYes ?? ''),
        bttsNo: parseNum(draft.odd_bttsNo ?? ''),
        doubleChance1X: parseNum(draft.odd_doubleChance1X ?? ''),
        doubleChanceX2: parseNum(draft.odd_doubleChanceX2 ?? ''),
        doubleChance12: parseNum(draft.odd_doubleChance12 ?? ''),
        cornersOverUnder: parseNum(draft.odd_cornersOverUnder ?? ''),
      },
      createdAt: existingHomeRec?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    try {
      await onSaveRecord(homePayload);

      const awayTouched = ['a_gs', 'a_gc', 'a_ppg', 'a_pos'].some(
        (k) => Boolean(manualSet?.has(k)) || (draft[k] ?? '') !== (baseline.values[k] ?? '')
      );
      if (awayTouched || existingAwayRec) {
        const baseAway = existingAwayRec ?? createEmptyForm(club);
        const awayPayload: MatchRecord = {
          ...baseAway,
          team: club,
          opponent: '',
          homeAway: 'Away',
          homeAwayPerformance: 'Away',
          matchResult: baseAway.matchResult || 'Upcoming',
          matchDate: baseAway.matchDate || homePayload.matchDate,
          last5Matches: baseAway.last5Matches.some((t) => t !== '')
            ? baseAway.last5Matches
            : derivedAway.last5,
          goalsScored: parseNum(draft.a_gs ?? ''),
          goalsConceded: parseNum(draft.a_gc ?? ''),
          pointsPerGame: parseNum(draft.a_ppg ?? ''),
          leaguePosition: parseNum(draft.a_pos ?? '', true),
          coachName: homePayload.coachName,
          createdAt: existingAwayRec?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        await onSaveRecord(awayPayload);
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
  const submitFormRecord = async () => {
    setStatusMessage(null);

    if (!form.team) {
      setStatusMessage({ type: 'error', text: 'Please select a Team.' });
      return;
    }
    if (!form.opponent) {
      setStatusMessage({ type: 'error', text: 'Please select an Away Team.' });
      return;
    }
    if (form.team === form.opponent) {
      setStatusMessage({ type: 'error', text: 'Team and Opponent cannot be the same club.' });
      return;
    }

    const effectiveMatchDate =
      form.matchDate || new Date().toISOString().slice(0, 10);
    const effectiveHomeAway: HomeAway = form.homeAway || 'Home';
    const effectiveMatchResult = form.matchResult || 'Upcoming';

    const activePerf = effectiveHomeAway === 'Away' ? awayPerf : homePerf;
    const effectivePos = activePerf.leaguePosition ?? form.leaguePosition;

    if (effectivePos !== null && (effectivePos < 1 || effectivePos > 20)) {
      setStatusMessage({ type: 'error', text: 'League Position must be between 1 and 20.' });
      return;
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

      setManualFields(new Set());
      setStatusMessage({
        type: 'success',
        text: isEditing ? `Updated match record for ${savedTeam}.` : `Saved match record for ${savedTeam}.`,
      });
      if (!isEditing) {
        setForm(createEmptyForm(savedTeam));
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save match record.',
      });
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
    'min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none font-mono-num';
  const compactInputCls =
    'h-[22px] w-full rounded border border-[#DECBB5] bg-white px-1 text-center text-[11px] font-semibold text-[#181A1F] placeholder:text-[#A3988C] focus:border-[#D9A418] focus:outline-none font-mono-num [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';
  const selectCls =
    'min-h-[42px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm text-[#181A1F] focus:border-[#D9A418] focus:outline-none';
  const miniSelectCls =
    'h-[34px] w-full rounded-lg border border-[#DECBB5] bg-white px-2 text-xs text-[#181A1F] focus:border-[#D9A418] focus:outline-none disabled:opacity-60';
  const miniInputCls =
    'h-[34px] w-full rounded-lg border border-[#DECBB5] bg-white px-2 text-xs text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none font-mono-num';
  const labelCls = 'mb-1.5 block text-xs font-semibold text-[#4A433B]';

  return (
    <div className="space-y-5">
      {/* STEP 1: PREMIER LEAGUE STANDING (Standing Tab) */}
      {activeSection === 'standing' && (
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2 sm:px-5">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#EAB308]" />
            <h1 className="text-sm font-bold text-[#EAB308] sm:text-base">
              Premier League Standing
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
              className={`inline-flex h-[28px] items-center gap-1 rounded-full px-3 text-[11px] font-bold transition-colors ${
                showEnterScores
                  ? 'bg-[#181A1F] text-[#F6C945]'
                  : 'border border-[#DECBB5] bg-white text-[#181A1F] hover:bg-[#F3E5D3]'
              }`}
            >
              <ArrowDownUp className="h-3 w-3" />
              <span>Enter Scores</span>
            </button>

            <div className="inline-flex rounded-full border border-[#DECBB5] bg-white p-0.5" role="group" aria-label="Standings Split">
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
                  className={`h-[24px] rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                    standingSplit === key
                      ? 'bg-[#F6C945] text-[#181A1F]'
                      : 'text-[#5E564D] hover:text-[#181A1F]'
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
            className="border-b border-[#E2D0BA] bg-[#FCEAD7] px-4 py-4 sm:px-6"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#EAB308]">
                Record Match Result (Updates Overall &amp; Home/Away Standings)
              </div>
              <button
                type="button"
                onClick={() => setShowEnterScores(false)}
                className="text-xs font-semibold text-[#5E564D] hover:text-[#181A1F]"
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
                  className="min-h-[42px] w-full rounded-full bg-[#F6C945] px-4 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] sm:text-sm"
                >
                  Apply Score
                </button>
              </div>
            </div>

            {scoreFeedback && (
              <p
                role="status"
                className={`mt-3 text-xs font-semibold ${
                  scoreFeedback.type === 'success' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {scoreFeedback.text}
              </p>
            )}
          </form>
        )}

        <div className="px-3 py-1.5 sm:px-5 sm:py-2 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2D0BA] text-[11px] font-semibold uppercase tracking-wide text-[#5E564D]">
                <th className="w-9 py-1.5 pr-1.5 text-center">#</th>
                <th className="min-w-[140px] px-1.5 py-1.5">Club</th>
                <th className="w-11 px-0.5 py-1.5 text-center">MP</th>
                <th className="w-11 px-0.5 py-1.5 text-center">W</th>
                <th className="w-11 px-0.5 py-1.5 text-center">D</th>
                <th className="w-11 px-0.5 py-1.5 text-center">L</th>
                <th className="w-11 px-0.5 py-1.5 text-center">GF</th>
                <th className="w-11 px-0.5 py-1.5 text-center">GA</th>
                <th className="w-11 px-0.5 py-1.5 text-center">GD</th>
                <th className="w-12 px-0.5 py-1.5 text-center">PTS</th>
                <th className="w-32 px-1.5 py-1.5 text-center">Recent Form</th>
                <th className="w-24 pl-1.5 py-1.5 text-right">Select</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D8C5]">
              {rankedTeams.map((row) => {
                const isSelected = form.team === row.team;
                const draftKey = `${standingSplit}:${row.team}`;
                const draft = draftStandings[draftKey] ?? splitToDraft(row);

                const rankBadgeClass =
                  row.rank === null
                    ? 'text-[#786F65]'
                    : row.rank <= 4
                      ? 'bg-emerald-100 text-[#15803D] border border-emerald-300'
                      : row.rank <= 6
                        ? 'bg-amber-100 text-[#B45309] border border-amber-300'
                        : row.rank >= 18
                          ? 'bg-red-100 text-[#B91C1C] border border-red-300'
                          : 'bg-[#F3E5D3] text-[#181A1F] border border-[#DECBB5]';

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
                      ? 'text-[#15803D]'
                      : gdNum < 0
                        ? 'text-[#B91C1C]'
                        : '';

                return (
                  <tr
                    key={row.team}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#FCEAD7]' : 'hover:bg-[#F4E6D4]'
                    }`}
                  >
                    <td className="py-[2px] pr-1.5 text-center">
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono-num text-[11px] font-bold ${rankBadgeClass}`}
                      >
                        {row.rank !== null ? row.rank : '—'}
                      </span>
                    </td>
                    <td className="px-1.5 py-[2px]">
                      <button
                        type="button"
                        onClick={() => handleSelectTeamFromTable(row.team, row.rank)}
                        className="text-left text-xs font-bold leading-tight text-[#181A1F] hover:text-[#EAB308]"
                      >
                        {row.team}
                      </button>
                    </td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('played', 'MP')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('won', 'W', true, 'text-[#15803D]')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('drawn', 'D', true, 'text-[#B45309]')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('lost', 'L', true, 'text-[#B91C1C]')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('goalsFor', 'GF')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('goalsAgainst', 'GA')}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('gd', 'GD', false, gdColorClass)}</td>
                    <td className="px-0.5 py-[2px]">{renderCellInput('points', 'PTS', true, 'font-bold')}</td>
                    <td className="px-1.5 py-[2px]">
                      <div className="flex items-center justify-center gap-0.5" title="Click badge to set W / D / L">
                        {row.recentForm.map((token, idx) => (
                          <button
                            key={idx}
                            type="button"
                            aria-label={`${row.team} ${standingSplit} form ${idx + 1}: ${token || 'Empty'}`}
                            onClick={() => handleCycleFormBadge(row.team, idx)}
                            className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold transition-colors ${
                              token === 'W'
                                ? 'bg-[#16A34A] text-white'
                                : token === 'D'
                                  ? 'bg-[#F59E0B] text-[#181A1F]'
                                  : token === 'L'
                                    ? 'bg-[#DC2626] text-white'
                                    : 'border border-[#DECBB5] bg-white text-[#8A8075] hover:bg-[#F3E5D3]'
                            }`}
                          >
                            {token || '—'}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="pl-1.5 py-[2px] text-right">
                      <button
                        type="button"
                        onClick={() => handleSelectTeamFromTable(row.team, row.rank)}
                        className={`inline-flex h-[24px] items-center gap-1 rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                          isSelected
                            ? 'bg-[#181A1F] text-[#F6C945]'
                            : 'bg-[#F6C945] text-[#181A1F] hover:bg-[#E8B832]'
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

      {/* STEP 2: EXCEL-SHEET TEAM DATA ENTRY */}
      {activeSection === 'data-entry' && (
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-bold text-[#EAB308] sm:text-base">
              Team Data Sheet
            </h2>
            <span className="font-mono-num text-xs font-medium text-[#5E564D]">
              {readyTeamsCount} / 20 Ready
            </span>
            {sheetStatus && (
              <span
                role="status"
                className={`text-xs font-semibold ${
                  sheetStatus.type === 'success' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                · {sheetStatus.text}
              </span>
            )}
          </div>

          <div
            className="inline-flex flex-wrap rounded-full border border-[#DECBB5] bg-white p-0.5"
            role="tablist"
            aria-label="Team Data Sheet Categories"
          >
            {SHEET_TABS.map((tab) => {
              const active = activeSheetTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSheetTab(tab.id)}
                  className={`h-[24px] rounded-full px-2.5 text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#F6C945] text-[#181A1F]'
                      : 'text-[#5E564D] hover:text-[#181A1F]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5E564D]">
              <span className="h-3 w-3 rounded border border-[#DECBB5] bg-white" />
              Auto-Filled
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2563EB]">
              <span className="h-3 w-3 rounded border-2 border-[#2563EB] bg-white" />
              Manual
            </span>
            <button
              type="button"
              disabled={savingSheet}
              onClick={commitAllDirtySheetRows}
              className="inline-flex h-[28px] items-center gap-1 rounded-full bg-[#F6C945] px-4 text-[11px] font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] disabled:opacity-60"
            >
              <Check className="h-3 w-3" />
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
              <tr className="border-b border-[#E2D0BA] text-[11px] font-semibold uppercase tracking-wide text-[#5E564D]">
                <th className="sticky left-0 z-20 w-9 min-w-[36px] bg-[#FBF2E6] py-1.5 pr-1 text-center">
                  #
                </th>
                <th className="sticky left-[36px] z-20 min-w-[144px] border-r border-[#E2D0BA] bg-[#FBF2E6] px-2 py-1.5">
                  Team
                </th>
                {SHEET_COLUMNS[activeSheetTab].map((col) => (
                  <th
                    key={col.key}
                    title={col.tooltip}
                    className={`${col.widthClass} px-1 py-1.5 text-center whitespace-nowrap`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D8C5]">
              {rankedTeams.map((row) => {
                const club = row.team;
                const baseline = sheetBaselineMap[club];
                const draft = sheetDrafts[club] ?? baseline.values;
                const manualSet = sheetManualKeys[club];
                const isSelected = form.team === club;
                const isDirty = dirtySheetTeams.has(club);

                const stickyBgCls = isSelected
                  ? 'bg-[#FCEAD7]'
                  : 'bg-[#FBF2E6] group-hover:bg-[#F4E6D4]';

                const rankBadgeClass =
                  row.rank === null
                    ? 'text-[#786F65]'
                    : row.rank <= 4
                      ? 'bg-emerald-100 text-[#15803D] border border-emerald-300'
                      : row.rank <= 6
                        ? 'bg-amber-100 text-[#B45309] border border-amber-300'
                        : row.rank >= 18
                          ? 'bg-red-100 text-[#B91C1C] border border-red-300'
                          : 'bg-[#F3E5D3] text-[#181A1F] border border-[#DECBB5]';

                return (
                  <tr
                    key={club}
                    className={`group transition-colors ${
                      isSelected ? 'bg-[#FCEAD7]' : 'hover:bg-[#F4E6D4]'
                    }`}
                  >
                    <td className={`sticky left-0 z-10 py-[3px] pr-1 text-center transition-colors ${stickyBgCls}`}>
                      <span
                        className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono-num text-[11px] font-bold ${rankBadgeClass}`}
                      >
                        {row.rank !== null ? row.rank : '—'}
                      </span>
                    </td>
                    <td className={`sticky left-[36px] z-10 border-r border-[#E2D0BA] px-2 py-[3px] transition-colors ${stickyBgCls}`}>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, team: club }))}
                        className="flex w-full items-center justify-between gap-1 text-left text-xs font-bold leading-tight text-[#181A1F] hover:text-[#B45309]"
                      >
                        <span className="truncate">{club}</span>
                        {isDirty && (
                          <span className="text-[10px] font-bold text-[#2563EB]" title="Unsaved changes">
                            *
                          </span>
                        )}
                      </button>
                    </td>

                    {SHEET_COLUMNS[activeSheetTab].map((col) => {
                      const val = draft[col.key] ?? '';
                      const isManualCell =
                        !baseline.autoKeys.has(col.key) ||
                        Boolean(manualSet?.has(col.key)) ||
                        val.trim() === '';

                      const cellBorderCls = isManualCell
                        ? '!border-2 !border-[#2563EB]'
                        : 'border border-[#DECBB5]';

                      const baseCellCls = `h-[28px] w-full rounded bg-white px-1 text-[11px] font-semibold text-[#181A1F] placeholder:text-[#A3988C] focus:border-[#D9A418] focus:outline-none ${cellBorderCls}`;

                      if (col.kind === 'formation') {
                        const hasCustom =
                          val !== '' && !FORMATIONS.includes(val as (typeof FORMATIONS)[number]);
                        return (
                          <td key={col.key} className="px-0.5 py-[3px]">
                            <select
                              aria-label={`${club} ${col.tooltip}`}
                              value={val}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                const nextRow = { ...draft, [col.key]: nextVal };
                                handleSheetCellChange(club, col.key, nextVal);
                                void commitSheetRow(club, nextRow);
                              }}
                              className={`${baseCellCls} px-1 text-left`}
                            >
                              <option value="">—</option>
                              {hasCustom && <option value={val}>{val}</option>}
                              {FORMATIONS.map((f) => (
                                <option key={f} value={f}>
                                  {f}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      }

                      if (col.kind === 'motivation') {
                        return (
                          <td key={col.key} className="px-0.5 py-[3px]">
                            <select
                              aria-label={`${club} ${col.tooltip}`}
                              value={val}
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                const nextRow = { ...draft, [col.key]: nextVal };
                                handleSheetCellChange(club, col.key, nextVal);
                                void commitSheetRow(club, nextRow);
                              }}
                              className={`${baseCellCls} px-1 text-left`}
                            >
                              <option value="">—</option>
                              {MOTIVATION_OPTIONS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      }

                      if (col.kind === 'text') {
                        return (
                          <td key={col.key} className="px-0.5 py-[3px]">
                            <input
                              type="text"
                              aria-label={`${club} ${col.tooltip}`}
                              placeholder={col.placeholder ?? '—'}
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
                              className={`${baseCellCls} px-1.5 text-left`}
                            />
                          </td>
                        );
                      }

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
            className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
              statusMessage.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-[#15803D]'
                : 'border-red-300 bg-red-50 text-[#B91C1C]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        {/* Confirmed Starting XI (Formation-driven 2026-2027 Squad Dropdowns) */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <h4 className="text-sm font-bold text-[#EAB308]">Confirmed Starting XI</h4>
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
                    <div className="rounded-xl border border-[#E2D0BA] bg-[#F4E6D4]/70 p-2.5 space-y-2">
                      <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                        <span className="rounded-lg bg-[#16A34A] px-3 py-1 text-sm font-extrabold tracking-wide text-white">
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
                            className="absolute right-0 text-[11px] font-semibold text-[#DC2626] hover:underline"
                          >
                            Clear XI
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="xi-home-club" className="mb-1 block text-[11px] font-semibold text-[#4A433B]">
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
                          <label htmlFor="xi-home-formation" className="mb-1 block text-[11px] font-semibold text-[#4A433B]">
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

                      <div className="space-y-2.5 rounded-xl border border-[#DFCCB5] bg-[#EFE1CE]/60 p-2.5">
                        {[...homeLines].reverse().map((line) => {
                          const isThree = line.slots.length === 3;
                          const isSingle = line.slots.length === 1;
                          return (
                            <div key={line.lineTitle} className="space-y-1">
                              <div className="text-center text-[10px] font-bold uppercase tracking-wide text-[#9A6E04]">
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
                                        className={`inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#DECBB5] bg-[#FBF2E6] text-[10px] font-bold text-[#181A1F] ${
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
                    <div className="rounded-xl border border-[#E2D0BA] bg-[#F4E6D4]/70 p-2.5 space-y-2">
                      <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                        <span className="rounded-lg bg-[#181A1F] px-3 py-1 text-sm font-extrabold tracking-wide text-white">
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
                            className="absolute right-0 text-[11px] font-semibold text-[#DC2626] hover:underline"
                          >
                            Clear XI
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="xi-away-club" className="mb-1 block text-[11px] font-semibold text-[#4A433B]">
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
                          <label htmlFor="xi-away-formation" className="mb-1 block text-[11px] font-semibold text-[#4A433B]">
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

                      <div className="space-y-2.5 rounded-xl border border-[#DFCCB5] bg-[#EFE1CE]/60 p-2.5">
                        {[...awayLines].reverse().map((line) => {
                          const isThree = line.slots.length === 3;
                          const isSingle = line.slots.length === 1;
                          return (
                            <div key={line.lineTitle} className="space-y-1">
                              <div className="text-center text-[10px] font-bold uppercase tracking-wide text-[#9A6E04]">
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
                                        className={`inline-flex h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[#DECBB5] bg-[#FBF2E6] text-[10px] font-bold text-[#181A1F] ${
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
                <div className="rounded-xl border border-[#E2D0BA] bg-[#F4E6D4]/70 p-2.5 space-y-2">
                  <div className="relative flex min-h-[28px] items-center justify-center gap-2">
                    <span
                      className={`rounded-lg px-3 py-1 text-sm font-extrabold tracking-wide text-white ${
                        side === 'home' ? 'bg-[#16A34A]' : 'bg-[#181A1F]'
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
                        className="absolute right-0 text-[11px] font-semibold text-[#9A6E04] hover:text-[#181A1F] hover:underline"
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
                    className="h-[32px] w-full rounded-lg border border-[#DECBB5] bg-white px-2 text-[11px] text-[#181A1F] focus:border-[#D9A418] focus:outline-none disabled:opacity-60"
                  >
                    <option value="">
                      {club ? `+ Add ${club} Bench Player` : `Select ${side === 'home' ? 'Home' : 'Away'} Team First`}
                    </option>
                    {renderRosterOptions(club, '', excludedForAdd)}
                  </select>

                  {benchList.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#D8C3AA] bg-white/60 px-2 py-1.5 text-center text-[11px] text-[#5E564D]">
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
                            className="rounded-lg border border-[#DECBB5] bg-white px-2 py-1 text-[11px]"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="min-w-0 flex-1 truncate font-semibold leading-tight text-[#181A1F]">
                                {sub.playerName}
                                {pos && (
                                  <span className="ml-1 text-[9px] font-bold text-[#786F65]">
                                    ({pos})
                                  </span>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  title="Move to Starting XI"
                                  onClick={() => moveBenchPlayerToXI(side, sub)}
                                  className="inline-flex items-center gap-0.5 rounded bg-[#FEF3C7] px-1 py-0.5 text-[9px] font-bold text-[#9A6E04] transition-colors hover:bg-[#F6C945] hover:text-[#181A1F]"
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
                                  className="rounded p-0.5 text-[#DC2626] hover:bg-red-50"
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
                                className="mt-1 h-[26px] w-full rounded border border-[#D9A418] bg-[#FFFBEB] px-1 text-[10px] font-semibold text-[#181A1F] focus:outline-none"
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
                <div className="rounded-xl border border-[#E2D0BA] bg-[#F4E6D4]/70 p-2.5 space-y-2">
                  <div className="flex min-h-[28px] items-center justify-center gap-2">
                    <span
                      className={`rounded-lg px-3 py-1 text-sm font-extrabold tracking-wide text-white ${
                        side === 'home' ? 'bg-[#16A34A]' : 'bg-[#181A1F]'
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
                    className="h-[32px] w-full rounded-lg border border-[#DECBB5] bg-white px-2 text-[11px] text-[#181A1F] focus:border-[#D9A418] focus:outline-none disabled:opacity-60"
                  >
                    <option value="">
                      {club
                        ? `+ Add ${club} Suspended Player`
                        : `Select ${side === 'home' ? 'Home' : 'Away'} Team First`}
                    </option>
                    {renderRosterOptions(club, '', excludedSuspended)}
                  </select>

                  {suspendedList.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#D8C3AA] bg-white/60 px-2 py-1.5 text-center text-[11px] text-[#5E564D]">
                      No suspended players added.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {suspendedList.map((susp) => (
                        <div
                          key={susp.id}
                          className="flex items-center gap-1.5 rounded-lg border border-[#DECBB5] bg-white px-2 py-1 text-[11px]"
                        >
                          <span className="min-w-0 flex-1 truncate font-semibold text-[#181A1F]">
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
                            className="h-[24px] w-28 sm:w-32 rounded border border-[#DECBB5] bg-[#FBF2E6] px-1.5 text-[10px] text-[#181A1F] placeholder:text-[#8A8075] focus:border-[#D9A418] focus:outline-none"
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
                            className="shrink-0 rounded p-0.5 text-[#DC2626] hover:bg-red-50"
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
                <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
                    <h4 className="text-sm font-bold text-[#EAB308]">Substitutions (Bench)</h4>
                    <span className="font-mono-num text-xs font-semibold text-[#5E564D]">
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
                <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
                    <h4 className="text-sm font-bold text-[#EAB308]">Suspended Players</h4>
                    <span className="font-mono-num text-xs font-semibold text-[#5E564D]">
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
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <h4 className="text-sm font-bold text-[#EAB308]">Injuries & Availability</h4>
            <button
              type="button"
              onClick={addAbsence}
              className="flex min-h-[30px] items-center gap-1 rounded-full bg-[#F6C945] px-3 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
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
                  className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#DECBB5] bg-[#F4E6D4] p-2 sm:grid-cols-5"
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
                    className="flex h-[34px] items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Bottom Save / Update Action Card */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] px-4 py-3 sm:px-5 space-y-2.5">
          {statusMessage && (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                statusMessage.type === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-[#15803D]'
                  : 'border-red-300 bg-red-50 text-[#B91C1C]'
              }`}
            >
              {statusMessage.text}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="min-h-[40px] rounded-full border border-[#DECBB5] bg-white px-5 py-1.5 text-sm font-semibold text-[#181A1F] transition-colors hover:bg-[#F3E5D3]"
            >
              Clear
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(true)}
                className="min-h-[40px] rounded-full bg-[#DC2626] px-5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
              >
                Delete
              </button>
            )}
            <button
              type="submit"
              className="min-h-[40px] rounded-full bg-[#F6C945] px-7 py-1.5 text-sm font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
            >
              {isEditing ? 'Update Record' : 'Save Record'}
            </button>
          </div>
        </section>
      </form>
      )}

      {/* STEP 3: WEEKLY MATCH RECORD INPUT & SAVED MATCH RECORDS (Under Standing Tab) */}
      {activeSection === 'standing' && (
      <section
        ref={weeklySectionRef}
        className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#EAB308]">Saved Match Records</h2>
            {editingWeeklyMatch && (
              <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-xs font-bold text-[#B45309]">
                Editing Week {editingWeeklyMatch.week}
              </span>
            )}
          </div>
          <span className="font-mono-num text-xs font-medium text-[#5E564D]">
            {weeklyMatches.length + records.length} records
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

              <div className="hidden lg:flex items-center justify-center font-bold text-[#5E564D]">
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
                  className="min-h-[42px] flex-1 rounded-full bg-[#F6C945] px-5 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] sm:text-sm"
                >
                  {editingWeeklyMatch ? 'Update' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={handleClearWeeklyMatch}
                  className="min-h-[42px] rounded-full border border-[#DECBB5] bg-white px-4 py-2 text-xs font-semibold text-[#181A1F] transition-colors hover:bg-[#F3E5D3] sm:text-sm"
                >
                  {editingWeeklyMatch ? 'Cancel' : 'Clear'}
                </button>
              </div>
            </div>

            {weeklyFeedback && (
              <p
                role="status"
                className={`text-xs font-semibold ${
                  weeklyFeedback.type === 'success' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {weeklyFeedback.text}
              </p>
            )}
          </form>

          {/* Saved Weekly Matches Collapsible Arrow-Down */}
          {weeklyMatches.length === 0 && records.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8C3AA] bg-white/70 px-4 py-6 text-center text-sm font-medium text-[#5E564D]">
              No weekly match records saved yet.
            </div>
          ) : (
            <div className="space-y-4">
              {weeklyMatches.length > 0 && (
                <div className="rounded-xl border border-[#DECBB5] bg-white/80 overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={showWeeklyList}
                    onClick={() => setShowWeeklyList((v) => !v)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F4E6D4]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#181A1F]">
                        Saved Weeks
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-[#5E564D]">
                        ({groupedWeeklyMatches.length}{' '}
                        {groupedWeeklyMatches.length === 1 ? 'Week' : 'Weeks'} · {weeklyMatches.length}{' '}
                        {weeklyMatches.length === 1 ? 'Match' : 'Matches'})
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#181A1F] transition-transform duration-200 ${
                        showWeeklyList ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showWeeklyList && (
                    <div className="max-h-[440px] overflow-auto border-t border-[#E2D0BA] px-3 py-2 sm:px-4">
                      <table className="w-full min-w-[540px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-[#E2D0BA] text-xs font-semibold text-[#5E564D]">
                            <th className="w-24 py-2 pr-2">Week</th>
                            <th className="px-2 py-2">Home</th>
                            <th className="w-24 px-2 py-2 text-center">Score</th>
                            <th className="px-2 py-2">Away</th>
                            <th className="w-24 pl-2 py-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8D8C5]">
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
                                      isEditingRow ? 'bg-[#FCEAD7]' : 'hover:bg-[#F4E6D4]'
                                    }`}
                                  >
                                    <td className="py-2 pr-2 font-mono-num text-xs font-bold text-[#5E564D]">
                                      Week {wm.week}
                                    </td>
                                    <td className="px-2 py-2 font-semibold text-[#181A1F]">
                                      {displayHome}
                                    </td>
                                    <td className="px-2 py-2 text-center">
                                      <span className="inline-block rounded border border-[#DECBB5] bg-white px-2.5 py-0.5 font-mono-num text-xs font-bold text-[#15803D]">
                                        {displayHg} - {displayAg}
                                      </span>
                                    </td>
                                    <td className="px-2 py-2 font-semibold text-[#181A1F]">
                                      {displayAway}
                                    </td>
                                    <td className="pl-2 py-2 text-right">
                                      <div className="inline-flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          aria-label="Edit weekly match"
                                          title="Edit match"
                                          onClick={() => handleEditWeeklyMatch(wm)}
                                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                                            isEditingRow
                                              ? 'border-[#D9A418] bg-[#F6C945] text-[#181A1F]'
                                              : 'border-[#DECBB5] bg-white text-[#181A1F] hover:bg-[#F3E5D3]'
                                          }`}
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Delete weekly match"
                                          title="Delete match"
                                          onClick={() => void handleDeleteWeeklyScore(wm)}
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] hover:bg-red-50"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                              {weekRows.length >= 10 && (
                                <tr className="border-t-2 border-b-2 border-[#16A34A] bg-[#ECFDF5]">
                                  <td
                                    colSpan={5}
                                    className="px-3 py-2 text-center text-xs font-bold text-[#15803D]"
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
              )}

              {records.length > 0 && (
                <div className="overflow-x-auto border-t border-[#E2D0BA] pt-3">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E2D0BA] text-xs font-semibold text-[#5E564D]">
                        <th className="py-2 pr-3">Date</th>
                        <th className="px-2 py-2">Team</th>
                        <th className="px-2 py-2">Venue</th>
                        <th className="px-2 py-2">Opponent</th>
                        <th className="px-2 py-2">Result</th>
                        <th className="px-2 py-2 text-right">GF / GA</th>
                        <th className="px-2 py-2 text-right">xG / xGA</th>
                        <th className="pl-2 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8D8C5]">
                      {records.map((rec) => (
                        <tr key={rec.id} className="transition-colors hover:bg-[#F4E6D4]">
                          <td className="py-2 pr-3 font-mono-num text-[#4A433B]">{rec.matchDate}</td>
                          <td className="px-2 py-2 font-semibold text-[#181A1F]">{rec.team}</td>
                          <td className="px-2 py-2 text-[#4A433B]">{rec.homeAway}</td>
                          <td className="px-2 py-2 text-[#181A1F]">{rec.opponent || '—'}</td>
                          <td className="px-2 py-2">
                            <span
                              className={`text-xs font-bold ${
                                rec.matchResult === 'Win'
                                  ? 'text-[#15803D]'
                                  : rec.matchResult === 'Loss'
                                    ? 'text-[#B91C1C]'
                                    : rec.matchResult === 'Draw'
                                      ? 'text-[#B45309]'
                                      : 'text-[#5E564D]'
                              }`}
                            >
                              {rec.matchResult}
                            </span>
                          </td>
                          <td className="px-2 py-2 text-right font-mono-num text-[#181A1F]">
                            {rec.goalsScored !== null ? rec.goalsScored : 'N/A'} /{' '}
                            {rec.goalsConceded !== null ? rec.goalsConceded : 'N/A'}
                          </td>
                          <td className="px-2 py-2 text-right font-mono-num text-[#181A1F]">
                            {rec.xg !== null ? rec.xg : 'N/A'} / {rec.xga !== null ? rec.xga : 'N/A'}
                          </td>
                          <td className="pl-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleLoadRecord(rec)}
                              className="min-h-[32px] rounded-full bg-[#F6C945] px-3.5 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832]"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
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
