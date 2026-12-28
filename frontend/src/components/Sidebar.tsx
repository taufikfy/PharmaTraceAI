import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlertIcon,
  CloseIcon,
  DashboardIcon,
  GraphIcon,
  LogoMark,
  LogoutIcon,
  UploadIcon,
} from './Icons';

type SidebarProps = {
  onLogout: () => void;
  user?: string | null;
  alertCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
};

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true, icon: DashboardIcon },
  { to: '/graph', label: 'Graph Explorer', end: false, icon: GraphIcon },
  { to: '/alerts', label: 'Alerts', end: false, icon: AlertIcon, badge: true },
  { to: '/upload', label: 'Data Ingestion', end: false, icon: UploadIcon },
];

export default function Sidebar({
  onLogout,
  user,
  alertCount = 0,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const initials = (user || 'PT').slice(0, 2).toUpperCase();

  const renderContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-200 select-none">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <LogoMark className="w-9 h-9 shadow-glow shrink-0" />
          <div className="leading-tight">
            <div className="font-display font-bold text-white text-[15px] tracking-tight">
              PharmaTrace <span className="text-teal-400">AI</span>
            </div>
            <div className="text-[11px] text-slate-400 font-medium">
              Supply Chain Intel
            </div>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close navigation menu"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <div className="px-3 py-5 flex-1 overflow-y-auto">
        <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={isMobile ? onCloseMobile : undefined}
                className={({ isActive }) =>
                  [
                    'group flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-gradient-to-r from-teal-500/20 to-blue-500/10 text-white shadow-[inset_0_0_0_1px_rgba(45,212,191,0.28)]'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-teal-400'
                            : 'text-slate-500 group-hover:text-slate-300'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && alertCount > 0 && (
                      <span
                        className={`ml-2 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                          isActive
                            ? 'bg-rose-500 text-white'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {alertCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Subtle telemetry info card */}
        <div className="mt-8 mx-1 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800/80">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400 font-medium">Anomaly Detector</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Active
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Monitoring 5 pharmaceutical lifecycle stages for cost, lead-time, and margin anomalies.
          </p>
        </div>
      </div>

      {/* User & Logout Footer */}
      <div className="p-3 border-t border-slate-800/80">
        <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl bg-slate-900/70 mb-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-blue-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">
              {user ?? 'Guest'}
            </div>
            <div className="text-[11px] text-slate-400">Supply Chain Analyst</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
        >
          <LogoutIcon className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 border-r border-slate-800 shadow-xl">
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-40 transition-opacity duration-200 ${
          mobileOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          onClick={onCloseMobile}
        />
        <aside
          className={`fixed inset-y-0 left-0 w-72 max-w-[82vw] shadow-2xl transform transition-transform duration-200 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderContent(true)}
        </aside>
      </div>
    </>
  );
}
