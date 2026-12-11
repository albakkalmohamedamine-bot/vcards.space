'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  getUser,
  getSafeRedirectUrl,
  signInWithEmail,
  AUTH_DISABLED_FOR_DEVELOPMENT,
} from '@/lib/auth';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkExistingAuth() {
      if (AUTH_DISABLED_FOR_DEVELOPMENT) {
        router.replace('/');
        return;
      }

      const user = await getUser();
      if (user) {
        const params =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
            : null;
        const target = getSafeRedirectUrl(params?.get('redirect'), '/');
        router.replace(target);
        return;
      }

      if (isMounted) {
        setIsCheckingAuth(false);
      }
    }

    checkExistingAuth();

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const result = await signInWithEmail(email, password);
      if (result.success) {
        const params =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
            : null;
        const target = getSafeRedirectUrl(params?.get('redirect'), '/');
        router.push(target);
      } else {
        setError(
          result.error || 'Invalid credentials. Please check your email and password.'
        );
        setIsLoading(false);
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred while signing in.');
      setIsLoading(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center p-4">
        <div className="w-9 h-9 border-2 border-white/15 border-t-white rounded-full animate-spin mb-4" />
        <p className="text-zinc-500 text-xs font-mono uppercase tracking-widest">
          Checking session...
        </p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col items-center justify-center p-5 sm:p-6 font-sans">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="w-full max-w-[390px] bg-[#09090d] border border-white/[0.08] rounded-3xl p-7 sm:p-8 shadow-2xl"
      >
        {/* Top Minimal Brand Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-xs p-2">
            <img
              src="/logo-navy.svg"
              alt="VCARDS SPACE"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-xs font-mono text-zinc-500 tracking-wide">
            vcards.space
          </span>
        </div>

        {/* Title & Clean Architectural Wave Divider */}
        <div className="text-center mb-7">
          <h1 className="text-[32px] font-semibold text-white tracking-tight leading-none mb-4">
            Sign In
          </h1>
          <div className="w-full overflow-hidden mb-3" aria-hidden="true">
            <svg
              viewBox="0 0 360 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-6"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="loginWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#a855f7" stopOpacity="0.15" />
                  <stop offset="48%" stopColor="#ec4899" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.9" />
                </linearGradient>
              </defs>
              <path
                d="M0 10 C 65 8, 125 25, 185 24 C 245 23, 305 16, 360 2"
                stroke="url(#loginWaveStroke)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Use the email and password provided by VCARDS SPACE.
          </p>
        </div>

        {/* Error Message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 18 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              className="p-3.5 bg-red-950/60 border border-red-500/40 rounded-2xl text-red-200 text-xs flex items-start gap-2.5 overflow-hidden"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Email & Password Form (Clients & Admin) */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-center text-[11px] font-medium text-zinc-400 mb-1.5">
              Email
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500">
                <Mail className="w-4 h-4" />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={isLoading}
                className="w-full pl-11 pr-4 py-3 bg-[#16161b] border border-white/[0.07] rounded-full text-sm text-white placeholder-zinc-500 focus:outline-hidden focus:border-white/30 transition-colors"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="block text-center text-[11px] font-medium text-zinc-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                disabled={isLoading}
                className="w-full pl-11 pr-11 py-3 bg-[#16161b] border border-white/[0.07] rounded-full text-sm text-white placeholder-zinc-500 focus:outline-hidden focus:border-white/30 transition-colors"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-1 py-3 px-5 rounded-full bg-white hover:bg-zinc-200 disabled:bg-zinc-700 disabled:text-zinc-400 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm transition-all active:scale-[0.985] flex items-center justify-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-900/30 border-t-zinc-900 rounded-full animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Minimal Footer */}
        <div className="mt-7 pt-5 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Verified Auth</span>
          </div>
          <span>Nador &bull; Morocco</span>
        </div>
      </motion.div>
    </main>
  );
}
