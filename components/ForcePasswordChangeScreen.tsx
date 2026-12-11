'use client';

import React, { useState } from 'react';
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { updateMyPassword, signOut } from '@/lib/auth';
import { useRouter } from 'next/navigation';

interface ForcePasswordChangeScreenProps {
  email: string;
  onPasswordUpdated: () => void;
}

export function ForcePasswordChangeScreen({
  email,
  onPasswordUpdated,
}: ForcePasswordChangeScreenProps) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isLongEnough = newPassword.length >= 8;
  const matches = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isLongEnough) {
      setError('Please choose a password with at least 8 characters.');
      return;
    }
    if (!matches) {
      setError('Your passwords do not match. Please type them again.');
      return;
    }

    setSubmitting(true);
    const res = await updateMyPassword(newPassword);
    if (!res.success) {
      setError(res.error || 'Could not update your password. Please try again.');
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    onPasswordUpdated();
  };

  return (
    <main className="min-h-screen bg-[#050507] text-zinc-100 flex flex-col items-center justify-center p-5 sm:p-6 font-sans">
      <div className="w-full max-w-[410px] bg-[#09090d] border border-white/[0.08] rounded-3xl p-7 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-xs p-2">
            <img
              src="/logo-navy.svg"
              alt="VCARDS SPACE"
              className="w-full h-full object-contain"
            />
          </div>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.replace('/login');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-zinc-400 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/25">
            <Lock className="w-3 h-3" />
            First-Time Security Setup
          </span>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Create Your New Password
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Signed in as <span className="font-mono text-zinc-200">{email}</span>. Replace your temporary password with a private password to unlock your card dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
              New Password (minimum 8 characters)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showNew ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter a strong password"
                disabled={submitting}
                autoComplete="new-password"
                className="w-full pl-11 pr-11 py-3 bg-[#16161b] border border-white/[0.08] rounded-full text-sm text-white placeholder-zinc-500 focus:outline-hidden focus:border-white/30 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-zinc-500 hover:text-zinc-300 cursor-pointer"
                title={showNew ? 'Hide password' : 'Show password'}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-zinc-400 mb-1.5">
              Confirm New Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500">
                <Lock className="w-4 h-4" />
              </span>
              <input
                type={showConfirm ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Repeat your new password"
                disabled={submitting}
                autoComplete="new-password"
                className="w-full pl-11 pr-11 py-3 bg-[#16161b] border border-white/[0.08] rounded-full text-sm text-white placeholder-zinc-500 focus:outline-hidden focus:border-white/30 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-zinc-500 hover:text-zinc-300 cursor-pointer"
                title={showConfirm ? 'Hide password' : 'Show password'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-1 text-[11px]">
            <div className={`flex items-center gap-1.5 ${isLongEnough ? 'text-emerald-400' : 'text-zinc-500'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>At least 8 characters</span>
            </div>
            <div className={`flex items-center gap-1.5 ${matches ? 'text-emerald-400' : 'text-zinc-500'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Passwords match</span>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-950/60 border border-red-500/40 rounded-2xl text-red-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 rounded-full bg-white hover:bg-zinc-200 disabled:bg-zinc-700 disabled:text-zinc-400 text-zinc-950 font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 border-2 border-zinc-900/30 border-t-zinc-900 rounded-full animate-spin" />
                <span>Saving password...</span>
              </>
            ) : (
              <span>Save Password &amp; Continue</span>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-zinc-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Private account protection</span>
          </div>
          <span>vcards.space</span>
        </div>
      </div>
    </main>
  );
}
