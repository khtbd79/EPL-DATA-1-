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
  suspended: SuspendedPlayerEntry[],
  weekTag = 'w15'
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
        id: `sub_${weekTag}_${club.replace(/\s+/g, '_').toLowerCase()}_${idx}`,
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

const W15_MCI_CHE_INJURIES: PlayerAbsence[] = [
  {
    id: 'abs_w15_mci_kovacic',
    playerName: 'Mateo Kovačić',
    team: 'Manchester City',
    status: 'Doubtful',
    impactNote: 'Muscle',
  },
  {
    id: 'abs_w15_mci_cherki',
    playerName: 'Rayan Cherki',
    team: 'Manchester City',
    status: 'Doubtful',
    impactNote: 'Illness',
  },
  {
    id: 'abs_w15_che_anselmino',
    playerName: 'Aaron Anselmino',
    team: 'Chelsea',
    status: 'Injured',
    impactNote: 'Knock',
  },
  {
    id: 'abs_w15_che_hato',
    playerName: 'Jorrel Hato',
    team: 'Chelsea',
    status: 'Injured',
    impactNote: 'Knock',
  },
  {
    id: 'abs_w15_che_joao_pedro',
    playerName: 'João Pedro',
    team: 'Chelsea',
    status: 'Injured',
    impactNote: 'Muscle',
  },
  {
    id: 'abs_w15_che_lacroix',
    playerName: 'Maxence Lacroix',
    team: 'Chelsea',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_che_reece_james',
    playerName: 'Reece James',
    team: 'Chelsea',
    status: 'Injured',
    impactNote: 'Knee',
  },
];

// Manchester City (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_MCI_STARTERS = [
  'Gianluigi Donnarumma',
  "Nico O'Reilly",
  'Marc Guéhi',
  'Rúben Dias',
  'Matheus Nunes',
  'Elliot Anderson',
  'Ayyoub Bouaddi',
  'Antoine Semenyo',
  'Enzo Fernández',
  'Iliman Ndiaye',
  'Erling Haaland',
];

// Chelsea (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_CHE_STARTERS = [
  'Emiliano Martínez',
  'Pep Chavarría',
  'Levi Colwill',
  'Josh Acheampong',
  'Marco Palestra',
  'Moisés Caicedo',
  'Roméo Lavia',
  'Morgan Rogers',
  'Cole Palmer',
  'Pedro Neto',
  'Danny Welbeck',
];

