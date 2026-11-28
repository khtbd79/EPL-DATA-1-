import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowUp, Check, ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import {
  ABSENCE_STATUS_OPTIONS,
  EPL_TEAM_CODES,
  EPL_TEAMS,
  FORMATIONS,
  getFormationLines,
  H2H_RESULTS,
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
  HeadToHeadEntry,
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
  const [autoFilledFields, setAutoFilledFields] = useState<Set<string>>(() => new Set());
  const [isEditing, setIsEditing] = useState(false);
  const [formationMode, setFormationMode] = useState<'preset' | 'custom'>('preset');
  const [dataEntryExtraTab, setDataEntryExtraTab] = useState<'tactical' | 'odds' | 'h2h'>('tactical');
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
    onNavigate('data-entry');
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

  const markManual = (key: string, hasValue: boolean) => {
    setManualFields((prev) => {
      const next = new Set(prev);
      if (hasValue) next.add(key);
      else next.delete(key);
      return next;
    });
    setAutoFilledFields((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const fieldBorder = (base: string, key: string) =>
    !autoFilledFields.has(key) ? `${base} !border-2 !border-[#2563EB]` : base;

  const selectTeamForEntry = (nextTeam: EplTeam | '', keepStatus = false) => {
    setManualFields(nextTeam ? new Set(['team']) : new Set());
    if (!keepStatus) setStatusMessage(null);
    setForm((p) => {
      if (p.team === nextTeam) return p;
      const fresh = createEmptyForm(nextTeam);
      const wasOpponent = p.opponent === nextTeam;
      const opp = wasOpponent ? '' : p.opponent;
      return {
        ...fresh,
        formation: wasOpponent ? p.opponentFormation ?? '' : '',
        opponent: opp,
        opponentCoachName: opp ? p.opponentCoachName || EPL_2026_27_ROSTERS[opp].coach : '',
        opponentFormation: opp ? p.opponentFormation : '',
        homeAway: p.homeAway,
        confirmedStartingXI: {
          ...fresh.confirmedStartingXI,
          awayPlayers: p.homeAway === 'Away' ? fresh.confirmedStartingXI.awayPlayers : p.confirmedStartingXI.awayPlayers,
          homePlayers: p.homeAway === 'Away' ? p.confirmedStartingXI.homePlayers : fresh.confirmedStartingXI.homePlayers,
        },
      };
    });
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

  const coreBettingFieldsFilled = useMemo(() => {
    const keys: Array<number | null | undefined> = [
      form.xg,
      form.xga,
      form.over25Pct,
      form.bttsPct,
      form.firstHalfGoals,
      form.firstHalfConceded,
      form.cornersFor,
      form.cornersAgainst,
      form.cardsPerMatch,
      form.cleanSheets,
    ];
    return keys.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)).length;
  }, [form]);

  const stepTeam = (delta: -1 | 1) => {
    const idx = form.team ? EPL_TEAMS.indexOf(form.team) : -1;
    const nextIdx = idx === -1 ? (delta > 0 ? 0 : EPL_TEAMS.length - 1) : (idx + delta + EPL_TEAMS.length) % EPL_TEAMS.length;
    selectTeamForEntry(EPL_TEAMS[nextIdx]);
  };

  const submitFormRecord = async (advanceToNext = false) => {
    setStatusMessage(null);

    if (!form.team) {
      setStatusMessage({
        type: 'error',
        text:
          activeSection === 'data-entry'
            ? 'Please select a Team first.'
            : 'Please select a Team.',
      });
      return;
    }
    if (activeSection === 'formation' && !form.opponent) {
      setStatusMessage({ type: 'error', text: 'Please select an Away Team.' });
      return;
    }
    if (form.opponent && form.team === form.opponent) {
      setStatusMessage({ type: 'error', text: 'Team and Opponent cannot be the same club.' });
      return;
    }

    const hasManualHome = Array.from(manualFields).some((k) => k.startsWith('homePerf.'));
    const hasManualAway = Array.from(manualFields).some((k) => k.startsWith('awayPerf.'));

    const effectiveMatchDate =
      form.matchDate || new Date().toISOString().slice(0, 10);
    const effectiveHomeAway: HomeAway =
      form.homeAway ||
      (hasManualAway && !hasManualHome ? 'Away' : 'Home');
    const effectiveMatchResult = form.matchResult || 'Upcoming';

    const activePerf = effectiveHomeAway === 'Away' ? awayPerf : homePerf;
    const effectivePos = activePerf.leaguePosition ?? form.leaguePosition;

    if (effectivePos !== null && (effectivePos < 1 || effectivePos > 20)) {
      setStatusMessage({ type: 'error', text: 'League Position must be between 1 and 20.' });
      return;
    }
    if (form.possessionPct !== null && (form.possessionPct < 0 || form.possessionPct > 100)) {
      setStatusMessage({ type: 'error', text: 'Possession % must be between 0 and 100.' });
      return;
    }
    if (form.gkSavePct !== null && (form.gkSavePct < 0 || form.gkSavePct > 100)) {
      setStatusMessage({ type: 'error', text: 'Goalkeeper Save % must be between 0 and 100.' });
      return;
    }
    if ((form.bttsPct ?? null) !== null && ((form.bttsPct ?? 0) < 0 || (form.bttsPct ?? 0) > 100)) {
      setStatusMessage({ type: 'error', text: 'BTTS % must be between 0 and 100.' });
      return;
    }
    if ((form.over25Pct ?? null) !== null && ((form.over25Pct ?? 0) < 0 || (form.over25Pct ?? 0) > 100)) {
      setStatusMessage({ type: 'error', text: 'Over 2.5 % must be between 0 and 100.' });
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

      if (!isEditing && activeSection === 'data-entry' && hasManualHome && hasManualAway) {
        const otherVenue: HomeAway = effectiveHomeAway === 'Home' ? 'Away' : 'Home';
        const otherPerf = otherVenue === 'Away' ? awayPerf : homePerf;
        const otherPayload: MatchRecord = {
          ...createEmptyForm(savedTeam),
          opponent: form.opponent,
          matchDate: effectiveMatchDate,
          homeAway: otherVenue,
          homeAwayPerformance: otherVenue,
          matchResult: effectiveMatchResult,
          last5Matches: otherPerf.last5,
          goalsScored: otherPerf.goalsScored,
          goalsConceded: otherPerf.goalsConceded,
          pointsPerGame: otherPerf.pointsPerGame,
          leaguePosition: otherPerf.leaguePosition,
          opponentStrength: form.opponentStrength,
          coachName: form.coachName,
          opponentCoachName: form.opponentCoachName,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await onSaveRecord(otherPayload);
      }

      setManualFields(new Set());
      if (advanceToNext && activeSection === 'data-entry') {
        const curIdx = EPL_TEAMS.indexOf(savedTeam);
        const nextTeam = EPL_TEAMS[(curIdx + 1) % EPL_TEAMS.length];
        selectTeamForEntry(nextTeam, true);
        setStatusMessage({
          type: 'success',
          text: `Saved ${savedTeam}. Now editing ${nextTeam}.`,
        });
      } else {
        setStatusMessage({
          type: 'success',
          text: isEditing ? `Updated match record for ${savedTeam}.` : `Saved match record for ${savedTeam}.`,
        });
        if (!isEditing) {
          setForm(createEmptyForm(savedTeam));
        }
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
    await submitFormRecord(false);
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

  const setNumField = (key: keyof MatchRecord, raw: string, integerOnly = false) => {
    markManual(String(key), raw.trim() !== '');
    setForm((prev) => ({ ...prev, [key]: parseNum(raw, integerOnly) }));
  };

  const updateSplitFormToken = (venue: HomeAway, idx: number, token: FormToken) => {
    const prefix = venue === 'Home' ? 'homePerf' : 'awayPerf';
    markManual(`${prefix}.last5.${idx}`, token !== '');
    const updater = (prev: VenuePerfDraft): VenuePerfDraft => {
      const next: [FormToken, FormToken, FormToken, FormToken, FormToken] = [...prev.last5];
      next[idx] = token;
      return { ...prev, last5: next };
    };
    if (venue === 'Home') setHomePerf(updater);
    else setAwayPerf(updater);
  };

  const updateSplitNumField = (
    venue: HomeAway,
    field: 'goalsScored' | 'goalsConceded' | 'pointsPerGame' | 'leaguePosition',
    raw: string,
    integerOnly = false
  ) => {
    const prefix = venue === 'Home' ? 'homePerf' : 'awayPerf';
    markManual(`${prefix}.${field}`, raw.trim() !== '');
    const parsed = parseNum(raw, integerOnly);
    const updater = (prev: VenuePerfDraft): VenuePerfDraft => ({ ...prev, [field]: parsed });
    if (venue === 'Home') setHomePerf(updater);
    else setAwayPerf(updater);
  };

  const addHeadToHead = () => {
    if (form.headToHead.length >= 5) return;
    const entry: HeadToHeadEntry = {
      id: `h2h_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      matchDate: '',
      homeTeam: form.team || '',
      awayTeam: form.opponent || '',
      score: '',
      matchResult: '',
    };
    setForm((prev) => ({ ...prev, headToHead: [...prev.headToHead, entry] }));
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

      {/* STEP 2: DATA ENTRY & FORMATION FORMS */}
      {(activeSection === 'data-entry' || activeSection === 'formation') && (
      <form
        ref={formSectionRef}
        onSubmit={validateAndSubmit}
        className="space-y-4"
      >
        {activeSection === 'data-entry' && (
        <>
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

        {/* Quick Team Switcher & Save Workspace */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-bold text-[#EAB308]">Data Entry</h2>
              <span className="text-xs font-medium text-[#5E564D]">
                {readyTeamsCount} / 20 Teams Ready
                {form.team ? ` · Core Betting: ${coreBettingFieldsFilled} / 10` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5E564D]">
                <span className="h-3 w-3 rounded border border-[#DECBB5] bg-white" />
                Auto-Filled
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2563EB]">
                <span className="h-3 w-3 rounded border-2 border-[#2563EB] bg-white" />
                Manual Input
              </span>
              {isEditing && (
                <span className="rounded bg-[#FEF3C7] px-2 py-0.5 text-xs font-bold text-[#B45309]">
                  Editing Saved Record
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 sm:p-4 space-y-3">
            {/* 20-Team 1-Click Selector Grid */}
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {EPL_TEAMS.map((club) => {
                const isActive = form.team === club;
                const status = teamReadinessMap.get(club) ?? 'empty';
                const statusBar =
                  status === 'ready'
                    ? 'bg-[#16A34A]'
                    : status === 'partial'
                      ? 'bg-[#D97706]'
                      : 'bg-[#DECBB5]';
                return (
                  <button
                    key={club}
                    type="button"
                    title={club}
                    onClick={() => selectTeamForEntry(club)}
                    className={`relative flex h-9 flex-col items-center justify-center overflow-hidden rounded-lg border text-xs font-bold transition-colors ${
                      isActive
                        ? 'border-[#181A1F] bg-[#181A1F] text-[#F6C945]'
                        : 'border-[#DECBB5] bg-white text-[#181A1F] hover:bg-[#F3E5D3]'
                    }`}
                  >
                    <span className="tracking-wide">{EPL_TEAM_CODES[club]}</span>
                    <span className={`absolute bottom-0 left-0 right-0 h-[3px] ${statusBar}`} />
                  </button>
                );
              })}
            </div>

            {/* Active Team Dropdown + Prev/Next + Quick Save Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex min-w-[240px] flex-1 items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous team"
                  onClick={() => stepTeam(-1)}
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#DECBB5] bg-white text-[#181A1F] hover:bg-[#F3E5D3]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  id="perf-team"
                  aria-label="Team"
                  value={form.team}
                  onChange={(e) => selectTeamForEntry(e.target.value as EplTeam | '')}
                  className={fieldBorder(
                    'h-[38px] w-full rounded-xl border border-[#DECBB5] bg-white px-3 text-sm font-semibold text-[#181A1F] focus:border-[#D9A418] focus:outline-none',
                    'team'
                  )}
                >
                  <option value="">Select Team (or click club code above)</option>
                  {EPL_TEAMS.filter((t) => t !== form.opponent).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Next team"
                  onClick={() => stepTeam(1)}
                  className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#DECBB5] bg-white text-[#181A1F] hover:bg-[#F3E5D3]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[38px] rounded-xl border border-[#DECBB5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#181A1F] hover:bg-[#F3E5D3]"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-xl border border-[#D9A418] bg-[#FCEAD7] px-4 py-1.5 text-xs font-bold text-[#181A1F] hover:bg-[#F6DFC2]"
                >
                  {isEditing ? 'Update' : 'Save'}
                </button>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => submitFormRecord(true)}
                    className="min-h-[38px] rounded-xl bg-[#F6C945] px-4 py-1.5 text-xs font-bold text-[#181A1F] hover:bg-[#E8B832]"
                  >
                    Save & Next →
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Card 1: Team Performance (Home & Away Split) */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <h3 className="text-base font-bold text-[#EAB308]">
              Team Performance
            </h3>
            {form.team && (
              <span className="text-xs font-bold text-[#181A1F]">
                {form.team}
              </span>
            )}
          </div>

          <div className="p-3.5 sm:p-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {(
                [
                  { venue: 'Home' as const, title: 'Home Performance', data: homePerf, prefix: 'homePerf', badgeBg: 'bg-[#16A34A]' },
                  { venue: 'Away' as const, title: 'Away Performance', data: awayPerf, prefix: 'awayPerf', badgeBg: 'bg-[#181A1F]' },
                ] as const
              ).map(({ venue, title, data, prefix, badgeBg }) => (
                  <div
                    key={venue}
                    className="rounded-xl border border-[#E2D0BA] bg-[#F4E6D4]/70 p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-center">
                      <span
                        className={`rounded-lg px-3 py-0.5 text-xs font-extrabold tracking-wide text-white ${badgeBg}`}
                      >
                        {title}
                      </span>
                    </div>

                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-[#4A433B]">
                        Last 5 ({venue})
                      </span>
                      <div className="grid grid-cols-5 gap-1.5">
                        {data.last5.map((token, idx) => (
                          <select
                            key={idx}
                            aria-label={`${venue} Last 5 match ${idx + 1}`}
                            value={token}
                            onChange={(e) =>
                              updateSplitFormToken(venue, idx, e.target.value as FormToken)
                            }
                            className={`${fieldBorder(
                              'h-[32px] w-full rounded-lg border border-[#DECBB5] bg-white px-1 text-center text-xs font-bold focus:border-[#D9A418] focus:outline-none',
                              `${prefix}.last5.${idx}`
                            )} ${
                              token === 'W'
                                ? 'text-[#15803D]'
                                : token === 'D'
                                  ? 'text-[#B45309]'
                                  : token === 'L'
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#8A8075]'
                            }`}
                          >
                            <option value="">—</option>
                            <option value="W">W</option>
                            <option value="D">D</option>
                            <option value="L">L</option>
                          </select>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div>
                        <label
                          htmlFor={`${prefix}-gs`}
                          className="mb-1 block text-[11px] font-semibold text-[#4A433B]"
                        >
                          Goals / M
                        </label>
                        <input
                          id={`${prefix}-gs`}
                          type="number"
                          step="any"
                          min="0"
                          placeholder="Auto"
                          value={numVal(data.goalsScored)}
                          onChange={(e) => updateSplitNumField(venue, 'goalsScored', e.target.value)}
                          className={fieldBorder(miniInputCls, `${prefix}.goalsScored`)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${prefix}-gc`}
                          className="mb-1 block text-[11px] font-semibold text-[#4A433B]"
                        >
                          Conceded / M
                        </label>
                        <input
                          id={`${prefix}-gc`}
                          type="number"
                          step="any"
                          min="0"
                          placeholder="Auto"
                          value={numVal(data.goalsConceded)}
                          onChange={(e) => updateSplitNumField(venue, 'goalsConceded', e.target.value)}
                          className={fieldBorder(miniInputCls, `${prefix}.goalsConceded`)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${prefix}-ppg`}
                          className="mb-1 block text-[11px] font-semibold text-[#4A433B]"
                        >
                          PPG
                        </label>
                        <input
                          id={`${prefix}-ppg`}
                          type="number"
                          step="0.01"
                          min="0"
                          max="3"
                          placeholder="0-3"
                          value={numVal(data.pointsPerGame)}
                          onChange={(e) => updateSplitNumField(venue, 'pointsPerGame', e.target.value)}
                          className={fieldBorder(miniInputCls, `${prefix}.pointsPerGame`)}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${prefix}-pos`}
                          className="mb-1 block text-[11px] font-semibold text-[#4A433B]"
                        >
                          Rank
                        </label>
                        <input
                          id={`${prefix}-pos`}
                          type="number"
                          step="1"
                          min="1"
                          max="20"
                          placeholder="1-20"
                          value={numVal(data.leaguePosition)}
                          onChange={(e) =>
                            updateSplitNumField(venue, 'leaguePosition', e.target.value, true)
                          }
                          className={fieldBorder(miniInputCls, `${prefix}.leaguePosition`)}
                        />
                      </div>
                    </div>
                  </div>
              ))}
            </div>
          </div>
        </section>

        {/* Card 2: Core Betting Stats (Unified Must-Have Betting Inputs) */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <h3 className="text-base font-bold text-[#EAB308]">
              Core Betting Stats
            </h3>
            <span className="text-xs font-medium text-[#5E564D]">
              Essential inputs for 1X2 · Goals · BTTS · Half-Time · Corners · Cards
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {/* Group 1: Expected Goals & Hit Rates */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#9A6E04]">
                Expected Goals & Market Hit Rates
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ['xg', 'xG / Match *', '0.01', '1.85'],
                    ['xga', 'xGA / Match *', '0.01', '0.95'],
                    ['over25Pct', 'Over 2.5 % *', '0.1', '0 - 100'],
                    ['bttsPct', 'BTTS Yes % *', '0.1', '0 - 100'],
                  ] as Array<[keyof MatchRecord, string, string, string]>
                ).map(([field, label, step, ph]) => (
                  <div key={field}>
                    <label htmlFor={`bet-${field}`} className={labelCls}>
                      {label}
                    </label>
                    <input
                      id={`bet-${field}`}
                      type="number"
                      step={step}
                      min="0"
                      max={field === 'over25Pct' || field === 'bttsPct' ? '100' : undefined}
                      placeholder={ph}
                      value={numVal((form[field] as number | null | undefined) ?? null)}
                      onChange={(e) => setNumField(field, e.target.value)}
                      className={fieldBorder(inputCls, String(field))}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Group 2: Half-Time & Clean Sheet Splits */}
            <div className="border-t border-[#E6D5C0] pt-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#9A6E04]">
                Half-Time & Scoring Splits
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {(
                  [
                    ['firstHalfGoals', '1st Half Goals *', '0.01'],
                    ['firstHalfConceded', '1st Half Conceded *', '0.01'],
                    ['secondHalfGoals', '2nd Half Goals', '0.01'],
                    ['secondHalfConceded', '2nd Half Conceded', '0.01'],
                    ['cleanSheets', 'Clean Sheets', '1'],
                    ['failedToScore', 'Failed to Score', '1'],
                  ] as Array<[keyof MatchRecord, string, string]>
                ).map(([field, label, step]) => (
                  <div key={field}>
                    <label htmlFor={`ht-${field}`} className={labelCls}>
                      {label}
                    </label>
                    <input
                      id={`ht-${field}`}
                      type="number"
                      step={step}
                      min="0"
                      placeholder="Blank if N/A"
                      value={numVal((form[field] as number | null | undefined) ?? null)}
                      onChange={(e) => setNumField(field, e.target.value, step === '1')}
                      className={fieldBorder(inputCls, String(field))}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Group 3: Corners & Bookings (Cards) */}
            <div className="border-t border-[#E6D5C0] pt-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#9A6E04]">
                Corners & Cards (Bookings)
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ['cornersFor', 'Corners For / M *', '0.1'],
                    ['cornersAgainst', 'Corners Against / M *', '0.1'],
                    ['cardsPerMatch', 'Cards / M *', '0.1'],
                    ['cardsAgainstPerMatch', 'Opp Cards / M', '0.1'],
                  ] as Array<[keyof MatchRecord, string, string]>
                ).map(([field, label, step]) => (
                  <div key={field}>
                    <label htmlFor={`cc-${field}`} className={labelCls}>
                      {label}
                    </label>
                    <input
                      id={`cc-${field}`}
                      type="number"
                      step={step}
                      min="0"
                      placeholder="Blank if N/A"
                      value={numVal((form[field] as number | null | undefined) ?? null)}
                      onChange={(e) => setNumField(field, e.target.value)}
                      className={fieldBorder(inputCls, String(field))}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Group 4: Shot Quality & Goalkeeping */}
            <div className="border-t border-[#E6D5C0] pt-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#9A6E04]">
                Shots, Finishing & Goalkeeping
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {(
                  [
                    ['shots', 'Shots / M', '0.1'],
                    ['shotsOnTarget', 'Shots on Target / M', '0.1'],
                    ['shotsAgainst', 'Shots Against / M', '0.1'],
                    ['shotsOnTargetAgainst', 'SoT Against / M', '0.1'],
                    ['gkSavePct', 'GK Save %', '0.1'],
                    ['xgot', 'xGOT', '0.01'],
                    ['xgotAgainst', 'xGOT Against', '0.01'],
                    ['bigChancesCreated', 'Big Chances Created', '0.1'],
                    ['bigChancesMissed', 'Big Chances Missed', '0.1'],
                    ['defensiveErrors', 'Defensive Errors', '0.1'],
                  ] as Array<[keyof MatchRecord, string, string]>
                ).map(([field, label, step]) => (
                  <div key={field}>
                    <label htmlFor={`shot-${field}`} className={labelCls}>
                      {label}
                    </label>
                    <input
                      id={`shot-${field}`}
                      type="number"
                      step={step}
                      min="0"
                      max={field === 'gkSavePct' ? '100' : undefined}
                      placeholder="Blank if N/A"
                      value={numVal((form[field] as number | null | undefined) ?? null)}
                      onChange={(e) => setNumField(field, e.target.value)}
                      className={fieldBorder(inputCls, String(field))}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Card 3: Additional Tactical, Odds & H2H Data (Tabbed for Neatness) */}
        <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-4 py-2.5 sm:px-5">
            <h3 className="text-base font-bold text-[#EAB308]">
              Tactical, Context & Market Odds
            </h3>
            <div className="flex items-center gap-1 rounded-xl bg-[#EFE1CE] p-1">
              {(
                [
                  { id: 'tactical', label: 'Tactical & Context' },
                  { id: 'odds', label: 'Market Odds' },
                  { id: 'h2h', label: `Head-to-Head (${form.headToHead.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDataEntryExtraTab(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                    dataEntryExtraTab === tab.id
                      ? 'bg-[#181A1F] text-[#F6C945]'
                      : 'text-[#4A433B] hover:text-[#181A1F]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {dataEntryExtraTab === 'tactical' && (
            <div className="p-4 sm:p-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="tac-ppda" className={labelCls}>PPDA</label>
                <input
                  id="tac-ppda"
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="Blank if N/A"
                  value={numVal(form.ppda)}
                  onChange={(e) => setNumField('ppda', e.target.value)}
                  className={fieldBorder(inputCls, 'ppda')}
                />
              </div>

              <div>
                <label htmlFor="tac-opp-ppda" className={labelCls}>Opponent PPDA</label>
                <input
                  id="tac-opp-ppda"
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="Blank if N/A"
                  value={numVal(form.opponentPpda)}
                  onChange={(e) => setNumField('opponentPpda', e.target.value)}
                  className={fieldBorder(inputCls, 'opponentPpda')}
                />
              </div>

              <div>
                <label htmlFor="tac-poss" className={labelCls}>Possession %</label>
                <input
                  id="tac-poss"
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  placeholder="0 - 100"
                  value={numVal(form.possessionPct)}
                  onChange={(e) => setNumField('possessionPct', e.target.value)}
                  className={fieldBorder(inputCls, 'possessionPct')}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="tac-formation" className="text-xs font-semibold text-[#4A433B]">
                    Formation
                  </label>
                  <button
                    type="button"
                    onClick={() => setFormationMode((m) => (m === 'preset' ? 'custom' : 'preset'))}
                    className="text-xs font-semibold text-[#9A6E04] hover:text-[#181A1F]"
                  >
                    {formationMode === 'preset' ? 'Enter Custom' : 'Use Dropdown'}
                  </button>
                </div>
                {formationMode === 'preset' ? (
                  <select
                    id="tac-formation"
                    value={form.formation}
                    onChange={(e) => {
                      const val = e.target.value;
                      markManual('formation', val !== '');
                      setForm((p) => ({ ...p, formation: val }));
                    }}
                    className={fieldBorder(selectCls, 'formation')}
                  >
                    <option value="">Select Formation</option>
                    {FORMATIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="tac-formation"
                    type="text"
                    placeholder="e.g. 4-2-2-2"
                    value={form.formation}
                    onChange={(e) => {
                      const val = e.target.value;
                      markManual('formation', val.trim() !== '');
                      setForm((p) => ({ ...p, formation: val }));
                    }}
                    className={fieldBorder(inputCls, 'formation')}
                  />
                )}
              </div>

              <div>
                <label htmlFor="tac-setpiece" className={labelCls}>Set Piece Goals</label>
                <input
                  id="tac-setpiece"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Blank if N/A"
                  value={numVal(form.setPieceGoals)}
                  onChange={(e) => setNumField('setPieceGoals', e.target.value)}
                  className={fieldBorder(inputCls, 'setPieceGoals')}
                />
              </div>

              <div>
                <label htmlFor="info-rest" className={labelCls}>Rest Days</label>
                <input
                  id="info-rest"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="Days since last match"
                  value={numVal(form.restDays)}
                  onChange={(e) => setNumField('restDays', e.target.value, true)}
                  className={fieldBorder(inputCls, 'restDays')}
                />
              </div>

              <div>
                <label htmlFor="info-motivation" className={labelCls}>Motivation</label>
                <select
                  id="info-motivation"
                  value={form.motivation}
                  onChange={(e) => {
                    const val = e.target.value as MotivationLevel | '';
                    markManual('motivation', val !== '');
                    setForm((p) => ({ ...p, motivation: val }));
                  }}
                  className={fieldBorder(selectCls, 'motivation')}
                >
                  <option value="">Select Motivation</option>
                  {MOTIVATION_OPTIONS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="info-ref" className={labelCls}>Referee</label>
                <input
                  id="info-ref"
                  type="text"
                  placeholder="Referee name"
                  value={form.referee}
                  onChange={(e) => {
                    const val = e.target.value;
                    markManual('referee', val.trim() !== '');
                    setForm((p) => ({ ...p, referee: val }));
                  }}
                  className={fieldBorder(inputCls, 'referee')}
                />
              </div>

              <div>
                <label htmlFor="info-weather" className={labelCls}>Weather</label>
                <input
                  id="info-weather"
                  type="text"
                  placeholder="e.g. Dry, Rain, Windy"
                  value={form.weather}
                  onChange={(e) => {
                    const val = e.target.value;
                    markManual('weather', val.trim() !== '');
                    setForm((p) => ({ ...p, weather: val }));
                  }}
                  className={fieldBorder(inputCls, 'weather')}
                />
              </div>

              <div>
                <label htmlFor="info-team-coach" className={labelCls}>
                  {form.team ? `${form.team} Coach` : 'Team Coach'}
                </label>
                <input
                  id="info-team-coach"
                  type="text"
                  placeholder="Coach / Manager Name"
                  value={form.coachName ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    markManual('coachName', val.trim() !== '');
                    setForm((p) => ({ ...p, coachName: val }));
                  }}
                  className={fieldBorder(inputCls, 'coachName')}
                />
              </div>

              <div>
                <label htmlFor="info-opp-coach" className={labelCls}>
                  {form.opponent ? `${form.opponent} Coach` : 'Opponent Coach'}
                </label>
                <input
                  id="info-opp-coach"
                  type="text"
                  placeholder="Opponent Coach / Manager Name"
                  value={form.opponentCoachName ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    markManual('opponentCoachName', val.trim() !== '');
                    setForm((p) => ({ ...p, opponentCoachName: val }));
                  }}
                  className={fieldBorder(inputCls, 'opponentCoachName')}
                />
              </div>
            </div>
          )}

          {dataEntryExtraTab === 'odds' && (
            <div className="p-4 sm:p-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  ['homeWin', 'Home Win'],
                  ['draw', 'Draw'],
                  ['awayWin', 'Away Win'],
                  ['over25', 'Over 2.5'],
                  ['under25', 'Under 2.5'],
                  ['bttsYes', 'BTTS Yes'],
                  ['bttsNo', 'BTTS No'],
                  ['doubleChance1X', '1X'],
                  ['doubleChanceX2', 'X2'],
                  ['doubleChance12', '12'],
                  ['cornersOverUnder', 'Corners O/U'],
                ] as Array<[keyof MatchRecord['marketOdds'], string]>
              ).map(([oddKey, label]) => (
                <div key={oddKey}>
                  <label htmlFor={`odd-${oddKey}`} className={labelCls}>
                    {label}
                  </label>
                  <input
                    id={`odd-${oddKey}`}
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="Decimal"
                    value={numVal(form.marketOdds[oddKey])}
                    onChange={(e) => {
                      markManual(`marketOdds.${oddKey}`, e.target.value.trim() !== '');
                      setForm((p) => ({
                        ...p,
                        marketOdds: {
                          ...p.marketOdds,
                          [oddKey]: parseNum(e.target.value),
                        },
                      }));
                    }}
                    className={fieldBorder(inputCls, `marketOdds.${oddKey}`)}
                  />
                </div>
              ))}
            </div>
          )}

          {dataEntryExtraTab === 'h2h' && (
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E564D]">
                  Recent meetings between clubs (auto-loaded from Saved Matches when available)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    markManual('headToHead', true);
                    addHeadToHead();
                  }}
                  disabled={form.headToHead.length >= 5}
                  className="flex min-h-[32px] items-center gap-1 rounded-full bg-[#F6C945] px-3.5 py-1 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add H2H Match</span>
                </button>
              </div>
              {form.headToHead.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#D8C3AA] bg-white/60 px-3 py-4 text-center text-xs text-[#5E564D]">
                  No manual H2H rows added. Click &ldquo;Add H2H Match&rdquo; if you want to log extra historical fixtures.
                </p>
              ) : (
                <div className="space-y-2">
                  {form.headToHead.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[#DECBB5] bg-[#F4E6D4] p-2.5 sm:grid-cols-6"
                    >
                      <input
                        type="date"
                        aria-label={`H2H ${idx + 1} Date`}
                        value={entry.matchDate}
                        onChange={(e) => {
                          markManual('headToHead', true);
                          markManual(`h2h.${entry.id}.matchDate`, e.target.value !== '');
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.map((h) =>
                              h.id === entry.id ? { ...h, matchDate: e.target.value } : h
                            ),
                          }));
                        }}
                        className={fieldBorder(miniInputCls, `h2h.${entry.id}.matchDate`)}
                      />
                      <select
                        aria-label={`H2H ${idx + 1} Home Team`}
                        value={entry.homeTeam}
                        onChange={(e) => {
                          markManual('headToHead', true);
                          markManual(`h2h.${entry.id}.homeTeam`, e.target.value !== '');
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.map((h) =>
                              h.id === entry.id ? { ...h, homeTeam: e.target.value as EplTeam | '' } : h
                            ),
                          }));
                        }}
                        className={fieldBorder(miniSelectCls, `h2h.${entry.id}.homeTeam`)}
                      >
                        <option value="">Home Team</option>
                        {EPL_TEAMS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <select
                        aria-label={`H2H ${idx + 1} Away Team`}
                        value={entry.awayTeam}
                        onChange={(e) => {
                          markManual('headToHead', true);
                          markManual(`h2h.${entry.id}.awayTeam`, e.target.value !== '');
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.map((h) =>
                              h.id === entry.id ? { ...h, awayTeam: e.target.value as EplTeam | '' } : h
                            ),
                          }));
                        }}
                        className={fieldBorder(miniSelectCls, `h2h.${entry.id}.awayTeam`)}
                      >
                        <option value="">Away Team</option>
                        {EPL_TEAMS.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Score (e.g. 2-1)"
                        value={entry.score}
                        onChange={(e) => {
                          markManual('headToHead', true);
                          markManual(`h2h.${entry.id}.score`, e.target.value.trim() !== '');
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.map((h) =>
                              h.id === entry.id ? { ...h, score: e.target.value } : h
                            ),
                          }));
                        }}
                        className={fieldBorder(miniInputCls, `h2h.${entry.id}.score`)}
                      />
                      <select
                        aria-label={`H2H ${idx + 1} Result`}
                        value={entry.matchResult}
                        onChange={(e) => {
                          markManual('headToHead', true);
                          markManual(`h2h.${entry.id}.matchResult`, e.target.value !== '');
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.map((h) =>
                              h.id === entry.id
                                ? { ...h, matchResult: e.target.value as HeadToHeadEntry['matchResult'] }
                                : h
                            ),
                          }));
                        }}
                        className={fieldBorder(miniSelectCls, `h2h.${entry.id}.matchResult`)}
                      >
                        <option value="">Result</option>
                        {H2H_RESULTS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        aria-label="Remove H2H row"
                        onClick={() => {
                          markManual('headToHead', true);
                          setForm((p) => ({
                            ...p,
                            headToHead: p.headToHead.filter((h) => h.id !== entry.id),
                          }));
                        }}
                        className="flex h-[34px] items-center justify-center rounded-lg border border-red-200 bg-white text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
        </>
        )}

        {activeSection === 'formation' && (
        <>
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
        </>
        )}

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
            {!isEditing && activeSection === 'data-entry' && (
              <button
                type="button"
                onClick={() => submitFormRecord(true)}
                className="min-h-[40px] rounded-full bg-[#181A1F] px-6 py-1.5 text-sm font-bold text-[#F6C945] transition-colors hover:bg-[#2A2D35]"
              >
                Save & Next Team →
              </button>
            )}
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
