import React, { useState } from 'react';
import { ActivePage, GameState } from '../types/game';
import { getPageMeta } from '../engine/careerEngine';
import {
  Home, User, Activity, Dumbbell, PlayCircle, Building2, Users, ArrowLeftRight,
  Trophy, Flag, Globe2, Compass, CheckSquare, HeartHandshake, Mic, BarChart3,
  Newspaper, History, Settings, Menu, X, Calendar, FastForward, Sparkles, Award, Scale,
} from 'lucide-react';

interface SidebarLayoutProps {
  state: GameState;
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  onAdvanceDays: (days: number) => void;
  onPlayNextMatch: () => void;
  toastMessages: string[];
  children: React.ReactNode;
}

const NAV_GROUPS: {
  group: string;
  items: { id: ActivePage; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    group: 'Player & Day',
    items: [
      { id: 'home', label: 'Home', icon: Home },
      { id: 'my-player', label: 'My Player', icon: User },
      { id: 'career-status', label: 'Career Status', icon: Activity },
      { id: 'signature-profile', label: 'Signature Profile', icon: Sparkles },
      { id: 'training', label: 'Training', icon: Dumbbell },
      { id: 'matchday', label: 'Matchday', icon: PlayCircle },
    ],
  },
  {
    group: 'Club & Market',
    items: [
      { id: 'club', label: 'Club', icon: Building2 },
      { id: 'squad', label: 'Squad', icon: Users },
      { id: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
      { id: 'competitions', label: 'Competitions', icon: Trophy },
      { id: 'world-rankings', label: 'World Rankings', icon: Award },
    ],
  },
  {
    group: 'International & World',
    items: [
      { id: 'national-team', label: 'National Team', icon: Flag },
      { id: 'world-cup', label: 'World Cup', icon: Globe2 },
      { id: 'world-football', label: 'World Football', icon: Compass },
    ],
  },
  {
    group: 'Career & Media',
    items: [
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'relationships', label: 'Relationships', icon: HeartHandshake },
      { id: 'media', label: 'Media & Interviews', icon: Mic },
      { id: 'decision-history', label: 'Decision History', icon: Scale },
      { id: 'statistics', label: 'Statistics', icon: BarChart3 },
      { id: 'news', label: 'News', icon: Newspaper },
      { id: 'career-history', label: 'Career History', icon: History },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  state,
  activePage,
  onNavigate,
  onAdvanceDays,
  onPlayNextMatch,
  toastMessages,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const club = state.clubs.find((c) => c.id === state.player.clubId);
  const pendingInterviews = state.interviews.filter((i) => i.status === 'Pending').length;
  const pendingOffers = state.transferOffers.filter((o) => o.status === 'Pending').length;
  const nextFixture = state.upcomingFixtures[0];
  const meta = getPageMeta(activePage);

  const isMatchToday = nextFixture && nextFixture.date <= state.currentDate;

  const renderNavList = () => (
    <nav aria-label="Primary Career Navigation" className="space-y-5 px-3 py-4">
      {NAV_GROUPS.map((grp) => (
        <div key={grp.group}>
          <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-500">{grp.group}</p>
          <div className="space-y-0.5">
            {grp.items.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              const badgeCount =
                item.id === 'media'
                  ? pendingInterviews
                  : item.id === 'transfers'
                    ? pendingOffers
                    : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-600/20 text-emerald-300 font-medium'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span className="text-xs font-mono tabular-nums text-emerald-300 font-semibold">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#080E1A] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0C1322] border-r border-white/8 sticky top-0 h-screen overflow-y-auto">
        <div className="px-5 py-4 border-b border-white/8 flex items-center gap-3">
          <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
            <path d="M5 6 L18 2 L31 6 L31 19 C31 28, 18 34, 18 34 C18 34, 5 28, 5 19 Z" fill="#101829" stroke="#10B981" strokeWidth="2" />
            <polygon points="18,9 20.5,15 27,15.5 22,19.5 23.5,26 18,22.5 12.5,26 14,19.5 9,15.5 15.5,15" fill="#10B981" />
          </svg>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">Rising Star 2.0</p>
            <p className="text-xs text-slate-400 truncate">{club?.name || 'Free Agent'}</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavList()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[#0C1322] border-r border-white/10 h-full overflow-y-auto z-10">
            <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
              <span className="font-bold text-white">Rising Star 2.0</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavList()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-[#080E1A]/95 border-b border-white/8 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-[#101829] border border-white/10 text-slate-200 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-white truncate">{meta.title}</h1>
              <p className="text-xs text-slate-400 truncate">
                {state.player.firstName} {state.player.surname} · {state.player.squadTier} · <span className="tabular-nums">{state.currentDate}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onAdvanceDays(1)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101829] hover:bg-[#172238] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              +1 Day
            </button>
            <button
              type="button"
              onClick={() => onAdvanceDays(7)}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#101829] hover:bg-[#172238] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-slate-400" />
              +1 Week
            </button>
            {isMatchToday ? (
              <button
                type="button"
                onClick={onPlayNextMatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                Play Matchday
              </button>
            ) : (
              <button
                type="button"
                onClick={onPlayNextMatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" />
                Next Match
              </button>
            )}
          </div>
        </header>

        {/* Subtle notification banner */}
        {toastMessages.length > 0 && (
          <div className="bg-emerald-950/50 border-b border-emerald-500/20 px-4 sm:px-6 py-2 text-xs text-emerald-200 flex items-center justify-between gap-4">
            <span className="truncate">{toastMessages[0]}</span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