export function buildW15MciCheFormationRecord(timestampIso: string): MatchRecord {
  return {
    id: 'formation_w15_mci_che_20261212',
    season: SEASONS[0],
    team: 'Manchester City',
    matchDate: '2026-12-12',
    opponent: 'Chelsea',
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
    formation: '4-2-3-1',
    opponentFormation: '4-2-3-1',
    setPieceGoals: null,
    coachName: 'Enzo Maresca',
    opponentCoachName: 'Xabi Alonso',
    headToHead: [],
    injuriesSuspensions: W15_MCI_CHE_INJURIES,
    suspendedPlayers: [],
    substitutions: buildBenchSubstitutions(
      'Manchester City',
      'Chelsea',
      W15_MCI_STARTERS,
      W15_CHE_STARTERS,
      W15_MCI_CHE_INJURIES,
      []
    ),
    confirmedStartingXI: {
      homePlayers: W15_MCI_STARTERS,
      awayPlayers: W15_CHE_STARTERS,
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

const W15_COV_AVL_INJURIES: PlayerAbsence[] = [
  {
    id: 'abs_w15_cov_amenda',
    playerName: 'Aurèle Amenda',
    team: 'Coventry City',
    status: 'Injured',
    impactNote: 'Calf',
  },
  {
    id: 'abs_w15_cov_wright',
    playerName: 'Haji Wright',
    team: 'Coventry City',
    status: 'Injured',
    impactNote: 'Muscle',
  },
  {
    id: 'abs_w15_cov_eccles',
    playerName: 'Josh Eccles',
    team: 'Coventry City',
    status: 'Injured',
    impactNote: 'Knock',
  },
  {
    id: 'abs_w15_cov_awoniyi',
    playerName: 'Taiwo Awoniyi',
    team: 'Coventry City',
    status: 'Injured',
    impactNote: 'Ankle',
  },
  {
    id: 'abs_w15_avl_onana',
    playerName: 'Amadou Onana',
    team: 'Aston Villa',
    status: 'Injured',
    impactNote: 'Cruciate ligament',
  },
  {
    id: 'abs_w15_avl_ruggeri',
    playerName: 'Matteo Ruggeri',
    team: 'Aston Villa',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_avl_mings',
    playerName: 'Tyrone Mings',
    team: 'Aston Villa',
    status: 'Doubtful',
    impactNote: 'Hamstring',
  },
];

// Coventry City (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_COV_STARTERS = [
  'Carl Rushworth',
  'Stephen Mfuni',
  'Ethan Pinnock',
  'Bobby Thomas',
  'Milan van Ewijk',
  'Victor Torp',
  'Matt Grimes',
  'Yann Gboho',
  'Jack Rudoni',
  'Tatsuhiro Sakamoto',
  'Brandon Thomas-Asante',
];

// Aston Villa (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_AVL_STARTERS = [
  'Zion Suzuki',
  'Ian Maatsen',
  'Pau Torres',
  'Victor Lindelöf',
  'Matty Cash',
  'João Gomes',
  'Taylor Harwood-Bellis',
  'Johan Manzambi',
  'Emiliano Buendía',
  'John McGinn',
  'Nicolas Jackson',
];

export function buildW15CovAvlFormationRecord(timestampIso: string): MatchRecord {
  return {
    id: 'formation_w15_cov_avl_20261213',
    season: SEASONS[0],
    team: 'Coventry City',
    matchDate: '2026-12-13',
    opponent: 'Aston Villa',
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
    formation: '4-2-3-1',
    opponentFormation: '4-2-3-1',
    setPieceGoals: null,
    coachName: 'Frank Lampard',
    opponentCoachName: 'Unai Emery',
    headToHead: [],
    injuriesSuspensions: W15_COV_AVL_INJURIES,
    suspendedPlayers: [],
    substitutions: buildBenchSubstitutions(
      'Coventry City',
      'Aston Villa',
      W15_COV_STARTERS,
      W15_AVL_STARTERS,
      W15_COV_AVL_INJURIES,
      []
    ),
    confirmedStartingXI: {
      homePlayers: W15_COV_STARTERS,
      awayPlayers: W15_AVL_STARTERS,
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

const W15_CRY_MUN_INJURIES: PlayerAbsence[] = [
  {
    id: 'abs_w15_cry_riad',
    playerName: 'Chadi Riad',
    team: 'Crystal Palace',
    status: 'Injured',
    impactNote: 'Knee',
  },
  {
    id: 'abs_w15_cry_sarr',
    playerName: 'Ismaïla Sarr',
    team: 'Crystal Palace',
    status: 'Injured',
    impactNote: 'Groin',
  },
  {
    id: 'abs_w15_cry_mitchell',
    playerName: 'Tyrick Mitchell',
    team: 'Crystal Palace',
    status: 'Doubtful',
    impactNote: 'Physical discomfort',
  },
  {
    id: 'abs_w15_mun_sesko',
    playerName: 'Benjamin Šeško',
    team: 'Manchester United',
    status: 'Injured',
    impactNote: 'Leg',
  },
  {
    id: 'abs_w15_mun_baleba',
    playerName: 'Carlos Baleba',
    team: 'Manchester United',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_mun_yoro',
    playerName: 'Leny Yoro',
    team: 'Manchester United',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_mun_martinez',
    playerName: 'Lisandro Martínez',
    team: 'Manchester United',
    status: 'Injured',
    impactNote: 'Knock',
  },
  {
    id: 'abs_w15_mun_ugarte',
    playerName: 'Manuel Ugarte',
    team: 'Manchester United',
    status: 'Injured',
    impactNote: 'Cruciate ligament',
  },
  {
    id: 'abs_w15_mun_maguire',
    playerName: 'Harry Maguire',
    team: 'Manchester United',
    status: 'Doubtful',
    impactNote: 'Physical discomfort',
  },
  {
    id: 'abs_w15_mun_mainoo',
    playerName: 'Kobbie Mainoo',
    team: 'Manchester United',
    status: 'Doubtful',
    impactNote: 'Illness',
  },
];

// Crystal Palace (3-4-2-1): GK, LCB, CB, RCB, LM, LCM, RCM, RM, LAM, RAM, ST
const W15_CRY_STARTERS = [
  'Dean Henderson',
  'Jaydee Canvot',
  'Axel Disasi',
  'Chris Richards',
  'Ben Chilwell',
  'Daichi Kamada',
  'Adam Wharton',
  'Óscar Mingueza',
  'Yéremy Pino',
  'Darío Osorio',
  'Jean-Philippe Mateta',
];

// Manchester United (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_MUN_STARTERS = [
  'Senne Lammens',
  'Luke Shaw',
  'Harry Maguire',
  'Matthijs de Ligt',
  'Diogo Dalot',
  'Andrey Santos',
  'Youri Tielemans',
  'Mason Mount',
  'Bruno Fernandes',
  'Bryan Mbeumo',
  'Matheus Cunha',
];

export function buildW15CryMunFormationRecord(timestampIso: string): MatchRecord {
  return {
    id: 'formation_w15_cry_mun_20261214',
    season: SEASONS[0],
    team: 'Crystal Palace',
    matchDate: '2026-12-14',
    opponent: 'Manchester United',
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
    coachName: 'Thomas Frank',
    opponentCoachName: 'Mauricio Pochettino',
    headToHead: [],
    injuriesSuspensions: W15_CRY_MUN_INJURIES,
    suspendedPlayers: [],
    substitutions: buildBenchSubstitutions(
      'Crystal Palace',
      'Manchester United',
      W15_CRY_STARTERS,
      W15_MUN_STARTERS,
      W15_CRY_MUN_INJURIES,
      []
    ),
    confirmedStartingXI: {
      homePlayers: W15_CRY_STARTERS,
      awayPlayers: W15_MUN_STARTERS,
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

const W15_FUL_BRE_INJURIES: PlayerAbsence[] = [
  {
    id: 'abs_w15_ful_lecomte',
    playerName: 'Benjamin Lecomte',
    team: 'Fulham',
    status: 'Injured',
    impactNote: 'Achilles tendon',
  },
  {
    id: 'abs_w15_ful_larsson',
    playerName: 'Hugo Larsson',
    team: 'Fulham',
    status: 'Injured',
    impactNote: 'Muscle',
  },
  {
    id: 'abs_w15_ful_bobb',
    playerName: 'Oscar Bobb',
    team: 'Fulham',
    status: 'Injured',
    impactNote: 'Groin',
  },
  {
    id: 'abs_w15_ful_sessegnon',
    playerName: 'Ryan Sessegnon',
    team: 'Fulham',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_bre_hickey',
    playerName: 'Aaron Hickey',
    team: 'Brentford',
    status: 'Injured',
    impactNote: 'Hamstring',
  },
  {
    id: 'abs_w15_bre_milambo',
    playerName: 'Antoni Milambo',
    team: 'Brentford',
    status: 'Injured',
    impactNote: 'Cruciate ligament',
  },
];

const W15_FUL_BRE_SUSPENDED: SuspendedPlayerEntry[] = [
  {
    id: 'susp_w15_ful_bassey',
    team: 'Fulham',
    playerName: 'Calvin Bassey',
    reason: 'Acc. yellow cards',
  },
];

// Fulham (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_FUL_STARTERS = [
  'Bernd Leno',
  'Antonee Robinson',
  'Calvin Bassey',
  'David Affengruber',
  'Timothy Castagne',
  'Shea Charles',
  'Sander Berge',
  'César Palacios',
  'Josh King',
  'Kevin',
  'Rodrigo Muniz',
];

// Brentford (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W15_BRE_STARTERS = [
  'Caoimhín Kelleher',
  'Keane Lewis-Potter',
  'Sepp van den Berg',
  'Kristoffer Ajer',
  'Michael Kayode',
  'Vitaly Janelt',
  'Mamadou Sangaré',
  'Jaidon Anthony',
  'Mikkel Damsgaard',
  'Dango Ouattara',
  'Igor Thiago',
];

export function buildW15FulBreFormationRecord(timestampIso: string): MatchRecord {
  return {
    id: 'formation_w15_ful_bre_20261212',
    season: SEASONS[0],
    team: 'Fulham',
    matchDate: '2026-12-12',
    opponent: 'Brentford',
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
    formation: '4-2-3-1',
    opponentFormation: '4-2-3-1',
    setPieceGoals: null,
    coachName: 'Álvaro Arbeloa',
    opponentCoachName: 'Keith Andrews',
    headToHead: [],
    injuriesSuspensions: W15_FUL_BRE_INJURIES,
    suspendedPlayers: W15_FUL_BRE_SUSPENDED,
    substitutions: buildBenchSubstitutions(
      'Fulham',
      'Brentford',
      W15_FUL_STARTERS,
      W15_BRE_STARTERS,
      W15_FUL_BRE_INJURIES,
      W15_FUL_BRE_SUSPENDED
    ),
    confirmedStartingXI: {
      homePlayers: W15_FUL_STARTERS,
      awayPlayers: W15_BRE_STARTERS,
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

function buildFormationSeedRecord(params: {
  id: string;
  homeTeam: EplTeam;
  awayTeam: EplTeam;
  matchDate: string;
  homeFormation: string;
  awayFormation: string;
  homeCoach: string;
  awayCoach: string;
  homeStarters: string[];
  awayStarters: string[];
  injuries: PlayerAbsence[];
  suspended: SuspendedPlayerEntry[];
  weekTag: string;
  timestampIso: string;
  referee?: string;
  weather?: string;
}): MatchRecord {
  return {
    id: params.id,
    season: SEASONS[0],
    team: params.homeTeam,
    matchDate: params.matchDate,
    opponent: params.awayTeam,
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
    formation: params.homeFormation,
    opponentFormation: params.awayFormation,
    setPieceGoals: null,
    coachName: params.homeCoach,
    opponentCoachName: params.awayCoach,
    headToHead: [],
    injuriesSuspensions: params.injuries,
    suspendedPlayers: params.suspended,
    substitutions: buildBenchSubstitutions(
      params.homeTeam,
      params.awayTeam,
      params.homeStarters,
      params.awayStarters,
      params.injuries,
      params.suspended,
      params.weekTag
    ),
    confirmedStartingXI: {
      homePlayers: params.homeStarters,
      awayPlayers: params.awayStarters,
    },
    restDays: null,
    fixtureCongestion: [],
    referee: params.referee ?? '',
    weather: params.weather ?? '',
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
    createdAt: params.timestampIso,
    updatedAt: params.timestampIso,
  };
}

// ============================================================================
// WEEK 16 FORMATIONS, STARTING XI, BENCH & INJURIES / SUSPENSIONS
// ============================================================================

const W16_ARS_MUN_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w16_ars_saka', playerName: 'Bukayo Saka', team: 'Arsenal', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w16_mun_sesko', playerName: 'Benjamin Šeško', team: 'Manchester United', status: 'Injured', impactNote: 'Leg' },
  { id: 'abs_w16_mun_baleba', playerName: 'Carlos Baleba', team: 'Manchester United', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w16_mun_yoro', playerName: 'Leny Yoro', team: 'Manchester United', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w16_mun_martinez', playerName: 'Lisandro Martínez', team: 'Manchester United', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w16_mun_ugarte', playerName: 'Manuel Ugarte', team: 'Manchester United', status: 'Injured', impactNote: 'Cruciate ligament' },
];

// Arsenal (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_ARS_STARTERS = [
  'David Raya',
  'Riccardo Calafiori',
  'Gabriel Magalhães',
  'William Saliba',
  'Ben White',
  'Bruno Guimarães',
  'Declan Rice',
  'Christos Tzolis',
  'Martin Ødegaard',
  'Noni Madueke',
  'Kai Havertz',
];

// Manchester United (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_MUN_STARTERS = [
  'Senne Lammens',
  'Luke Shaw',
  'Ayden Heaven',
  'Harry Maguire',
  'Diogo Dalot',
  'Andrey Santos',
  'Youri Tielemans',
  'Mason Mount',
  'Bruno Fernandes',
  'Bryan Mbeumo',
  'Joshua Zirkzee',
];

export function buildW16ArsMunFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w16_ars_mun_20261220',
    homeTeam: 'Arsenal',
    awayTeam: 'Manchester United',
    matchDate: '2026-12-20',
    homeFormation: '4-2-3-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Mikel Arteta',
    awayCoach: 'Mauricio Pochettino',
    homeStarters: W16_ARS_STARTERS,
    awayStarters: W16_MUN_STARTERS,
    injuries: W16_ARS_MUN_INJURIES,
    suspended: [],
    weekTag: 'w16',
    timestampIso,
  });
}

const W16_BHA_IPS_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w16_bha_mitoma', playerName: 'Kaoru Mitoma', team: 'Brighton', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w16_bha_yalcouye', playerName: 'Malick Yalcouyé', team: 'Brighton', status: 'Injured', impactNote: 'Appendicitis' },
  { id: 'abs_w16_bha_tzimas', playerName: 'Stefanos Tzimas', team: 'Brighton', status: 'Injured', impactNote: 'Cruciate ligament' },
  { id: 'abs_w16_ips_furlong', playerName: 'Darnell Furlong', team: 'Ipswich Town', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w16_ips_palacios', playerName: 'Exequiel Palacios', team: 'Ipswich Town', status: 'Injured', impactNote: 'Hamstring' },
];

