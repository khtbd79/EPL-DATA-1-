import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Globe,
} from 'lucide-react';
import type { NavSection } from '../types/epl';

interface InstructionsViewProps {
  onNavigate: (section: NavSection) => void;
}

interface StepItem {
  step: string;
  title: string;
  summary: string;
  target: NavSection;
  buttonLabel: string;
}

interface DataSourceSite {
  name: string;
  url: string;
  tag: string;
  metrics: string;
  note: string;
}

const WORKFLOW_STEPS: StepItem[] = [
  {
    step: '১',
    title: 'ম্যাচ স্কোর ও স্ট্যান্ডিং আপডেট (Standing)',
    summary:
      'প্রতি সপ্তাহের খেলা শেষে Standing → Enter Scores থেকে ম্যাচের স্কোর সেভ করুন। এতে Points, Goals, Form, O2.5%, BTTS%, CS এবং FTS স্বয়ংক্রিয়ভাবে হিসাব হয়ে যাবে।',
    target: 'standing',
    buttonLabel: 'Standing',
  },
  {
    step: '২',
    title: 'শিটের নীল ঘরগুলো পূরণ (Data Entry)',
    summary:
      'Data Entry-এর Data Entry Sheet-এ শুধু নীল বর্ডারের ঘরগুলো (xG, xGA, NP-xG, xPTS, Shots, SOT, SOTA, BCC, BCM, Save%, PPDA, Poss%, SP, Cor, CorA, Rest) বসিয়ে Save Sheet চাপুন। xGD নিজে থেকেই ক্যালকুলেট হবে।',
    target: 'data-entry',
    buttonLabel: 'Data Entry',
  },
  {
    step: '৩',
    title: 'ইনজুরি ও লাইনআপ (Formation)',
    summary:
      'যে ম্যাচে বিট করবেন সেই দুই দলের ফর্মেশন, ইনজুরি/সাসপেনশন এবং ম্যাচ শুরুর আগে Confirmed Starting XI এন্ট্রি করুন।',
    target: 'formation',
    buttonLabel: 'Formation',
  },
  {
    step: '৪',
    title: 'অ্যানালাইসিস ও বেস্ট মার্কেট দেখা (Analysis & Market)',
    summary:
      'Match Analysis বা Market ট্যাবে হোম ও অ্যাওয়ে দল সিলেক্ট করলেই Win%, Over/Under 2.5, BTTS, সম্ভাব্য স্কোরলাইন এবং ঝুঁকি/অসংগতি দেখতে পাবেন।',
    target: 'match-analysis',
    buttonLabel: 'Match Analysis',
  },
  {
    step: '৫',
    title: 'ব্যাকআপ ও অফলাইন ব্যবহার (Settings)',
    summary:
      'কাজ শেষে মাঝে মাঝে Export JSON দিয়ে ব্যাকআপ রাখুন। ইন্টারনেট ছাড়া দ্রুত খুলতে Settings থেকে Download .bat Launcher ফাইলটি ব্যবহার করুন।',
    target: 'settings',
    buttonLabel: 'Settings',
  },
];

interface ColumnLink {
  label: string;
  url: string;
  primary?: boolean;
}

interface ColumnGuideRow {
  col: string;
  bnName: string;
  unitHint: string;
  howToFind: string;
  links: ColumnLink[];
}

