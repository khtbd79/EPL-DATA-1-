import type {
  MatchRecord,
  PlayerAbsence,
  SubstitutionEntry,
  SuspendedPlayerEntry,
} from '../types/epl';
import { EPL_2026_27_ROSTERS } from './squads2026_27';
import { SEASONS, type EplTeam } from './teams';

function buildBenchSubstitutions(
  homeTeam: EplTeam,
  awayTeam: EplTeam,
  homeStarters: string[],
  awayStarters: string[],
  injuries: PlayerAbsence[],
  suspended: SuspendedPlayerEntry[]
): SubstitutionEntry[] {
  const buildForClub = (club: EplTeam, starters: string[]): SubstitutionEntry[] => {
    const starterSet = new Set(starters.filter(Boolean));
    const unavailable = new Set<string>();
    for (const sp of suspended) {
      if (sp.team === club && sp.playerName) unavailable.add(sp.playerName);
    }
    for (const abs of injuries) {
      if (
        abs.team === club &&
        abs.playerName &&
        (abs.status === 'Injured' || abs.status === 'Suspended')
      ) {
        unavailable.add(abs.playerName);
      }
    }

    const roster = EPL_2026_27_ROSTERS[club]?.players ?? [];
    return roster
      .filter((pl) => !starterSet.has(pl.name) && !unavailable.has(pl.name))
      .map((pl, idx) => ({
        id: `sub_w15_${club.replace(/\s+/g, '_').toLowerCase()}_${idx}`,
        team: club,
        playerName: pl.name,
        roleNote: `Bench (${pl.position})`,
      }));
  };

  return [...buildForClub(homeTeam, homeStarters), ...buildForClub(awayTeam, awayStarters)];
}

const W15_IPS_NEW_INJURIES: PlayerAbsence[] = [
  {
    id: 'abs_w15_ips_palacios',
    playerName: 'Exequiel Palacios',
    team: 'Ipswich Town',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_ips_furlong',
    playerName: 'Darnell Furlong',
    team: 'Ipswich Town',
    status: 'Doubtful',
    impactNote: 'Knee',
  },
  {
    id: 'abs_w15_new_jaouen',
    playerName: 'Ewen Jaouen',
    team: 'Newcastle United',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
];

const W15_IPS_NEW_SUSPENDED: SuspendedPlayerEntry[] = [
  {
    id: 'susp_w15_new_dedic',
    team: 'Newcastle United',
    playerName: 'Amar Dedić',
    reason: 'Red card (2nd yellow)',
  },
  {
    id: 'susp_w15_new_livramento',
    team: 'Newcastle United',
    playerName: 'Tino Livramento',
    reason: 'Red card (2nd yellow)',
  },
];

// Ipswich Town (3-4-2-1): GK, LCB, CB, RCB, LM, LCM, RCM, RM, LAM, RAM, ST
const W15_IPS_STARTERS = [
  'Christian Walton',
  'Jacob Greaves',
  "Dara O'Shea",
  'Issa Diop',
  'Leif Davis',
  'Florentino Luís',
  'Saša Lukić',
  'Abdoul Ouattara',
  'Julio Enciso',
  'Abdul Fatawu Issahaku',
  'Emersonn Correia da Silva',
];

// Newcastle United (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_NEW_STARTERS = [
  'Lukáš Horníček',
  'Lewis Hall',
  'Malick Thiaw',
  'Fabian Schär',
  'Dan Burn',
  'Jacob Ramsey',
  'Lewis Miley',
  'Harvey Barnes',
  'Joe Willock',
  'Anthony Elanga',
  'William Osula',
];

export function buildW15IpsNewFormationRecord(timestampIso: string): MatchRecord {
  return {
    id: 'formation_w15_ips_new_20261212',
    season: SEASONS[0],
    team: 'Ipswich Town',
    matchDate: '2026-12-12',
    opponent: 'Newcastle United',
    homeAway: 'Home',
    matchResult: 'Upcoming',
    last5Matches: ['', '', '', '', ''],
    homeAwayPerformance: 'Home',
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
    formation: '3-4-2-1',
    opponentFormation: '4-2-3-1',
    setPieceGoals: null,
    coachName: "Gary O'Neil",
    opponentCoachName: 'Matthias Jaissle',
    headToHead: [],
    injuriesSuspensions: W15_IPS_NEW_INJURIES,
    suspendedPlayers: W15_IPS_NEW_SUSPENDED,
    substitutions: buildBenchSubstitutions(
      'Ipswich Town',
      'Newcastle United',
      W15_IPS_STARTERS,
      W15_NEW_STARTERS,
      W15_IPS_NEW_INJURIES,
      W15_IPS_NEW_SUSPENDED
    ),
    confirmedStartingXI: {
      homePlayers: W15_IPS_STARTERS,
      awayPlayers: W15_NEW_STARTERS,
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
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };
}