// Brighton (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_BHA_STARTERS = [
  'Bart Verbruggen',
  'Olivier Boscagli',
  'Pascal Struijk',
  'Luka Vušković',
  'Ferdi Kadıoğlu',
  'Chema Andrés',
  'Pascal Groß',
  'Maxim De Cuyper',
  'Jack Hinshelwood',
  'Diego Gómez',
  'Charalampos Kostoulas',
];

// Ipswich Town (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_IPS_STARTERS = [
  'Christian Walton',
  'Leif Davis',
  'Jacob Greaves',
  'Issa Diop',
  "Dara O'Shea",
  'Florentino Luís',
  'Saša Lukić',
  'Abdoul Ouattara',
  'Julio Enciso',
  'Abdul Fatawu Issahaku',
  'Emersonn Correia da Silva',
];

export function buildW16BhaIpsFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w16_bha_ips_20261220',
    homeTeam: 'Brighton',
    awayTeam: 'Ipswich Town',
    matchDate: '2026-12-20',
    homeFormation: '4-2-3-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Fabian Hürzeler',
    awayCoach: "Gary O'Neil",
    homeStarters: W16_BHA_STARTERS,
    awayStarters: W16_IPS_STARTERS,
    injuries: W16_BHA_IPS_INJURIES,
    suspended: [],
    weekTag: 'w16',
    timestampIso,
  });
}

