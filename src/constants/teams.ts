export const EPL_TEAMS = [
  'Arsenal',
  'Brighton',
  'Manchester City',
  'Liverpool',
  'Bournemouth',
  'Brentford',
  'Leeds United',
  'Chelsea',
  'Everton',
  'Tottenham Hotspur',
  'Hull City',
  'Aston Villa',
  'Newcastle United',
  'Coventry City',
  'Fulham',
  'Ipswich Town',
  'Nottingham Forest',
  'Sunderland',
  'Manchester United',
  'Crystal Palace',
] as const;

export type EplTeam = (typeof EPL_TEAMS)[number];

export const EPL_TEAM_CODES: Record<EplTeam, string> = {
  Arsenal: 'ARS',
  Brighton: 'BHA',
  'Manchester City': 'MCI',
  Liverpool: 'LIV',
  Bournemouth: 'BOU',
  Brentford: 'BRE',
  'Leeds United': 'LEE',
  Chelsea: 'CHE',
  Everton: 'EVE',
  'Tottenham Hotspur': 'TOT',
  'Hull City': 'HUL',
  'Aston Villa': 'AVL',
  'Newcastle United': 'NEW',
  'Coventry City': 'COV',
  Fulham: 'FUL',
  'Ipswich Town': 'IPS',
  'Nottingham Forest': 'NFO',
  Sunderland: 'SUN',
  'Manchester United': 'MUN',
  'Crystal Palace': 'CRY',
};

export const SEASONS = ['2026–2027'] as const;

export const FORMATIONS = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '4-1-2-1-2',
  '4-1-4-1',
  '4-3-2-1',
  '4-3-1-2',
  '4-2-2-2',
  '4-5-1',
  '4-2-4',
  '3-4-3',
  '3-4-2-1',
  '3-4-1-2',
  '3-5-2',
  '3-5-1-1',
  '3-3-3-1',
  '3-1-4-2',
  '5-3-2',
  '5-4-1',
  '5-2-3',
  '5-2-2-1',
  '5-2-1-2',
] as const;

export type TacticalPosGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface FormationSlot {
  slotIndex: number;
  roleLabel: string;
  preferredPos: TacticalPosGroup;
}

export interface FormationLine {
  lineTitle: string;
  slots: FormationSlot[];
}

function getLineRoleLabels(count: number, kind: 'DEF' | 'DM' | 'MID' | 'AM' | 'FWD'): string[] {
  if (kind === 'DEF') {
    if (count === 3) return ['LCB', 'CB', 'RCB'];
    if (count === 4) return ['LB', 'LCB', 'RCB', 'RB'];
    if (count === 5) return ['LWB', 'LCB', 'CB', 'RCB', 'RWB'];
    return Array.from({ length: count }, (_, i) => `DEF ${i + 1}`);
  }
  if (kind === 'DM') {
    if (count === 1) return ['CDM'];
    if (count === 2) return ['LDM', 'RDM'];
    if (count === 3) return ['LCM', 'CDM', 'RCM'];
    return Array.from({ length: count }, (_, i) => `DM ${i + 1}`);
  }
  if (kind === 'AM') {
    if (count === 1) return ['CAM'];
    if (count === 2) return ['LAM', 'RAM'];
    if (count === 3) return ['LAM', 'CAM', 'RAM'];
    if (count === 4) return ['LM', 'LAM', 'RAM', 'RM'];
    return Array.from({ length: count }, (_, i) => `AM ${i + 1}`);
  }
  if (kind === 'MID') {
    if (count === 1) return ['CM'];
    if (count === 2) return ['LCM', 'RCM'];
    if (count === 3) return ['LCM', 'CM', 'RCM'];
    if (count === 4) return ['LM', 'LCM', 'RCM', 'RM'];
    if (count === 5) return ['LM', 'LCM', 'CM', 'RCM', 'RM'];
    return Array.from({ length: count }, (_, i) => `MID ${i + 1}`);
  }
  if (count === 1) return ['ST'];
  if (count === 2) return ['LST', 'RST'];
  if (count === 3) return ['LW', 'ST', 'RW'];
  if (count === 4) return ['LW', 'LST', 'RST', 'RW'];
  return Array.from({ length: count }, (_, i) => `FWD ${i + 1}`);
}

