import React, { useState } from 'react';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LogoMark,
  ShieldCheckIcon,
} from '../components/Icons';

export default function Login({ onLogin }: { onLogin: (email: string) => void }) {
  const [email, setEmail] = useState('admin@pharmatrace.ai');
  const [pwd, setPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pwd.trim().length < 4) {
      setErr('Password minimal 4 karakter.');
      return;
    }
    setErr('');
    onLogin(email.trim() || 'admin@pharmatrace.ai');
  };

  const handleQuickDemo = () => {
    onLogin(email.trim() || 'admin@pharmatrace.ai');
  };

  return (
    <div className="min-h-[100dvh] w-full grid grid-cols-1 lg:grid-cols-12 bg-slate-950">
      {/* Left Brand Showcase Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden flex-col justify-between p-12 text-white">
        {/* Ambient gradient orbs */}
        <div className="pointer-events-none absolute -top-28 -left-24 w-[460px] h-[460px] rounded-full bg-teal-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 w-[440px] h-[440px] rounded-full bg-blue-600/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-15" />

        {/* Top Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <LogoMark className="w-10 h-10 shadow-glow" />
          <div>
            <div className="font-display font-bold text-lg tracking-tight">
              PharmaTrace <span className="text-teal-400">AI</span>
            </div>
            <div className="text-xs text-slate-400">
              Pharmaceutical Supply Chain Intelligence
            </div>
          </div>
        </div>

        {/* Hero Messaging */}
        <div className="relative z-10 max-w-xl my-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/25 text-teal-300 text-xs font-medium mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
            End-to-End Lifecycle Traceability
          </div>

          <h1 className="font-display text-4xl xl:text-5xl font-extrabold leading-[1.12] tracking-tight text-white mb-5">
            Visualize every stage.{' '}
            <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
              Detect anomalies early.
            </span>
          </h1>

          <p className="text-slate-300 text-base leading-relaxed mb-8">
            Track R&amp;D, Manufacturing, Distribution, Sales, and Post-Market
            flows in one intelligent graph workspace. Pinpoint cost spikes, lead-time
            bottlenecks, and margin risks automatically.
          </p>

          {/* Mini preview cards */}
          <div className="grid grid-cols-3 gap-3.5">
            {[
              { label: 'Lifecycle Stages', val: '5 Core', accent: 'text-teal-300' },
              { label: 'Risk Engine', val: 'Real-Time', accent: 'text-blue-300' },
              { label: 'Data Formats', val: 'CSV / XLSX', accent: 'text-emerald-300' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 backdrop-blur-sm"
              >
                <div className={`font-display text-lg font-bold ${item.accent}`}>
                  {item.val}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Footnote */}
        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheckIcon className="w-4 h-4 text-teal-400 shrink-0" />
          <span>Clinical-grade graph analytics for pharmaceutical operations</span>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-4 sm:p-10 bg-slate-50 lg:rounded-l-[2rem] shadow-2xl">
        <div className="w-full max-w-md animate-fade-up">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <LogoMark className="w-10 h-10 shadow-glow" />
            <div>
              <div className="font-display font-bold text-slate-900 text-lg">
                PharmaTrace <span className="text-teal-600">AI</span>
              </div>
              <div className="text-xs text-slate-500">
                Pharmaceutical Supply Chain Intelligence
              </div>
            </div>
          </div>

          <div className="mb-7">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Welcome back
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Sign in to access your supply chain analytics workspace.
            </p>
          </div>

          {err && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span>{err}</span>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Work Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@pharmatrace.ai"
                className="w-full px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-sm"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  value={pwd}
                  onChange={(e) => {
                    setPwd(e.target.value);
                    if (err) setErr('');
                  }}
                  placeholder="Enter password (min. 4 characters)"
                  className="w-full px-4 py-3 pr-11 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-500 hover:to-blue-500 text-white text-sm font-semibold shadow-glow transition-all active:scale-[0.99]"
            >
              <span>Sign In to Workspace</span>
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-slate-50 text-slate-400 font-medium">
                or quick preview
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickDemo}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-sm font-medium transition-colors shadow-sm"
          >
            Continue as Demo Analyst
          </button>

          <p className="mt-6 text-center text-xs text-slate-400">
            Local dev mode: any email &amp; password (min. 4 chars) is accepted.
          </p>
        </div>
      </div>
    </div>
  );
}