const W16_CHE_AVL_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w16_che_anselmino', playerName: 'Aaron Anselmino', team: 'Chelsea', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w16_che_emegha', playerName: 'Emanuel Emegha', team: 'Chelsea', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w16_che_hato', playerName: 'Jorrel Hato', team: 'Chelsea', status: 'Injured', impactNote: 'Back' },
  { id: 'abs_w16_che_joao_pedro', playerName: 'João Pedro', team: 'Chelsea', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w16_che_james', playerName: 'Reece James', team: 'Chelsea', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w16_avl_onana', playerName: 'Amadou Onana', team: 'Aston Villa', status: 'Injured', impactNote: 'Cruciate ligament' },
  { id: 'abs_w16_avl_goretzka', playerName: 'Leon Goretzka', team: 'Aston Villa', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w16_avl_lindelof', playerName: 'Victor Lindelöf', team: 'Aston Villa', status: 'Injured', impactNote: 'Hamstring' },
];

const W16_CHE_AVL_SUSPENDED: SuspendedPlayerEntry[] = [
  {
    id: 'susp_w16_avl_garnacho',
    team: 'Aston Villa',
    playerName: 'Alejandro Garnacho',
    reason: "Club's decision",
  },
];

// Chelsea (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_CHE_STARTERS = [
  'Emiliano Martínez',
  'Pep Chavarría',
  'Levi Colwill',
  'Josh Acheampong',
  'Marco Palestra',
  'Roméo Lavia',
  'Moisés Caicedo',
  'Pedro Neto',
  'Morgan Rogers',
  'Cole Palmer',
  'Danny Welbeck',
];

