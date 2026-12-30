import React from 'react';
import { BarChart3, CalendarDays, Database, LayoutDashboard, Settings, Shield, Sparkles, Trophy, Wallet } from 'lucide-react';
import type { NavSection } from '../types/epl';
import { FootballMark } from './FootballGraphic';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onNewAnalysis: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'standing', label: 'Standing', mobileLabel: 'Standing', icon: Trophy },
  { id: 'formation', label: 'Formation', mobileLabel: 'Formation', icon: Shield },
  { id: 'data-entry', label: 'Data Entry', mobileLabel: 'Entry', icon: Database },
  { id: 'fixtures', label: 'Fixtures', mobileLabel: 'Fixtures', icon: CalendarDays },
  { id: 'match-analysis', label: 'Match Analysis', mobileLabel: 'Analysis', icon: BarChart3 },
  { id: 'ai-team', label: 'AI Team', mobileLabel: 'AI Team', icon: Sparkles },
  { id: 'invest', label: 'Invest', mobileLabel: 'Invest', icon: Wallet },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export const Navbar: React.FC<NavbarProps> = ({ activeSection, onNavigate, onNewAnalysis }) => {
  return (
    <>
      {/* Desktop & Mobile Top Header */}
      <header className="border-b border-[#1D2A42] bg-[#0B111E]/95 md:sticky md:top-0 md:z-40 md:backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:gap-8">
          {/* Zone 1: Clean Club Brand Mark (No red background block) */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap py-1.5 text-left font-display text-base font-extrabold tracking-tight text-white transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#D9232E] sm:text-lg"
          >
            <FootballMark className="h-5 w-5 shrink-0" />
            <span>
              EPL <span className="text-[#FF4D58]">ANALYSIS</span>
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          <nav className="hidden items-center gap-3 lg:gap-5 md:flex" aria-label="Main Navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#D9232E] lg:text-sm ${
                    active ? 'font-semibold text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 -bottom-[11px] left-0 h-0.5 bg-[#D9232E]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onNewAnalysis}
              className="min-h-[38px] shrink-0 whitespace-nowrap rounded-sm border border-[#2C3E5E] bg-[#111A2B] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[#D9232E] hover:bg-[#D9232E] focus-visible:outline-2 focus-visible:outline-white"
            >
              Match Analysis
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#1D2A42] bg-[#0B111E]/95 backdrop-blur-md md:hidden print:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid h-14 grid-cols-9 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#D9232E] ${
                  active ? 'text-[#FF4D58]' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-full truncate text-[9px] font-medium tracking-tight">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
