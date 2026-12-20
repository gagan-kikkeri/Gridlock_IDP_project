import React, { useState } from 'react';
import {
  Compass,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  GraduationCap,
  Cpu,
  Users,
  Wrench,
  Sparkles,
  Loader2,
  X
} from 'lucide-react';
import { api, setAuthToken } from '../services/api.js';

const DEMO_ACCOUNTS = [
  {
    role: 'student',
    label: 'Student',
    name: 'Gagan N Prasad',
    identifier: '26UG1BYCS0588-T',
    password: 'student123',
    icon: GraduationCap,
    accent: 'from-blue-600/20 to-cyan-600/20 border-cyan-500/30 text-cyan-300'
  },
  {
    role: 'admin',
    label: 'Admin',
    name: 'SuperAdmin',
    identifier: 'SYS-ADM-01',
    password: 'admin123',
    icon: Cpu,
    accent: 'from-purple-600/20 to-indigo-600/20 border-purple-500/30 text-purple-300'
  },
  {
    role: 'faculty',
    label: 'Faculty',
    name: 'Prof. Rajesh K',
    identifier: 'CSE-FAC-08',
    password: 'faculty123',
    icon: Users,
    accent: 'from-indigo-600/20 to-blue-600/20 border-indigo-500/30 text-indigo-300'
  },
  {
    role: 'hod',
    label: 'HOD',
    name: 'Dr. Harish Kumar N',
    identifier: 'CSE-HOD-01',
    password: 'hod123',
    icon: ShieldCheck,
    accent: 'from-pink-600/20 to-purple-600/20 border-pink-500/30 text-pink-300'
  },
  {
    role: 'janitorial',
    label: 'Janitorial',
    name: 'Ramesh M',
    identifier: 'FAC-JAN-04',
    password: 'janitor123',
    icon: Wrench,
    accent: 'from-amber-600/20 to-orange-600/20 border-amber-500/30 text-amber-300'
  }
];

export default function LoginPage({
  onLoginSuccess,
  dbConnected = true,
  isModal = false,
  onClose,
  noticeMessage = ''
}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const performLogin = async (loginId, loginPass) => {
    setError('');
    setIsLoading(true);
    try {
      const result = await api.login(loginId, loginPass);
      setAuthToken(result.token);
      onLoginSuccess?.(result);
    } catch (err) {
      const msg = err?.message || '';
      const isServerOffline =
        !dbConnected ||
        msg.includes('API request failed: 5') ||
        msg.includes('Failed to fetch') ||
        msg.includes('NetworkError');

      if (isServerOffline) {
        const matchedDemo = DEMO_ACCOUNTS.find(
          (d) =>
            (d.identifier.toLowerCase() === loginId.toLowerCase() ||
              d.role.toLowerCase() === loginId.toLowerCase()) &&
            d.password === loginPass
        );
        if (matchedDemo) {
          onLoginSuccess?.({
            token: null,
            user: {
              id: `offline-${matchedDemo.role}`,
              username: matchedDemo.role,
              identifier: matchedDemo.identifier,
              email: `${matchedDemo.role}@bmsit.in`,
              name: matchedDemo.name,
              role: matchedDemo.role,
              semester: 2,
              section: 'B',
              isActive: true
            },
            student: null
          });
          return;
        }
      }

      setError(msg || 'Sign in failed. Check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Enter both your USN / Email / Staff ID and password.');
      return;
    }
    performLogin(identifier.trim(), password);
  };

  const handleDemoLogin = (demo) => {
    setIdentifier(demo.identifier);
    setPassword(demo.password);
    performLogin(demo.identifier, demo.password);
  };

  return (
    <div
      className={
        isModal
          ? 'fixed inset-0 z-50 bg-black/80 backdrop-blur-md text-slate-100 flex items-center justify-center p-4 sm:p-6 overflow-y-auto'
          : 'min-h-screen w-screen bg-[#070b13] text-slate-100 flex items-center justify-center p-4 sm:p-6 relative overflow-y-auto'
      }
      onClick={isModal ? () => onClose?.() : undefined}
    >
      {/* Ambient spatial background glow */}
      {!isModal && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-cyan-600/15 blur-3xl" />
          <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl" />
        </div>
      )}

      <div
        className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch my-auto"
        onClick={isModal ? (e) => e.stopPropagation() : undefined}
      >
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:col-span-12 ml-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/95 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white shadow-lg transition"
            title="Return to public 3D map"
          >
            <X className="h-3.5 w-3.5" />
            <span>Back to Public Map</span>
          </button>
        )}
        {/* Left: Login Form */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800/90 bg-slate-950/90 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl flex flex-col justify-between">
          <div>
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-lg shadow-cyan-500/25 ring-1 ring-white/20">
                  <Compass className="h-6 w-6 animate-spin-slow" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-extrabold tracking-tight text-white">GRIDLOCK</h1>
                    <span className="rounded bg-cyan-500/10 border border-cyan-500/30 px-2 py-0.5 text-[10px] font-mono font-bold text-cyan-400">
                      SPATIAL COCKPIT
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    BMSIT CSE Academic Complex • Wayfinding & ERP Portal
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-mono font-bold border ${
                  dbConnected
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dbConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                {dbConnected ? 'ATLAS ONLINE' : 'CONNECTING'}
              </span>
            </div>

            {noticeMessage && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
                <Lock className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
                <span>{noticeMessage}</span>
              </div>
            )}

            <div className="mb-6">
              <h2 className="text-lg font-bold text-white">Sign in to your campus account</h2>
              <p className="text-xs text-slate-400 mt-1">
                Students can sign in using their <strong className="text-slate-200">USN</strong> or{' '}
                <strong className="text-slate-200">college email</strong> provisioned by Admin.
              </p>
            </div>

            {error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  USN / Email / Staff ID
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 26UG1BYCS0588-T or admin@bmsit.in"
                    autoComplete="username"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 py-2.5 px-4 text-sm font-bold text-white shadow-lg shadow-cyan-600/25 transition active:scale-[0.99]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Cockpit</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Gemini AI Copilot & MongoDB Auth Enabled
            </span>
            <span className="font-mono">RBAC v2.0</span>
          </div>
        </div>

        {/* Right: Quick Role Access */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-2xl p-6 shadow-2xl flex flex-col justify-between">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold mb-1">
              Quick Campus Access
            </div>
            <h3 className="text-sm font-extrabold text-white mb-1">
              1-Click Role Sign-In
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Select a seeded campus persona below, or sign in on the left with any student account created in Admin Studio.
            </p>

            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((demo) => {
                const Icon = demo.icon;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleDemoLogin(demo)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border bg-gradient-to-r p-3 text-left transition hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 ${demo.accent}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-950/70 border border-white/10">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white">{demo.label}</span>
                          <span className="text-[10px] font-mono text-slate-300/80 truncate">
                            {demo.identifier}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 truncate">{demo.name}</div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-950/70 px-2 py-1 text-[10px] font-mono text-slate-300 border border-white/10">
                      {demo.password}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-[11px] text-slate-400">
            <strong className="text-slate-200">Admin Tip:</strong> Sign in as{' '}
            <span className="font-mono text-purple-300">SYS-ADM-01</span> and open{' '}
            <strong className="text-white">Admin Studio → Student Accounts</strong> to add students individually or via Excel upload.
          </div>
        </div>
      </div>
    </div>
  );
}