// Aston Villa (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_AVL_STARTERS = [
  'Zion Suzuki',
  'Ian Maatsen',
  'Tyrone Mings',
  'Taylor Harwood-Bellis',
  'Matty Cash',
  'João Gomes',
  'Boubacar Kamara',
  'Ibrahim Mbaye',
  'Johan Manzambi',
  'John McGinn',
  'Nicolas Jackson',
];

export function buildW16CheAvlFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w16_che_avl_20261222',
    homeTeam: 'Chelsea',
    awayTeam: 'Aston Villa',
    matchDate: '2026-12-22',
    homeFormation: '4-2-3-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Xabi Alonso',
    awayCoach: 'Unai Emery',
    homeStarters: W16_CHE_STARTERS,
    awayStarters: W16_AVL_STARTERS,
    injuries: W16_CHE_AVL_INJURIES,
    suspended: W16_CHE_AVL_SUSPENDED,
    weekTag: 'w16',
    timestampIso,
  });
}

const W16_BOU_COV_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w16_bou_toth', playerName: 'Alex Tóth', team: 'Bournemouth', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w16_bou_juanlu', playerName: 'Juanlu Sánchez', team: 'Bournemouth', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w16_bou_araujo', playerName: 'Julián Araujo', team: 'Bournemouth', status: 'Injured', impactNote: 'Thigh' },
  { id: 'abs_w16_cov_wright', playerName: 'Haji Wright', team: 'Coventry City', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w16_cov_eccles', playerName: 'Josh Eccles', team: 'Coventry City', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w16_cov_awoniyi', playerName: 'Taiwo Awoniyi', team: 'Coventry City', status: 'Injured', impactNote: 'Ankle' },
];

// Bournemouth (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_BOU_STARTERS = [
  'Djordje Petrović',
  'Adrien Truffert',
  'António Silva',
  'James Hill',
  'Adam Smith',
  'Alex Scott',
  'Tyler Adams',
  'Marcus Tavernier',
  'Justin Kluivert',
  'Rayan',
  'Francisco Evanilson',
];

// Coventry City (3-4-2-1): GK, LCB, CB, RCB, LM, LCM, RCM, RM, LAM, RAM, ST
const W16_COV_STARTERS = [
  'Carl Rushworth',
  'Stephen Mfuni',
  'Ethan Pinnock',
  'Bobby Thomas',
  'Jay Dasilva',
  'Jack Rudoni',
  'Victor Torp',
  'Milan van Ewijk',
  'Gustavo Hamer',
  'Tatsuhiro Sakamoto',
  'Brandon Thomas-Asante',
];

export function buildW16BouCovFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w16_bou_cov_20261219',
    homeTeam: 'Bournemouth',
    awayTeam: 'Coventry City',
    matchDate: '2026-12-19',
    homeFormation: '4-2-3-1',
    awayFormation: '3-4-2-1',
    homeCoach: 'Marco Rose',
    awayCoach: 'Frank Lampard',
    homeStarters: W16_BOU_STARTERS,
    awayStarters: W16_COV_STARTERS,
    injuries: W16_BOU_COV_INJURIES,
    suspended: [],
    weekTag: 'w16',
    timestampIso,
  });
}

const W16_LEE_FUL_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w16_lee_aaronson', playerName: 'Brenden Aaronson', team: 'Leeds United', status: 'Injured', impactNote: 'Foot' },
  { id: 'abs_w16_lee_joseph', playerName: 'Mateo Joseph', team: 'Leeds United', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w16_lee_okafor', playerName: 'Noah Okafor', team: 'Leeds United', status: 'Injured', impactNote: 'Calf' },
  { id: 'abs_w16_ful_lecomte', playerName: 'Benjamin Lecomte', team: 'Fulham', status: 'Injured', impactNote: 'Achilles tendon' },
  { id: 'abs_w16_ful_smith_rowe', playerName: 'Emile Smith Rowe', team: 'Fulham', status: 'Injured', impactNote: 'Hip' },
  { id: 'abs_w16_ful_larsson', playerName: 'Hugo Larsson', team: 'Fulham', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w16_ful_king', playerName: 'Josh King', team: 'Fulham', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w16_ful_bobb', playerName: 'Oscar Bobb', team: 'Fulham', status: 'Injured', impactNote: 'Groin' },
  { id: 'abs_w16_ful_sessegnon', playerName: 'Ryan Sessegnon', team: 'Fulham', status: 'Injured', impactNote: 'Hamstring' },
];

// Leeds United (3-4-2-1): GK, LCB, CB, RCB, LM, LCM, RCM, RM, LAM, RAM, ST
const W16_LEE_STARTERS = [
  'James Trafford',
  'Tarik Muharemović',
  'Nico Elvedi',
  'James Justin',
  'Gabriel Gudmundsson',
  'Ao Tanaka',
  'Ethan Ampadu',
  'Jayden Bogle',
  'Harry Wilson',
  'Sean Longstaff',
  'Dominic Calvert-Lewin',
];