export function getFormationLines(formation: string): FormationLine[] {
  const cleaned = formation.trim();
  const parts = cleaned
    .split('-')
    .map((p) => parseInt(p.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n > 0);

  const totalOutfield = parts.reduce((acc, n) => acc + n, 0);

  if (!cleaned || parts.length < 2 || totalOutfield !== 10) {
    return [
      {
        lineTitle: 'Goalkeeper (1)',
        slots: [{ slotIndex: 0, roleLabel: 'GK', preferredPos: 'GK' }],
      },
      {
        lineTitle: 'Outfield Players (Select Formation to Split Lines)',
        slots: Array.from({ length: 10 }, (_, idx) => {
          const slotIndex = idx + 1;
          return {
            slotIndex,
            roleLabel: `Player ${slotIndex + 1}`,
            preferredPos: slotIndex <= 4 ? 'DEF' : slotIndex <= 8 ? 'MID' : 'FWD',
          };
        }),
      },
    ];
  }

  const lines: FormationLine[] = [
    {
      lineTitle: 'Goalkeeper (1)',
      slots: [{ slotIndex: 0, roleLabel: 'GK', preferredPos: 'GK' }],
    },
  ];

  let cursor = 1;
  const pushLine = (
    title: string,
    count: number,
    kind: 'DEF' | 'DM' | 'MID' | 'AM' | 'FWD',
    preferredPos: TacticalPosGroup
  ) => {
    const labels = getLineRoleLabels(count, kind);
    const slots: FormationSlot[] = labels.map((roleLabel) => ({
      slotIndex: cursor++,
      roleLabel,
      preferredPos,
    }));
    lines.push({ lineTitle: `${title} (${count})`, slots });
  };

  if (parts.length === 2) {
    pushLine('Defenders', parts[0], 'DEF', 'DEF');
    pushLine('Midfield / Attack', parts[1], 'MID', 'MID');
  } else if (parts.length === 3) {
    pushLine('Defenders', parts[0], 'DEF', 'DEF');
    pushLine('Midfielders', parts[1], 'MID', 'MID');
    pushLine('Forwards', parts[2], 'FWD', 'FWD');
  } else if (parts.length === 4) {
    pushLine('Defenders', parts[0], 'DEF', 'DEF');
    pushLine(parts[1] <= 2 ? 'Defensive Mid' : 'Midfielders', parts[1], parts[1] <= 2 ? 'DM' : 'MID', 'MID');
    pushLine('Attacking Mid', parts[2], 'AM', 'MID');
    pushLine('Forwards', parts[3], 'FWD', 'FWD');
  } else {
    pushLine('Defenders', parts[0], 'DEF', 'DEF');
    pushLine('Defensive Mid', parts[1], 'DM', 'MID');
    for (let i = 2; i < parts.length - 2; i++) {
      pushLine('Central Mid', parts[i], 'MID', 'MID');
    }
    pushLine('Attacking Mid', parts[parts.length - 2], 'AM', 'MID');
    pushLine('Forwards', parts[parts.length - 1], 'FWD', 'FWD');
  }

  return lines;
}

export const MATCH_RESULTS = ['Upcoming', 'Win', 'Draw', 'Loss'] as const;
export const HOME_AWAY_OPTIONS = ['Home', 'Away'] as const;
export const OPPONENT_STRENGTH_OPTIONS = ['Weak', 'Average', 'Strong'] as const;
export const MOTIVATION_OPTIONS = ['High', 'Medium', 'Low'] as const;
export const ABSENCE_STATUS_OPTIONS = ['Injured', 'Suspended', 'Doubtful', 'Returning'] as const;
export const H2H_RESULTS = ['Home Win', 'Draw', 'Away Win'] as const;