const COLUMN_GUIDE_ROWS: ColumnGuideRow[] = [
  {
    col: 'XG',
    bnName: 'প্রত্যাশিত গোল',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 1.67)',
    howToFind: 'FotMob xG টেবিল বা Understat-এ মোট xG পেলে ম্যাচ সংখ্যা দিয়ে ভাগ করুন; WhoScored / Opta-তে প্রতি ম্যাচ গড়ও দেখা যায়।',
    links: [
      { label: 'FotMob xG Table', url: 'https://www.fotmob.com/en/leagues/47/table/premier-league?filter=xg', primary: true },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027' },
      { label: 'FBref', url: 'https://fbref.com/en/comps/9/Premier-League-Stats' },
    ],
  },
  {
    col: 'XGA',
    bnName: 'প্রত্যাশিত গোল বিপক্ষে',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 0.95)',
    howToFind: 'FotMob xG টেবিলের "xGA" কলাম (মোট ÷ ম্যাচ), Understat বা WhoScored Defensive ট্যাবে পাবেন।',
    links: [
      { label: 'FotMob xG Table', url: 'https://www.fotmob.com/en/leagues/47/table/premier-league?filter=xg', primary: true },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027' },
    ],
  },
  {
    col: 'NP-XG',
    bnName: 'পেনাল্টি ছাড়া xG',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 1.57)',
    howToFind: 'Opta Analyst (The Analyst)-এ Non-Penalty xG টেবিল, Understat-এ "NPxG", বা WhoScored-এ "Exclude Penalties" চালু করে পাবেন।',
    links: [
      { label: 'Opta Analyst', url: 'https://theanalyst.com/competition/premier-league/stats', primary: true },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
      { label: 'FBref Shooting', url: 'https://fbref.com/en/comps/9/Premier-League-Stats' },
    ],
  },
  {
    col: 'XGD',
    bnName: 'xG ব্যবধান',
    unitHint: 'অটো হিসাব (xG − xGA)',
    howToFind: 'হাত দিয়ে বসানোর দরকার নেই — xG এবং xGA বসালেই শিট নিজে থেকে হিসাব করে নেবে।',
    links: [],
  },
  {
    col: 'XPTS',
    bnName: 'প্রত্যাশিত পয়েন্ট',
    unitHint: 'মোট xPTS (যেমন 27)',
    howToFind: 'FotMob xG টেবিলের ডানদিকের "xPTS" কলাম, Understat লিগ টেবিল বা FootyStats xPTS পেজে সব ২০ দলের মান পাবেন।',
    links: [
      { label: 'FotMob xG Table', url: 'https://www.fotmob.com/en/leagues/47/table/premier-league?filter=xg', primary: true },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
      { label: 'FootyStats xPTS', url: 'https://footystats.org/england/premier-league/xpts' },
    ],
  },
  {
    col: 'SHOTS',
    bnName: 'মোট শট / ম্যাচ',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 13.7)',
    howToFind: 'WhoScored (Summary → Shots pg), FBref (Squad Shooting → Sh/90) বা Sofascore টিম Season Stats থেকে সরাসরি ম্যাচ প্রতি গড় নিন।',
    links: [
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027', primary: true },
      { label: 'FBref Shooting', url: 'https://fbref.com/en/comps/9/Premier-League-Stats' },
      { label: 'FotMob Stats', url: 'https://www.fotmob.com/leagues/47/stats/premier-league' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'SOT',
    bnName: 'লক্ষ্যে শট / ম্যাচ',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 4.7)',
    howToFind: 'FotMob Team Stats ("Shots on target per match"), FBref (Squad Shooting → SoT/90) অথবা Sofascore থেকে পাবেন।',
    links: [
      { label: 'FotMob SOT', url: 'https://www.fotmob.com/leagues/47/stats/premier-league', primary: true },
      { label: 'FBref Shooting', url: 'https://fbref.com/en/comps/9/Premier-League-Stats' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'SOTA',
    bnName: 'বিপক্ষে লক্ষ্যে শট',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 2.6)',
    howToFind: 'FBref-এ "Squad Goalkeeping" টেবিলের "SoTA" সংখ্যাকে ম্যাচ দিয়ে ভাগ করুন অথবা WhoScored Defensive ট্যাবে Against Shots OT দেখুন।',
    links: [
      { label: 'FBref Goalkeeping', url: 'https://fbref.com/en/comps/9/Premier-League-Stats', primary: true },
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'BCC',
    bnName: 'বড় সুযোগ তৈরি',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 2.83)',
    howToFind: 'FotMob-এ "Big chances" বা Sofascore টিম পেজের Season Stats → Attacking-এ Big chances পাবেন (মোট হলে ম্যাচ দিয়ে ভাগ করুন)।',
    links: [
      { label: 'FotMob BCC', url: 'https://www.fotmob.com/leagues/47/stats/premier-league', primary: true },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'BCM',
    bnName: 'বড় সুযোগ নষ্ট',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 2.00)',
    howToFind: 'Statz.ai বা FotMob-এর Big Chances Missed পেজ থেকে ২০ দলের মোট সংখ্যা নিয়ে ম্যাচ সংখ্যা দিয়ে ভাগ করুন।',
    links: [
      { label: 'Statz.ai BCM', url: 'https://statz.ai/competitions/premier-league/stats/teams/big-chances-missed', primary: true },
      { label: 'FotMob BCM', url: 'https://www.fotmob.com/en/leagues/47/stats/season/36781/teams/big_chance_missed_team/premier-league' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'SAVE%',
    bnName: 'গোলকিপার সেভ %',
    unitHint: 'শতাংশ (যেমন 75.9)',
    howToFind: 'FBref-এ "Squad Goalkeeping" টেবিলের "Save%" কলামে সব ২০ দলের সেভ % একসাথে পাবেন; Sofascore ও FotMob-এও থাকে।',
    links: [
      { label: 'FBref Goalkeeping', url: 'https://fbref.com/en/comps/9/Premier-League-Stats', primary: true },
      { label: 'FotMob Stats', url: 'https://www.fotmob.com/leagues/47/stats/premier-league' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'PPDA',
    bnName: 'প্রেসিং তীব্রতা',
    unitHint: 'Index (0–100) বা PPDA',
    howToFind: 'DataGaffer Indexes-এ ০–১০০ স্কেলের PPDA ইনডেক্স সব দলের একসাথে পাবেন; অথবা Understat থেকে সরাসরি PPDA নিতে পারেন।',
    links: [
      { label: 'DataGaffer Index', url: 'https://datagaffer.com/football_indexes', primary: true },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
    ],
  },
  {
    col: 'POSS%',
    bnName: 'বল দখল %',
    unitHint: 'শতাংশ (যেমন 60.4)',
    howToFind: 'FotMob "Average possession", WhoScored Summary ("Possession%") অথবা FBref Squad Possession ("Poss") থেকে নিন।',
    links: [
      { label: 'FotMob Possession', url: 'https://www.fotmob.com/leagues/47/stats/premier-league', primary: true },
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027' },
      { label: 'FBref Possession', url: 'https://fbref.com/en/comps/9/Premier-League-Stats' },
    ],
  },
  {
    col: 'SP',
    bnName: 'সেট-পিস গোল',
    unitHint: 'মোট গোল সংখ্যা (পূর্ণসংখ্যা)',
    howToFind: 'WhoScored-এ "Goal Types / Set Piece" অথবা Opta Analyst ও Understat (Corners + Free kicks)-এ সেট-পিস গোল পাবেন।',
    links: [
      { label: 'WhoScored', url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027', primary: true },
      { label: 'Opta Analyst', url: 'https://theanalyst.com/competition/premier-league/stats' },
      { label: 'Understat', url: 'https://understat.com/league/EPL' },
    ],
  },
  {
    col: 'COR',
    bnName: 'কর্নার পক্ষে / ম্যাচ',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 5.1)',
    howToFind: 'Statz.ai Corners পেজে "For" ট্যাবের AVG কলাম, অথবা FotMob "Corners Taken" (মোট ÷ ম্যাচ) নিন।',
    links: [
      { label: 'Statz.ai Corners (For)', url: 'https://statz.ai/competitions/premier-league/corners', primary: true },
      { label: 'FotMob Corners', url: 'https://www.fotmob.com/leagues/47/stats/season/36781/teams/corner_taken_team' },
      { label: 'FootyStats Corners', url: 'https://footystats.org/england/premier-league/corners' },
    ],
  },
  {
    col: 'CORA',
    bnName: 'কর্নার বিপক্ষে / ম্যাচ',
    unitHint: 'ম্যাচ প্রতি গড় (যেমন 4.1)',
    howToFind: 'Statz.ai Corners পেজের ওপরে "Against" বাটনে ক্লিক করে AVG কলাম নিন (কোনো দল প্রতিপক্ষকে গড়ে কয়টি কর্নার দিচ্ছে)।',
    links: [
      { label: 'Statz.ai Corners (Against)', url: 'https://statz.ai/competitions/premier-league/corners?metric=against', primary: true },
      { label: 'FootyStats Corners', url: 'https://footystats.org/england/premier-league/corners' },
      { label: 'Sofascore', url: 'https://www.sofascore.com/tournament/football/england/premier-league/17' },
    ],
  },
  {
    col: 'REST',
    bnName: 'বিশ্রামের দিন',
    unitHint: 'শেষ ম্যাচ থেকে দিনের ব্যবধান',
    howToFind: 'FotMob Fixtures (By team) বা Flashscore-এ দলের আগের ও পরের ম্যাচের তারিখের পার্থক্য দেখুন (UCL/Cup ম্যাচও যোগ করবেন)।',
    links: [
      { label: 'FotMob Fixtures', url: 'https://www.fotmob.com/leagues/47/fixtures/premier-league?group=by-team', primary: true },
      { label: 'Flashscore', url: 'https://www.flashscore.com/football/england/premier-league/' },
      { label: 'SoccerSTATS', url: 'https://www.soccerstats.com/en-gb/leagues/england/premier-league/england' },
    ],
  },
  {
    col: 'O2.5% · BTTS% · CS · FTS',
    bnName: 'ম্যাচ ট্রেন্ডস ও ক্লিন শিট',
    unitHint: 'অটো হিসাব (Standing থেকে)',
    howToFind: 'Standing → Enter Scores-এ প্রতি সপ্তাহের ম্যাচ স্কোর সেভ করলেই এই ৪টি কলাম স্বয়ংক্রিয়ভাবে হিসাব হয়ে যাবে।',
    links: [],
  },
];

const FREE_DATA_SITES: DataSourceSite[] = [
  {
    name: 'FotMob — Premier League Stats',
    url: 'https://www.fotmob.com/leagues/47/stats/premier-league',
    tag: 'xG / xGA / SOT / BCC / Poss% / Cor',
    metrics: 'xG, xGA, Shots on Target (SOT), Possession%, Corners, Big Chances Created, Save%',
    note: 'টিম স্ট্যাটস ট্যাবে সব ২০ দলের তালিকা একসাথে পাবেন। মোট সংখ্যা দেওয়া থাকলে ম্যাচ সংখ্যা দিয়ে ভাগ করে বসান।',
  },
  {
    name: 'FotMob — Big Chances Missed (BCM)',
    url: 'https://www.fotmob.com/en/leagues/47/stats/season/36781/teams/big_chance_missed_team/premier-league',
    tag: 'BCM (Missed Chances)',
    metrics: 'Big Chances Missed (BCM) — সব ২০ দলের তালিকা এক পেজে',
    note: 'মোট নষ্ট হওয়া সুযোগকে ম্যাচ সংখ্যা দিয়ে ভাগ করে ম্যাচ-প্রতি BCM বসান।',
  },
  {
    name: 'FBref — Premier League Squad Stats',
    url: 'https://fbref.com/en/comps/9/Premier-League-Stats',
    tag: 'Shots / SOT / SOTA / Save% / Poss%',
    metrics: 'Shots/90, SOT/90, SOTA (Squad Goalkeeping), Save%, Possession%, xG, NP-xG',
    note: 'Squad Shooting (Shots, SOT), Squad Goalkeeping (SOTA, Save%) এবং Squad Possession টেবিলে সব পাওয়া যায়।',
  },
  {
    name: 'Understat — EPL',
    url: 'https://understat.com/league/EPL',
    tag: 'xG / xGA / NP-xG / xPTS / PPDA',
    metrics: 'xG, xGA, NP-xG, xPTS, PPDA, Set-Piece/Open-Play xG',
    note: 'মূল টেবিল থেকেই ২০ দলের xPTS, NP-xG ও PPDA একসাথে নিতে পারবেন।',
  },
  {
    name: 'WhoScored — EPL Team Stats',
    url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027',
    tag: 'Shots / xG / Poss% / SOTA / SP',
    metrics: 'Shots pg, Possession%, xG, xGA (Defensive), NP-xG (Exclude Penalties), Set-Piece Goals (SP)',
    note: 'Summary, Defensive ও Expected Goals ট্যাব পাল্টে সহজেই শট, পজেশন ও সেট-পিস গোল পাওয়া যায়।',
  },
  {
    name: 'FootyStats — EPL Corners',
    url: 'https://footystats.org/england/premier-league/corners',
    tag: 'Cor / CorA (Corners For & Against)',
    metrics: 'Corners For / match (Cor), Corners Against / match (CorA), Total Corners Over %',
    note: 'সব ২০ দলের কর্নার পক্ষে ও বিপক্ষে প্রতি ম্যাচ গড় সরাসরি এখানে পাবেন।',
  },
  {
    name: 'FootyStats — EPL xPTS & Trends',
    url: 'https://footystats.org/england/premier-league/xpts',
    tag: 'xPTS / O2.5% / BTTS% / CS',
    metrics: 'Expected Points (xPTS), Over 2.5%, BTTS%, Clean Sheets (CS), Failed to Score (FTS)',
    note: 'সরাসরি Overall xPTS ও গোল/BTTS ট্রেন্ড দেখার জন্য সেরা।',
  },
  {
    name: 'Opta Analyst — EPL Team Stats',
    url: 'https://theanalyst.com/competition/premier-league/stats',
    tag: 'NP-xG / xG / xGA / SP',
    metrics: 'Non-Penalty xG (NP-xG), xG, xGA, Shots, Set-Piece Stats',
    note: 'অপটার অফিসিয়াল Non-Penalty xG এবং ম্যাচ-প্রতি গড় দেখতে Stats → Teams ট্যাব দেখুন।',
  },
  {
    name: 'Sofascore — Premier League',
    url: 'https://www.sofascore.com/tournament/football/england/premier-league/17',
    tag: 'Shots / SOT / Save% / Cor / Lineup',
    metrics: 'Shots, SOT, SOTA, Save%, Poss%, Cor, BCC, BCM, Confirmed Starting XI, Formation',
    note: 'টিম পেজের Season Stats-এ সব কমন ডাটা এবং ম্যাচের আগে লাইনআপ পাবেন।',
  },
  {
    name: 'DataGaffer Indexes — EPL',
    url: 'https://datagaffer.com/football_indexes',
    tag: 'PPDA Index (0–100)',
    metrics: 'PPDA (Pressing Intensity Index), Pace, AGIX, TCIX',
    note: 'সব ২০ দলের 0–100 স্কেলের PPDA ইনডেক্স একসাথে টেবিল আকারে ফ্রিতে পাবেন (মান যত বেশি, প্রেসিং তত বেশি)।',
  },
  {
    name: 'Premier Injuries',
    url: 'https://www.premierinjuries.com/injury-table.php',
    tag: 'Injuries & Bans',
    metrics: 'Injured, Suspended, Doubtful ও সম্ভাব্য ফেরার তারিখ',
    note: 'শুধু প্রিমিয়ার লিগের সব ২০ দলের ইনজুরি ও সাসপেনশন আপডেট (Formation ট্যাবের জন্য)।',
  },
  {
    name: 'FotMob — EPL Fixtures (By Team)',
    url: 'https://www.fotmob.com/leagues/47/fixtures/premier-league?group=by-team',
    tag: 'Rest Days / Schedule',
    metrics: 'প্রতিটি দলের সব ম্যাচের তারিখ একসাথে (By team)',
    note: 'টিম সিলেক্ট করে আগের ও পরের ম্যাচের তারিখ থেকে Rest Days বের করা সবচেয়ে সহজ।',
  },
  {
    name: 'Flashscore — EPL Fixtures',
    url: 'https://www.flashscore.com/football/england/premier-league/',
    tag: 'Rest Days / Scores / H2H',
    metrics: 'সাপ্তাহিক ম্যাচ স্কোর, শেষ ম্যাচের তারিখ (Rest Days), H2H',
    note: 'ম্যাচগুলোর মাঝে কত দিন বিরতি (Rest) আছে তা দেখে নেওয়ার জন্য।',
  },
  {
    name: 'SoccerSTATS — England Premier League',
    url: 'https://www.soccerstats.com/en-gb/leagues/england/premier-league/england',
    tag: 'Schedule / Form / Trends',
    metrics: 'প্রিমিয়ার লিগের ম্যাচ লিস্ট, রেজাল্ট, ফর্ম ও H2H',
    note: 'MATCHES ট্যাব বা Team ড্রপডাউন থেকে দলের ম্যাচের তারিখ ও ফর্ম দেখতে পারবেন।',
  },
  {
    name: 'StatsNext — EPL Advanced (Optional)',
    url: 'https://statsnext.com/premier-league/advanced',
    tag: 'Optional (Slow Update)',
    metrics: 'Shots, SOT, SOTA, Save%, Poss%, xG, xGA, NP-xG, BCC',
    note: 'অপশনাল: এই সাইটে আপডেট দেরিতে আসে, তাই নিয়মিত ডাটার জন্য FotMob, FBref, Sofascore ও FootyStats ব্যবহার করুন।',
  },
];

export const InstructionsView: React.FC<InstructionsViewProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] px-5 py-4 text-[#181A1F] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCEAD7] border border-[#E2CBB2] text-[#B45309]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#EAB308]">
                দ্রুত ব্যবহার নির্দেশিকা ও ফ্রি ডাটা সোর্স
              </h1>
              <p className="mt-0.5 text-xs text-[#5E564D]">
                অ্যানালাইসিসের জন্য কোন কলামের ডাটা কোন ওয়েবসাইট থেকে নেবেন তার সম্পূর্ণ গাইড ও সরাসরি লিংক।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[#5E564D]">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DECBB5] bg-white px-2.5 py-1">
              <span className="h-3 w-3 rounded border-2 border-[#2563EB] bg-white" />
              নীল বর্ডার = ম্যানুয়াল ইনপুট
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DECBB5] bg-white px-2.5 py-1">
              <span className="h-3 w-3 rounded border border-[#DECBB5] bg-[#FDF9F3]" />
              সাধারণ বর্ডার = অটো ডাটা
            </span>
          </div>
        </div>
      </section>

      {/* Column-by-Column Quick Mapping */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#EAB308]">
              <Globe className="h-4 w-4 text-[#2563EB]" />
              কোন কলামের ডাটা কোন সাইটে পাবেন (সরাসরি লিংকসহ)
            </h2>
            <p className="mt-0.5 text-[11px] text-[#5E564D]">
              Data Entry Sheet-এর প্রতিটি কলাম অনুযায়ী সেরা ওয়েবসাইট — নীল বাটনে ক্লিক করলেই ওই পেজ খুলবে।
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('data-entry')}
            className="inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-full border border-[#DECBB5] bg-white px-3.5 text-xs font-bold text-[#181A1F] transition-colors hover:border-[#D9A418] hover:bg-[#FCEAD7]"
          >
            <span>Open Data Entry Sheet</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#B45309]" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2D0BA] bg-[#F6EBDC] text-[11px] font-bold text-[#4A433B]">
                <th className="px-4 py-2.5 sm:px-6">কলাম (Sheet)</th>
                <th className="px-4 py-2.5">কী বসাবেন</th>
                <th className="px-4 py-2.5">কোথায় ও কীভাবে পাবেন</th>
                <th className="px-4 py-2.5 sm:px-6">সরাসরি সাইট লিংক</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8D8C5]">
              {COLUMN_GUIDE_ROWS.map((row) => {
                const isAuto = row.links.length === 0;
                return (
                  <tr
                    key={row.col}
                    className="transition-colors hover:bg-[#F4E6D4]/45"
                  >
                    <td className="px-4 py-3 align-top sm:px-6">
                      <div className="inline-flex items-center rounded-md border border-[#E2CBB2] bg-white px-2 py-0.5 font-mono-num text-[11px] font-bold text-[#B45309]">
                        {row.col}
                      </div>
                      <div className="mt-1 text-[11px] font-semibold text-[#181A1F]">
                        {row.bnName}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-[11px] font-medium text-[#4A433B] whitespace-nowrap">
                      {isAuto ? (
                        <span className="inline-flex rounded bg-[#DCFCE7] px-2 py-0.5 font-semibold text-[#166534]">
                          {row.unitHint}
                        </span>
                      ) : (
                        row.unitHint
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-[11px] leading-relaxed text-[#4A433B]">
                      {row.howToFind}
                    </td>
                    <td className="px-4 py-3 align-top sm:px-6">
                      {isAuto ? (
                        <span className="text-[11px] font-medium text-[#15803D]">
                          স্বয়ংক্রিয়ভাবে হিসাব হয়
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {row.links.map((lnk) => (
                            <a
                              key={`${row.col}-${lnk.label}`}
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                lnk.primary
                                  ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                                  : 'border-[#DECBB5] bg-white text-[#4A433B] hover:border-[#D9A418] hover:text-[#181A1F]'
                              }`}
                            >
                              <span>{lnk.label}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step-by-Step Guide */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex items-center justify-between border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#EAB308]">
            <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
            ধাপে ধাপে কাজের নিয়ম (Step-by-Step)
          </h2>
          <span className="text-[11px] font-medium text-[#5E564D]">মাত্র ৫টি সহজ ধাপ</span>
        </div>

        <div className="divide-y divide-[#E8D8C5]">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-[#F4E6D4]/50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F6C945] text-xs font-bold text-[#181A1F]">
                  {item.step}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#181A1F]">{item.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#4A433B]">{item.summary}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(item.target)}
                className="inline-flex h-[32px] shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-[#DECBB5] bg-white px-3.5 text-xs font-bold text-[#181A1F] transition-colors hover:border-[#D9A418] hover:bg-[#FCEAD7] sm:self-center"
              >
                <span>{item.buttonLabel}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#B45309]" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Free Data Source Links */}
      <section className="rounded-2xl border border-[#E6D5C0] bg-[#FBF2E6] text-[#181A1F]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2D0BA] px-5 py-3.5 sm:px-6">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#EAB308]">
            <Globe className="h-4 w-4 text-[#2563EB]" />
            সব ফ্রি ডাটা ওয়েবসাইট ও সরাসরি লিংক
          </h2>
          <span className="text-[11px] font-medium text-[#5E564D]">
            লিংকে ক্লিক করলে নতুন ট্যাবে খুলবে
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
          {FREE_DATA_SITES.map((site) => (
            <a
              key={site.name}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-xl border border-[#DECBB5] bg-white p-4 transition-all hover:border-[#D9A418] hover:bg-[#FDF9F3]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#181A1F] group-hover:text-[#B45309]">
                    {site.name}
                  </h3>
                  <ExternalLink className="h-4 w-4 shrink-0 text-[#8A8075] group-hover:text-[#B45309]" />
                </div>

                <span className="mt-1.5 inline-block rounded border border-[#E2CBB2] bg-[#FCEAD7] px-2 py-0.5 text-[10px] font-bold text-[#9A3412]">
                  {site.tag}
                </span>

                <p className="mt-2.5 text-xs font-semibold text-[#15803D]">
                  পাওয়া যাবে: <span className="font-medium text-[#181A1F]">{site.metrics}</span>
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#5E564D]">{site.note}</p>
              </div>

              <div className="mt-3 truncate border-t border-[#EFE4D6] pt-2 text-[10px] font-medium text-[#2563EB] group-hover:underline">
                {site.url}
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
};