// Fulham (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W16_FUL_STARTERS = [
  'Bernd Leno',
  'Antonee Robinson',
  'Jorge Cuenca',
  'David Affengruber',
  'Kenny Tete',
  'Shea Charles',
  'Sander Berge',
  'César Palacios',
  'Alex Iwobi',
  'Kevin',
  'Rodrigo Muniz',
];

export function buildW16LeeFulFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w16_lee_ful_20261219',
    homeTeam: 'Leeds United',
    awayTeam: 'Fulham',
    matchDate: '2026-12-19',
    homeFormation: '3-4-2-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Daniel Farke',
    awayCoach: 'Álvaro Arbeloa',
    homeStarters: W16_LEE_STARTERS,
    awayStarters: W16_FUL_STARTERS,
    injuries: W16_LEE_FUL_INJURIES,
    suspended: [],
    weekTag: 'w16',
    timestampIso,
  });
}

export const W16_FORMATION_BUILDERS: Array<(timestampIso: string) => MatchRecord> = [
  buildW16BouCovFormationRecord,
  buildW16LeeFulFormationRecord,
  buildW16BhaIpsFormationRecord,
  buildW16ArsMunFormationRecord,
  buildW16CheAvlFormationRecord,
];

// =============================================================================
// Matchweek 18 Possible Lineups, Formations, Injuries & Suspensions (Batch 1)
// Verified from user's Sofascore screenshots (Dec 29, 2026)
// =============================================================================

// 1. Fulham vs Arsenal (Thu, Dec 31 · 01:30 BST)
const W18_FUL_ARS_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w18_ful_lecomte', playerName: 'Benjamin Lecomte', team: 'Fulham', status: 'Injured', impactNote: 'Achilles tendon' },
  { id: 'abs_w18_ful_king', playerName: 'Josh King', team: 'Fulham', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w18_ful_bobb', playerName: 'Oscar Bobb', team: 'Fulham', status: 'Injured', impactNote: 'Groin' },
  { id: 'abs_w18_ful_sessegnon', playerName: 'Ryan Sessegnon', team: 'Fulham', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w18_ars_lewis_skelly', playerName: 'Myles Lewis-Skelly', team: 'Arsenal', status: 'Doubtful', impactNote: 'Back' },
];

// Fulham (4-3-3): GK, LB, LCB, RCB, RB, LCM, CDM, RCM, LW, ST, RW
const W18_FUL_STARTERS = [
  'Bernd Leno',
  'Antonee Robinson',
  'Calvin Bassey',
  'David Affengruber',
  'Kenny Tete',
  'Shea Charles',
  'Harrison Reed',
  'Sander Berge',
  'Alex Iwobi',
  'Rodrigo Muniz',
  'M. Zepa',
];

// Arsenal (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_ARS_STARTERS = [
  'David Raya',
  'Piero Hincapié',
  'Gabriel Magalhães',
  'William Saliba',
  'Jurriën Timber',
  'Bruno Guimarães',
  'Declan Rice',
  'Christos Tzolis',
  'Martin Ødegaard',
  'Noni Madueke',
  'Kai Havertz',
];

export function buildW18FulArsFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w18_ful_ars_20261231',
    homeTeam: 'Fulham',
    awayTeam: 'Arsenal',
    matchDate: '2026-12-31',
    homeFormation: '4-3-3',
    awayFormation: '4-2-3-1',
    homeCoach: 'Álvaro Arbeloa',
    awayCoach: 'Mikel Arteta',
    homeStarters: W18_FUL_STARTERS,
    awayStarters: W18_ARS_STARTERS,
    injuries: W18_FUL_ARS_INJURIES,
    suspended: [],
    referee: 'Craig Pawson',
    weather: '6°C Clear, 16 km/h',
    weekTag: 'w18',
    timestampIso,
  });
}

// 2. Everton vs Manchester City (Wed, Dec 30 · 02:15 BST)
const W18_EVE_MCI_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w18_eve_norgaard', playerName: 'Christian Nørgaard', team: 'Everton', status: 'Injured', impactNote: 'Achilles tendon' },
  { id: 'abs_w18_mci_kovacic', playerName: 'Mateo Kovačić', team: 'Manchester City', status: 'Injured', impactNote: 'Muscle' },
];

const W18_EVE_MCI_SUSPENDED: SuspendedPlayerEntry[] = [
  { id: 'susp_w18_eve_grealish', team: 'Everton', playerName: 'Jack Grealish', reason: "Club's decision" },
];

// Everton (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_EVE_STARTERS = [
  'Jordan Pickford',
  'Vitalii Mykolenko',
  'Jarrad Branthwaite',
  'James Tarkowski',
  'Merlin Röhl',
  'James Garner',
  'Hayden Hackney',
  'Tyrique George',
  'Kiernan Dewsbury-Hall',
  'Tyler Dibling',
  'Thierno Barry',
];

// Manchester City (4-3-3): GK, LB, LCB, RCB, RB, LCM, CDM, RCM, LW, ST, RW
const W18_MCI_STARTERS = [
  'Gerónimo Rulli',
  'Joško Gvardiol',
  'Marc Guéhi',
  'Rúben Dias',
  'Abdukodir Khusanov',
  'Elliot Anderson',
  'Enzo Fernández',
  'Ayyoub Bouaddi',
  'Jérémy Doku',
  'Erling Haaland',
  'Antoine Semenyo',
];

