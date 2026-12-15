import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Pencil, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { EPL_TEAMS, type EplTeam } from '../constants/teams';
import { getAutoUpcomingFixtures } from '../constants/upcomingFixtures';
import type {
  MatchRecord,
  NavSection,
  TeamPointsEntry,
  UpcomingFixtureEntry,
  WeeklyMatchEntry,
} from '../types/epl';
import { detectUpcomingTargetWeek, getTopFiveAiMatches } from './AiTeamView';

interface FixturesViewProps {
  records: MatchRecord[];
  standings: TeamPointsEntry[];
  weeklyMatches: WeeklyMatchEntry[];
  customFixturesByWeek: Record<number, UpcomingFixtureEntry[]>;
  onSaveWeekFixtures: (week: number, fixtures: UpcomingFixtureEntry[]) => void;
  onResetWeekFixtures: (week: number) => void;
  onNavigate: (section: NavSection) => void;
}

interface EditableFixtureRow {
  id: string;
  homeTeam: EplTeam | '';
  awayTeam: EplTeam | '';
  matchDate: string;
  kickoffNote: string;
}

function formatDateBadge(isoDate: string): string {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatGroupDateHeader(isoDate: string): string {
  if (!isoDate) return 'Schedule TBA';
  const dt = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function extractKickoffTime(kickoffNote?: string): string {
  if (!kickoffNote) return 'VS';
  const parts = kickoffNote.split('·');
  if (parts.length > 1) {
    return parts[parts.length - 1].trim() || 'VS';
  }
  const timeMatch = kickoffNote.match(/\b\d{1,2}:\d{2}(?:\s?[AP]M)?\b/i);
  if (timeMatch) return timeMatch[0].toUpperCase();
  return 'VS';
}

function parseMinutesForSort(timeLabel: string): number {
  const m = timeLabel.match(/^(\d{1,2}):(\d{2})(?:\s?(AM|PM))?$/i);
  if (!m) return 9999;
  let hours = Number(m[1]);
  const mins = Number(m[2]);
  const meridiem = m[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  return hours * 60 + mins;
}

function toEditableRows(list: UpcomingFixtureEntry[]): EditableFixtureRow[] {
  return list.map((f) => ({
    id: f.id,
    homeTeam: f.homeTeam,
    awayTeam: f.awayTeam,
    matchDate: f.matchDate,
    kickoffNote: f.kickoffNote ?? '',
  }));
}

export const FixturesView: React.FC<FixturesViewProps> = ({
  records,
  standings,
  weeklyMatches,
  customFixturesByWeek,
  onSaveWeekFixtures,
  onResetWeekFixtures,
  onNavigate,
}) => {
  const defaultWeek = useMemo(
    () => detectUpcomingTargetWeek(weeklyMatches, standings),
    [weeklyMatches, standings]
  );

  const [selectedWeek, setSelectedWeek] = useState<number>(defaultWeek);
  const [isEditing, setIsEditing] = useState<boolean>(false);

  useEffect(() => {
    setSelectedWeek(defaultWeek);
    setIsEditing(false);
  }, [defaultWeek]);

  const [rows, setRows] = useState<EditableFixtureRow[]>(() =>
    toEditableRows(getAutoUpcomingFixtures(defaultWeek, weeklyMatches, customFixturesByWeek))
  );
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const activeWeekFixtures = useMemo(
    () => getAutoUpcomingFixtures(selectedWeek, weeklyMatches, customFixturesByWeek),
    [selectedWeek, weeklyMatches, customFixturesByWeek]
  );

  useEffect(() => {
    setRows(toEditableRows(activeWeekFixtures));
    setErrorMessage('');
  }, [activeWeekFixtures]);

  const dateRangeLabel = useMemo(() => {
    const dated = activeWeekFixtures
      .map((f) => f.matchDate)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    if (dated.length === 0) return `${activeWeekFixtures.length} Matches`;
    const first = formatGroupDateHeader(dated[0]);
    const last = formatGroupDateHeader(dated[dated.length - 1]);
    return first === last ? first : `${first} – ${last}`;
  }, [activeWeekFixtures]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, UpcomingFixtureEntry[]>();
    const sorted = [...activeWeekFixtures].sort((a, b) => {
      const dateCmp = (a.matchDate || '9999-99-99').localeCompare(b.matchDate || '9999-99-99');
      if (dateCmp !== 0) return dateCmp;
      return (
        parseMinutesForSort(extractKickoffTime(a.kickoffNote)) -
        parseMinutesForSort(extractKickoffTime(b.kickoffNote))
      );
    });

    for (const f of sorted) {
      const key = f.matchDate || `tba_${f.kickoffNote ?? selectedWeek}`;
      const group = map.get(key) ?? [];
      group.push(f);
      map.set(key, group);
    }

    return Array.from(map.entries()).map(([key, matches]) => ({
      key,
      label: key.startsWith('tba_')
        ? matches[0]?.kickoffNote ?? `Week ${selectedWeek}`
        : formatGroupDateHeader(key),
      matches,
    }));
  }, [activeWeekFixtures, selectedWeek]);

  const aiSelectedMatchSet = useMemo(() => {
    const topFive = getTopFiveAiMatches(
      selectedWeek,
      records,
      standings,
      weeklyMatches,
      customFixturesByWeek
    );
    const set = new Set<string>();
    for (const fs of topFive) {
      set.add(`${fs.fixture.homeTeam}|${fs.fixture.awayTeam}`);
    }
    return set;
  }, [selectedWeek, records, standings, weeklyMatches, customFixturesByWeek]);

  const hasCustomOverride = Boolean(
    customFixturesByWeek[selectedWeek] && customFixturesByWeek[selectedWeek].length > 0
  );

  const handleRowChange = (idx: number, patch: Partial<EditableFixtureRow>) => {
    setSaveMessage('');
    setErrorMessage('');
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (
          patch.matchDate !== undefined &&
          (!row.kickoffNote.trim() || row.kickoffNote.startsWith('Matchweek '))
        ) {
          const formatted = formatDateBadge(patch.matchDate);
          if (formatted) next.kickoffNote = formatted;
        }
        return next;
      })
    );
  };

  const handleAddRow = () => {
    if (rows.length >= 10) return;
    setSaveMessage('');
    setErrorMessage('');
    setRows((prev) => [
      ...prev,
      {
        id: `w${selectedWeek}_m${Date.now()}_${prev.length + 1}`,
        homeTeam: '',
        awayTeam: '',
        matchDate: '',
        kickoffNote: '',
      },
    ]);
  };

  const handleRemoveRow = (idx: number) => {
    setSaveMessage('');
    setErrorMessage('');
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    setSaveMessage('');
    setErrorMessage('');

    const validEntries: UpcomingFixtureEntry[] = [];
    const usedTeams = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.homeTeam && !r.awayTeam) continue;
      if (!r.homeTeam || !r.awayTeam) {
        setErrorMessage(`Match #${i + 1}: Home Team এবং Away Team দুটিই সিলেক্ট করুন।`);
        return;
      }
      if (r.homeTeam === r.awayTeam) {
        setErrorMessage(`Match #${i + 1}: Home Team ও Away Team একই হতে পারবে না।`);
        return;
      }
      if (usedTeams.has(r.homeTeam) || usedTeams.has(r.awayTeam)) {
        setErrorMessage(
          `Match #${i + 1}: একই সপ্তাহে একটি দলের একাধিক ম্যাচ রয়েছে (${r.homeTeam} / ${r.awayTeam})।`
        );
        return;
      }
      usedTeams.add(r.homeTeam);
      usedTeams.add(r.awayTeam);

      validEntries.push({
        id: r.id || `w${selectedWeek}_m${i + 1}`,
        week: selectedWeek,
        homeTeam: r.homeTeam,
        awayTeam: r.awayTeam,
        matchDate: r.matchDate.trim(),
        kickoffNote:
          r.kickoffNote.trim() || formatDateBadge(r.matchDate.trim()) || `Week ${selectedWeek}`,
      });
    }

    if (validEntries.length === 0) {
      setErrorMessage('কমপক্ষে ১টি ম্যাচ যুক্ত করুন।');
      return;
    }

    onSaveWeekFixtures(selectedWeek, validEntries);
    setSaveMessage(`Week ${selectedWeek}-এর ${validEntries.length}টি ম্যাচ সেভ হয়েছে।`);
    setIsEditing(false);
  };

  const handleReset = () => {
    onResetWeekFixtures(selectedWeek);
    setSaveMessage('');
    setErrorMessage('');
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setRows(toEditableRows(activeWeekFixtures));
    setErrorMessage('');
    setIsEditing(false);
  };

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-lg border border-[#1E2B44] bg-[#111A2B] text-slate-100">
        {/* Header Bar */}
        <div
          className="flex flex-col items-center gap-3 border-b border-[#253552] px-5 py-4 sm:px-6 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center"
          style={{
            background:
              'linear-gradient(90deg, rgba(185, 28, 38, 0.25) 0%, rgba(17, 26, 43, 0.96) 55%)',
          }}
        >
          <div className="hidden md:block" aria-hidden="true" />

          <div className="text-center">
            <h1 className="font-display text-xl font-bold text-white sm:text-2xl">
              Matchweek {selectedWeek} <span className="text-[#FF4D58]">Fixtures</span>
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-300">
              {dateRangeLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 md:justify-end">
            <select
              aria-label="Select Matchweek"
              value={selectedWeek}
              onChange={(e) => {
                setSelectedWeek(Number(e.target.value));
                setSaveMessage('');
                setErrorMessage('');
                setIsEditing(false);
              }}
              className="min-h-[38px] rounded-sm border border-[#253552] bg-[#0D1524] px-3 text-xs font-bold text-slate-100 focus:border-[#D9232E] focus:outline-none sm:text-sm"
            >
              {Array.from({ length: 38 }, (_, i) => i + 1).map((wk) => (
                <option key={wk} value={wk}>
                  Week {wk}
                </option>
              ))}
            </select>

            {!isEditing ? (
              <button
                type="button"
                onClick={() => {
                  setSaveMessage('');
                  setIsEditing(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3.5 text-xs font-bold text-slate-100 transition-colors hover:border-[#D9232E] hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            ) : (
              <>
                {rows.length < 10 && (
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3 text-xs font-bold text-slate-100 transition-colors hover:border-slate-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Match</span>
                  </button>
                )}

                {hasCustomOverride && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3 text-xs font-bold text-slate-300 transition-colors hover:border-slate-400 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#2A3B5B] bg-[#162136] px-3 text-xs font-bold text-slate-300 transition-colors hover:border-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm bg-[#D9232E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </>
            )}
          </div>
        </div>

        {(errorMessage || saveMessage) && (
          <div className="border-b border-[#1E2B44] bg-[#0D1524] px-5 py-2.5 sm:px-6">
            {errorMessage && (
              <p className="text-xs font-bold text-[#FF5B64]" role="alert">
                {errorMessage}
              </p>
            )}
            {saveMessage && (
              <p className="text-xs font-bold text-emerald-400">
                {saveMessage}
              </p>
            )}
          </div>
        )}

        {!isEditing ? (
          /* Clean Premier League Style Date-Grouped View */
          <div className="space-y-4 p-4 sm:p-6">
            {groupedByDate.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#253552] bg-[#0D1524] px-4 py-10 text-center text-sm font-medium text-slate-400">
                এই সপ্তাহের কোনো ফিকচার এন্ট্রি করা হয়নি। Edit বাটনে ক্লিক করে ম্যাচ যোগ করুন।
              </div>
            ) : (
              groupedByDate.map((group) => (
                <div
                  key={group.key}
                  className="overflow-hidden rounded-md border border-[#1E2B44] bg-[#0D1524]"
                >
                  <div className="flex items-center justify-between border-b border-[#1E2B44] bg-[#162136] px-4 py-2.5 sm:px-5">
                    <span className="text-xs font-bold tracking-wide text-white sm:text-sm">
                      {group.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {group.matches.length} {group.matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>

                  <div className="divide-y divide-[#1A263D]">
                    {group.matches.map((match) => {
                      const isAiSelected = aiSelectedMatchSet.has(
                        `${match.homeTeam}|${match.awayTeam}`
                      );
                      const innerContent = (
                        <>
                          <div
                            className={`truncate text-right text-sm font-bold sm:text-base ${
                              isAiSelected ? 'text-white' : 'text-slate-200'
                            }`}
                          >
                            {match.homeTeam}
                          </div>

                          <div
                            className={`min-w-[82px] rounded-sm border px-3 py-1.5 text-center font-mono-num text-xs font-extrabold sm:min-w-[92px] ${
                              isAiSelected
                                ? 'border-[#D9232E] bg-[#D9232E] text-white'
                                : 'border-[#253552] bg-[#152036] text-slate-200'
                            }`}
                          >
                            {extractKickoffTime(match.kickoffNote)}
                          </div>

                          <div
                            className={`truncate text-left text-sm font-bold sm:text-base ${
                              isAiSelected ? 'text-white' : 'text-slate-200'
                            }`}
                          >
                            {match.awayTeam}
                          </div>
                        </>
                      );

                      return (
                        <div
                          key={match.id}
                          className="bg-[#0D1524] px-3 py-2 transition-colors hover:bg-[#131E33] sm:px-6"
                        >
                          {isAiSelected ? (
                            <button
                              type="button"
                              onClick={() => onNavigate('ai-team')}
                              className="mx-auto grid w-full max-w-[540px] cursor-pointer grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-sm border border-[#D9232E]/75 bg-[#D9232E]/12 px-4 py-2 transition-colors hover:border-[#D9232E] hover:bg-[#D9232E]/20 focus-visible:outline-2 focus-visible:outline-[#D9232E] sm:gap-5"
                            >
                              {innerContent}
                            </button>
                          ) : (
                            <div className="mx-auto grid w-full max-w-[540px] grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-sm px-4 py-2 sm:gap-5">
                              {innerContent}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          /* Inline Edit Mode for Updating the 10 Matches */
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] table-fixed text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#1E2B44] bg-[#0D1524] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="w-12 px-4 py-2.5 text-center">#</th>
                  <th className="w-[220px] px-3 py-2.5">Home Team</th>
                  <th className="w-[220px] px-3 py-2.5">Away Team</th>
                  <th className="w-[150px] px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Kickoff Display</th>
                  <th className="w-16 px-3 py-2.5 text-center">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2942] bg-[#0F1727]">
                {rows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-[#162238]">
                    <td className="px-4 py-2.5 text-center">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm bg-[#D9232E] font-mono-num text-xs font-extrabold text-white">
                        {idx + 1}
                      </span>
                    </td>

                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Match ${idx + 1} Home Team`}
                        value={row.homeTeam}
                        onChange={(e) =>
                          handleRowChange(idx, { homeTeam: e.target.value as EplTeam | '' })
                        }
                        className="min-h-[38px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2.5 text-xs font-semibold text-slate-100 focus:border-[#D9232E] focus:outline-none sm:text-sm"
                      >
                        <option value="">Select Home Team</option>
                        {EPL_TEAMS.map((team) => (
                          <option key={team} value={team}>
                            {team}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Match ${idx + 1} Away Team`}
                        value={row.awayTeam}
                        onChange={(e) =>
                          handleRowChange(idx, { awayTeam: e.target.value as EplTeam | '' })
                        }
                        className="min-h-[38px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2.5 text-xs font-semibold text-slate-100 focus:border-[#D9232E] focus:outline-none sm:text-sm"
                      >
                        <option value="">Select Away Team</option>
                        {EPL_TEAMS.map((team) => (
                          <option key={team} value={team}>
                            {team}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-2.5">
                      <input
                        type="date"
                        aria-label={`Match ${idx + 1} Date`}
                        value={row.matchDate}
                        onChange={(e) => handleRowChange(idx, { matchDate: e.target.value })}
                        className="min-h-[38px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2.5 font-mono-num text-xs font-medium text-slate-100 focus:border-[#D9232E] focus:outline-none"
                      />
                    </td>

                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        aria-label={`Match ${idx + 1} Kickoff Display`}
                        placeholder="e.g. Sat, Dec 12 · 9:00 PM"
                        value={row.kickoffNote}
                        onChange={(e) => handleRowChange(idx, { kickoffNote: e.target.value })}
                        className="min-h-[38px] w-full rounded-sm border border-[#253552] bg-[#0B111E] px-2.5 text-xs font-medium text-slate-100 placeholder:text-slate-500 focus:border-[#D9232E] focus:outline-none"
                      />
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        aria-label={`Remove match ${idx + 1}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#253552] bg-[#162136] text-slate-400 transition-colors hover:border-[#D9232E] hover:bg-[#D9232E]/15 hover:text-[#FF5B64]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-end border-t border-[#1E2B44] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate('ai-team')}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-sm bg-[#D9232E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#EF2B36]"
          >
            <span>Open AI Team</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
};
