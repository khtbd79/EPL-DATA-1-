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
      'Data Entry-এর Essential Betting Sheet-এ শুধু নীল বর্ডারের ঘরগুলো (xG, xGA, NP-xG, xGOT, xPTS, BCC, BCM, PSxG-GA, PPDA, SP, Rest) বসিয়ে Save Sheet চাপুন। xGD নিজে থেকেই ক্যালকুলেট হবে।',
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

const FREE_DATA_SITES: DataSourceSite[] = [
  {
    name: 'FBref — Premier League',
    url: 'https://fbref.com/en/comps/9/Premier-League-Stats',
    tag: 'xG / GK / PPDA',
    metrics: 'xG, xGA, NP-xG, xGOT, PSxG-GA (Goalkeeper), Set-Piece Goals (SP)',
    note: 'Squad Shooting, Advanced Goalkeeping ও Miscellaneous টেবিলে সব পাওয়া যায়।',
  },
  {
    name: 'Understat — EPL',
    url: 'https://understat.com/league/EPL',
    tag: 'xPTS / PPDA / xG',
    metrics: 'xG, xGA, NP-xG, xPTS, PPDA',
    note: 'টিম টেবিল থেকেই প্রতি ম্যাচ বা সিজনের গড় xPTS ও PPDA সহজে নেওয়া যায়।',
  },
  {
    name: 'Sofascore — Premier League',
    url: 'https://www.sofascore.com/tournament/football/england/premier-league/17',
    tag: 'BCC / BCM / Lineup',
    metrics: 'Big Chances Created (BCC), Big Chances Missed (BCM), Confirmed Starting XI, Formation',
    note: 'টিম পেজের Season Stats-এ BCC/BCM এবং ম্যাচের আগে লাইনআপ পাবেন।',
  },
  {
    name: 'FootyStats — EPL',
    url: 'https://footystats.org/england/premier-league',
    tag: 'xPTS / O2.5% / BTTS% / CS',
    metrics: 'Expected Points (xPTS), Over 2.5%, BTTS%, Clean Sheets (CS), Failed to Score (FTS)',
    note: 'footystats.org/england/premier-league/xpts পেজ থেকে সরাসরি Overall xPTS টেবিলও পাবেন।',
  },
  {
    name: 'Premier Injuries',
    url: 'https://www.premierinjuries.com/injury-table.php',
    tag: 'Injuries & Bans',
    metrics: 'Injured, Suspended, Doubtful ও সম্ভাব্য ফেরার তারিখ',
    note: 'শুধু প্রিমিয়ার লিগের সব ২০ দলের ইনজুরি ও সাসপেনশন আপডেট।',
  },
  {
    name: 'DataGaffer Indexes — EPL',
    url: 'https://datagaffer.com/football_indexes',
    tag: 'PPDA Index (0–100)',
    metrics: 'PPDA (Pressing Intensity Index), Pace, AGIX, TCIX',
    note: 'সব ২০ দলের 0–100 স্কেলের PPDA ইনডেক্স একসাথে টেবিল আকারে ফ্রিতে পাবেন (মান যত বেশি, প্রেসিং তত বেশি)।',
  },
  {
    name: 'StatsNext — EPL Advanced',
    url: 'https://statsnext.com/premier-league/advanced',
    tag: 'xG / xGA / NP-xG / xGOT / BCC',
    metrics: 'xG, xGA, xGD, NP-xG, xGOT, Big Chances Created (BCC), xGOTA, Possession',
    note: 'সবগুলোই প্রতি ম্যাচের গড় (per match) হিসেবে সাজানো থাকে—সরাসরি শিটে বসানো যায়।',
  },
  {
    name: 'WhoScored — EPL xG & Set-Piece',
    url: 'https://www.whoscored.com/regions/252/tournaments/2/seasons/11141/stages/25544/teamstatistics/england-premier-league-2026-2027',
    tag: 'xG / xGA / NP-xG / SP',
    metrics: 'xG (For), xGA (Against), NP-xG (Exclude Penalties), Set-Piece Goals (SP)',
    note: 'মোট xG-কে ম্যাচ সংখ্যা (যেমন ১১) দিয়ে ভাগ করে ম্যাচ-প্রতি মান বসান; Against ও Exclude Penalties ট্যাবও আছে।',
  },
  {
    name: 'FotMob — EPL Big Chances Missed',
    url: 'https://www.fotmob.com/en/leagues/47/stats/season/36781/teams/big_chance_missed_team/premier-league',
    tag: 'BCM (Missed Chances)',
    metrics: 'Big Chances Missed (BCM) — সব ২০ দলের তালিকা এক পেজে',
    note: 'মোট সংখ্যাকে ম্যাচ সংখ্যা (যেমন ১১) দিয়ে ভাগ করে ম্যাচ-প্রতি BCM বসান।',
  },
  {
    name: 'FotMob — EPL Fixtures (By Team)',
    url: 'https://www.fotmob.com/leagues/47/fixtures/premier-league?group=by-team',
    tag: 'Rest Days / Schedule',
    metrics: 'প্রতিটি দলের সব ম্যাচের তারিখ একসাথে (By team)',
    note: 'টিম সিলেক্ট করলেই আগের ও পরের ম্যাচের তারিখ দেখে সহজেই Rest Days হিসাব করা যায় (UCL/Cup থাকলে টিম প্রোফাইল দেখুন)।',
  },
  {
    name: 'SoccerSTATS — England Premier League',
    url: 'https://www.soccerstats.com/en-gb/leagues/england/premier-league/england',
    tag: 'Schedule / Form / Trends',
    metrics: 'প্রিমিয়ার লিগের ম্যাচ লিস্ট, রেজাল্ট, ফর্ম ও H2H',
    note: 'MATCHES ট্যাব বা Team ড্রপডাউন থেকে দলের আগের ও পরের ম্যাচের তারিখ দেখে Rest Days বের করতে পারবেন (আলাদা Rest কলাম নেই)।',
  },
  {
    name: 'Flashscore — EPL Fixtures',
    url: 'https://www.flashscore.com/football/england/premier-league/',
    tag: 'Rest Days / Scores',
    metrics: 'সাপ্তাহিক ম্যাচ স্কোর, শেষ ম্যাচের তারিখ (Rest Days), H2H',
    note: 'ম্যাচগুলোর মাঝে কত দিন বিরতি (Rest) আছে তা দেখে নেওয়ার জন্য সহজ।',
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
                অ্যানালাইসিসের জন্য প্রতি সপ্তাহে সংক্ষেপে যে ৫টি কাজ করবেন এবং যেসব ফ্রি সাইট থেকে ডাটা আনবেন।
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
            ফ্রি ডাটা ওয়েবসাইট ও সরাসরি লিংক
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