export function buildW18EveMciFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w18_eve_mci_20261230',
    homeTeam: 'Everton',
    awayTeam: 'Manchester City',
    matchDate: '2026-12-30',
    homeFormation: '4-2-3-1',
    awayFormation: '4-3-3',
    homeCoach: 'David Moyes',
    awayCoach: 'Enzo Maresca',
    homeStarters: W18_EVE_STARTERS,
    awayStarters: W18_MCI_STARTERS,
    injuries: W18_EVE_MCI_INJURIES,
    suspended: W18_EVE_MCI_SUSPENDED,
    referee: 'Chris Kavanagh',
    weather: '10°C Light rain, 37 km/h',
    weekTag: 'w18',
    timestampIso,
  });
}

// 3. Tottenham Hotspur vs Brighton (Wed, Dec 30 · 01:30 BST)
const W18_TOT_BHA_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w18_tot_mudryk', playerName: 'Mykhailo Mudryk', team: 'Tottenham Hotspur', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w18_tot_savio', playerName: 'Sávio', team: 'Tottenham Hotspur', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w18_tot_adarabioyo', playerName: 'Tosin Adarabioyo', team: 'Tottenham Hotspur', status: 'Injured', impactNote: 'Unknown' },
  { id: 'abs_w18_tot_odobert', playerName: 'Wilson Odobert', team: 'Tottenham Hotspur', status: 'Injured', impactNote: 'Cruciate ligament' },
  { id: 'abs_w18_tot_simons', playerName: 'Xavi Simons', team: 'Tottenham Hotspur', status: 'Injured', impactNote: 'Cruciate ligament' },
  { id: 'abs_w18_tot_marmoush', playerName: 'Omar Marmoush', team: 'Tottenham Hotspur', status: 'Doubtful', impactNote: 'Match fitness' },
  { id: 'abs_w18_bha_dunk', playerName: 'Lewis Dunk', team: 'Brighton', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w18_bha_yalcouye', playerName: 'Malick Yalcouyé', team: 'Brighton', status: 'Injured', impactNote: 'Appendicitis' },
];

const W18_TOT_BHA_SUSPENDED: SuspendedPlayerEntry[] = [
  { id: 'susp_w18_tot_richarlison', team: 'Tottenham Hotspur', playerName: 'Richarlison', reason: "Coach's decision" },
];

// Tottenham Hotspur (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_TOT_STARTERS = [
  'Antonín Kinsky',
  'Andy Robertson',
  'Micky van de Ven',
  'Jan Paul van Hecke',
  'Pedro Porro',
  'Mateus Fernandes',
  'Sandro Tonali',
  'L. Williams-Barnett',
  'James Maddison',
  'Mohammed Kudus',
  'Dominic Solanke',
];

// Brighton (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_BHA_STARTERS = [
  'Bart Verbruggen',
  'Olivier Boscagli',
  'Pascal Struijk',
  'Luka Vušković',
  'Ferdi Kadıoğlu',
  'Chema Andrés',
  'Pascal Groß',
  'Maxim De Cuyper',
  'Jack Hinshelwood',
  'Diego Gómez',
  'Charalampos Kostoulas',
];

export function buildW18TotBhaFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w18_tot_bha_20261230',
    homeTeam: 'Tottenham Hotspur',
    awayTeam: 'Brighton',
    matchDate: '2026-12-30',
    homeFormation: '4-2-3-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Roberto De Zerbi',
    awayCoach: 'Fabian Hürzeler',
    homeStarters: W18_TOT_STARTERS,
    awayStarters: W18_BHA_STARTERS,
    injuries: W18_TOT_BHA_INJURIES,
    suspended: W18_TOT_BHA_SUSPENDED,
    referee: 'Jarred Gillett',
    weather: '9°C Cloudy, 20 km/h',
    weekTag: 'w18',
    timestampIso,
  });
}

// 4. Ipswich Town vs Chelsea (Thu, Dec 31 · 02:15 BST)
const W18_IPS_CHE_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w18_ips_furlong', playerName: 'Darnell Furlong', team: 'Ipswich Town', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w18_ips_emersonn', playerName: 'Emersonn Correia da Silva', team: 'Ipswich Town', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w18_ips_palacios', playerName: 'Exequiel Palacios', team: 'Ipswich Town', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w18_che_anselmino', playerName: 'Aaron Anselmino', team: 'Chelsea', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w18_che_emegha', playerName: 'Emanuel Emegha', team: 'Chelsea', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w18_che_hato', playerName: 'Jorrel Hato', team: 'Chelsea', status: 'Injured', impactNote: 'Back' },
  { id: 'abs_w18_che_joao_pedro', playerName: 'João Pedro', team: 'Chelsea', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w18_che_james', playerName: 'Reece James', team: 'Chelsea', status: 'Injured', impactNote: 'Knee' },
];

// Ipswich Town (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_IPS_STARTERS = [
  'Christian Walton',
  'Leif Davis',
  "Dara O'Shea",
  'Issa Diop',
  'Abdoul Ouattara',
  'Saša Lukić',
  'Azor Matusiwa',
  'Jack Clarke',
  'Florentino Luís',
  'Abdul Fatawu Issahaku',
  'Zian Flemming',
];

