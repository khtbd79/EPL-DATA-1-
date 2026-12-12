import React from 'react';
import { BarChart3, CalendarDays, Database, LayoutDashboard, Settings, Shield, Sparkles, Trophy } from 'lucide-react';
import type { NavSection } from '../types/epl';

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
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export const Navbar: React.FC<NavbarProps> = ({ activeSection, onNavigate, onNewAnalysis }) => {
  return (
    <>
      {/* Desktop & Mobile Top Header */}
      <header className="border-b border-[#2D313A] bg-[#1F2228]/95 md:sticky md:top-0 md:z-40 md:backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="shrink-0 whitespace-nowrap text-left text-base font-bold tracking-tight text-white transition-colors hover:text-[#F6C945] focus-visible:outline-2 focus-visible:outline-[#F6C945] sm:text-lg"
          >
            EPL ANALYSIS
          </button>

          {/* Zone 2: Nav Links (Desktop) */}
          <nav className="hidden items-center gap-3 lg:gap-4 md:flex" aria-label="Main Navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#F6C945] lg:text-sm ${
                    active ? 'text-[#F6C945]' : 'text-[#C2C6CE] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 -bottom-[13px] left-0 h-0.5 bg-[#F6C945]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={onNewAnalysis}
              className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl bg-[#F6C945] px-4 py-2 text-xs font-bold text-[#181A1F] transition-colors hover:bg-[#E8B832] focus-visible:outline-2 focus-visible:outline-white sm:text-sm"
            >
              Match Analysis
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#2D313A] bg-[#1F2228]/95 backdrop-blur-md md:hidden print:hidden"
        aria-label="Mobile Navigation"
      >
        <div className="grid h-14 grid-cols-8 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#F6C945] ${
                  active ? 'text-[#F6C945]' : 'text-[#8E9299] hover:text-slate-200'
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
