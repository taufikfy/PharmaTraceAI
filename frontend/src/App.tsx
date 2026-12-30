import React, { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Upload from './pages/Upload';
import GraphExplorer from './pages/GraphExplorer';
import Alerts from './pages/Alerts';
import Sidebar from './components/Sidebar';
import { fetchAlerts } from './lib/api';
import { LogoMark, MenuIcon } from './components/Icons';

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Overview Dashboard',
    subtitle: 'Real-time pharmaceutical supply chain telemetry & risk insights',
  },
  '/upload': {
    title: 'Data Ingestion',
    subtitle: 'Import CSV or Excel supply chain datasets to rebuild the graph',
  },
  '/graph': {
    title: 'Supply Chain Graph Explorer',
    subtitle: 'Interactive end-to-end lifecycle visualization & stage inspection',
  },
  '/alerts': {
    title: 'Anomaly & Risk Alerts',
    subtitle: 'Automated cost, lead-time, and margin anomaly monitoring',
  },
};

export default function App() {
  const [user, setUser] = useState<string | null>(() => localStorage.getItem('ph_user'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alertCount, setAlertCount] = useState<number>(0);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadCount = async () => {
      const list = await fetchAlerts();
      if (active) setAlertCount(list.length);
    };
    loadCount();
    const timer = setInterval(loadCount, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user, location.pathname]);

  const login = (email: string) => {
    setUser(email);
    localStorage.setItem('ph_user', email);
    navigate('/');
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('ph_user');
    navigate('/login');
  };

  // Unauthenticated / Login route renders full-screen without sidebar chrome
  if (!user || location.pathname === '/login') {
    return (
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <Login onLogin={login} />}
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const meta = PAGE_META[location.pathname] ?? PAGE_META['/'];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        user={user}
        onLogout={logout}
        alertCount={alertCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Sticky responsive top bar */}
        <header className="sticky top-0 z-20 glass-card border-b border-slate-200/80">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                aria-label="Open navigation menu"
              >
                <MenuIcon className="w-5 h-5" />
              </button>

              <div className="lg:hidden flex items-center gap-2">
                <LogoMark className="w-7 h-7" />
              </div>

              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {meta.title}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Engine
              </span>
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-slate-200">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-sm">
                  {user.slice(0, 2).toUpperCase()}
                </div>
                <span className="hidden xl:block text-xs font-medium text-slate-700 max-w-[150px] truncate">
                  {user}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Main scrollable page viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/graph" element={<GraphExplorer />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