// Chelsea (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_CHE_STARTERS = [
  'Emiliano Martínez',
  'Pep Chavarría',
  'Levi Colwill',
  'Josh Acheampong',
  'Malo Gusto',
  'Moisés Caicedo',
  'Jordan Henderson',
  'Pedro Neto',
  'Morgan Rogers',
  'Cole Palmer',
  'Danny Welbeck',
];

export function buildW18IpsCheFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w18_ips_che_20261231',
    homeTeam: 'Ipswich Town',
    awayTeam: 'Chelsea',
    matchDate: '2026-12-31',
    homeFormation: '4-2-3-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Sone Aluko',
    awayCoach: 'Xabi Alonso',
    homeStarters: W18_IPS_STARTERS,
    awayStarters: W18_CHE_STARTERS,
    injuries: W18_IPS_CHE_INJURIES,
    suspended: [],
    referee: 'Darren England',
    weather: '5°C Clear, 21 km/h',
    weekTag: 'w18',
    timestampIso,
  });
}

// 5. Coventry City vs Brentford (Thu, Dec 31 · 01:30 BST)
const W18_COV_BRE_INJURIES: PlayerAbsence[] = [
  { id: 'abs_w18_cov_wright', playerName: 'Haji Wright', team: 'Coventry City', status: 'Injured', impactNote: 'Muscle' },
  { id: 'abs_w18_cov_eccles', playerName: 'Josh Eccles', team: 'Coventry City', status: 'Injured', impactNote: 'Knock' },
  { id: 'abs_w18_cov_awoniyi', playerName: 'Taiwo Awoniyi', team: 'Coventry City', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w18_cov_rudoni', playerName: 'Jack Rudoni', team: 'Coventry City', status: 'Doubtful', impactNote: 'Shoulder' },
  { id: 'abs_w18_bre_hickey', playerName: 'Aaron Hickey', team: 'Brentford', status: 'Injured', impactNote: 'Hamstring' },
  { id: 'abs_w18_bre_wilson', playerName: 'Callum Wilson', team: 'Brentford', status: 'Injured', impactNote: 'Foot' },
  { id: 'abs_w18_bre_schuster', playerName: 'Jannik Schuster', team: 'Brentford', status: 'Injured', impactNote: 'Ankle' },
  { id: 'abs_w18_bre_collins', playerName: 'Nathan Collins', team: 'Brentford', status: 'Injured', impactNote: 'Knee' },
  { id: 'abs_w18_bre_henry', playerName: 'Rico Henry', team: 'Brentford', status: 'Injured', impactNote: 'Muscle' },
];

const W18_COV_BRE_SUSPENDED: SuspendedPlayerEntry[] = [
  { id: 'susp_w18_cov_yirenkyi', team: 'Coventry City', playerName: 'Caleb Yirenkyi', reason: 'Acc. yellow cards' },
];

// Coventry City (3-4-2-1): GK, LCB, CB, RCB, LM, LCM, RCM, RM, LAM, RAM, ST
const W18_COV_STARTERS = [
  'Carl Rushworth',
  'Ethan Pinnock',
  'Bobby Thomas',
  'Aurèle Amenda',
  'Stephen Mfuni',
  'Gustavo Hamer',
  'Victor Torp',
  'Milan van Ewijk',
  'Tatsuhiro Sakamoto',
  'Yann Gboho',
  'Brandon Thomas-Asante',
];

// Brentford (4-2-3-1): GK, LB, LCB, RCB, RB, LDM, RDM, LAM, CAM, RAM, ST
const W18_BRE_STARTERS = [
  'Caoimhín Kelleher',
  'Keane Lewis-Potter',
  'Kristoffer Ajer',
  'Sepp van den Berg',
  'Michael Kayode',
  'Vitaly Janelt',
  'Mamadou Sangaré',
  'Jaidon Anthony',
  'Mikkel Damsgaard',
  'Dango Ouattara',
  'Igor Thiago',
];

export function buildW18CovBreFormationRecord(timestampIso: string): MatchRecord {
  return buildFormationSeedRecord({
    id: 'formation_w18_cov_bre_20261231',
    homeTeam: 'Coventry City',
    awayTeam: 'Brentford',
    matchDate: '2026-12-31',
    homeFormation: '3-4-2-1',
    awayFormation: '4-2-3-1',
    homeCoach: 'Frank Lampard',
    awayCoach: 'Keith Andrews',
    homeStarters: W18_COV_STARTERS,
    awayStarters: W18_BRE_STARTERS,
    injuries: W18_COV_BRE_INJURIES,
    suspended: W18_COV_BRE_SUSPENDED,
    referee: 'Josh Smith',
    weather: '4°C Partly cloudy, 19 km/h',
    weekTag: 'w18',
    timestampIso,
  });
}

export const W18_FORMATION_BUILDERS_BATCH1: Array<(timestampIso: string) => MatchRecord> = [
  buildW18FulArsFormationRecord,
  buildW18EveMciFormationRecord,
  buildW18TotBhaFormationRecord,
  buildW18IpsCheFormationRecord,
  buildW18CovBreFormationRecord,
];
