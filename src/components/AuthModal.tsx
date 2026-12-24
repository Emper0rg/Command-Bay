import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Download, LogOut, Mail, Phone, Plus, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import {
  isSupabaseConfigured,
  sendEmailOtp,
  sendPhoneOtp,
  signOutUser,
  turnstileSiteKey,
  verifyEmailOtp,
  verifyPhoneOtp,
} from '../lib/supabaseClient';
import type { SyncState, UserSubgroup } from '../types/tracker';
import { ChromeEmblem } from './ChromeAssets';
import { TurnstileWidget } from './TurnstileWidget';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  syncState: SyncState;
  subgroups: UserSubgroup[];
  currencySymbol: string;
  onClose: () => void;
  onAddSubgroup: (scope: UserSubgroup['scope'], name: string) => void;
  onRemoveSubgroup: (id: string) => void;
  onCurrencyChange: (symbol: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  user,
  syncState,
  subgroups,
  currencySymbol,
  onClose,
  onAddSubgroup,
  onRemoveSubgroup,
  onCurrencyChange,
  onExportJson,
  onImportJson,
}) => {
  const [channel, setChannel] = useState<'email' | 'phone'>('email');
  const [contact, setContact] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newScope, setNewScope] = useState<UserSubgroup['scope']>('business');
  const [newGroupName, setNewGroupName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  if (!open) return null;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!contact.trim() || cooldown > 0) return;
    if (turnstileSiteKey && !captchaToken) {
      setError('Please complete the verification check first.');
      return;
    }
    setBusy(true);
    try {
      if (channel === 'email') {
        await sendEmailOtp(contact, captchaToken);
      } else {
        await sendPhoneOtp(contact, captchaToken);
      }
      setOtpSent(true);
      setCooldown(60);
      setCaptchaReset((n) => n + 1);
      setMessage(
        channel === 'email'
          ? '6-digit verification code sent to your email.'
          : 'SMS verification code sent to your phone.',
      );
    } catch (err) {
      setCaptchaReset((n) => n + 1);
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!otpCode.trim()) return;
    setBusy(true);
    try {
      if (channel === 'email') {
        await verifyEmailOtp(contact, otpCode);
      } else {
        await verifyPhoneOtp(contact, otpCode);
      }
      setMessage('Signed in. Syncing your workspace...');
      setOtpSent(false);
      setOtpCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportJson(text);
      setMessage('Backup imported successfully.');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import JSON.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card w-full sm:max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-t-3xl sm:rounded-[22px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <ChromeEmblem className="w-8 h-8" />
            <div>
              <h2 className="font-doto text-lg text-[#DBEAE5] m-0">SYNC &amp; WORKSPACE</h2>
              <p className="text-xs text-[#8FA8AD]">
                Multi-device OTP login, custom groups &amp; JSON backup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="chrome-pill-idle rounded-full p-2 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account & OTP Login Section */}
        <div className="glass-card-subtle p-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-doto text-xs text-[#8FA8AD]">ACCOUNT &amp; CROSS-DEVICE SYNC</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full border border-[#8FA8AD]/30 text-[#DBEAE5]">
              {syncState.status.toUpperCase()}
            </span>
          </div>

          {user ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#DBEAE5]">
                  <ShieldCheck className="w-4 h-4 text-[#5EA3B5]" />
                  <span>{user.email || user.phone || 'Authenticated User'}</span>
                </div>
                <p className="text-xs text-[#8FA8AD] mt-0.5">
                  Offline edits queue automatically and sync across Laptop, iPad &amp; Phone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => signOutUser()}
                className="chrome-pill-idle px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <div>
              {!isSupabaseConfigured && (
                <div className="mb-3 rounded-xl border border-[#8FA8AD]/25 bg-[#010101]/60 p-3 text-xs text-[#8FA8AD]">
                  Running in <strong className="text-[#DBEAE5]">Offline Local Mode</strong>. Add{' '}
                  <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to
                  enable live Email &amp; Phone OTP sync across devices.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    setChannel('email');
                    setOtpSent(false);
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    channel === 'email' ? 'chrome-pill-active' : 'chrome-pill-idle'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChannel('phone');
                    setOtpSent(false);
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    channel === 'phone' ? 'chrome-pill-active' : 'chrome-pill-idle'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  Phone OTP
                </button>
              </div>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      required
                      type={channel === 'email' ? 'email' : 'tel'}
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={
                        channel === 'email' ? 'you@example.com' : '+91 98765 43210'
                      }
                      className="flex-1 rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2 text-sm text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
                    />
                    <button
                      type="submit"
                      disabled={busy || cooldown > 0 || (Boolean(turnstileSiteKey) && !captchaToken)}
                      className="chrome-surface-btn px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {busy
                        ? 'Sending...'
                        : cooldown > 0
                          ? `Wait ${cooldown}s`
                          : 'Send OTP'}
                    </button>
                  </div>
                  {turnstileSiteKey && (
                    <TurnstileWidget
                      siteKey={turnstileSiteKey}
                      resetSignal={captchaReset}
                      onVerify={setCaptchaToken}
                    />
                  )}
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="flex flex-col sm:flex-row gap-2">
                  <input
                    required
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="flex-1 rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2 text-sm text-[#DBEAE5] tracking-widest"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="chrome-pill-active px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {busy ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOtpSent(false)}
                    className="chrome-pill-idle px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Back
                  </button>
                </form>
              )}

              {message && <p className="text-xs text-[#DBEAE5] mt-2">{message}</p>}
              {error && <p className="text-xs text-[#FF3B3B] mt-2">{error}</p>}
            </div>
          )}
        </div>

        {/* Personal Subgroups & Currency */}
        <div className="glass-card-subtle p-4 mb-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-doto text-xs text-[#8FA8AD]">YOUR CATEGORIES &amp; CURRENCY</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#8FA8AD]">Currency</span>
              <select
                value={currencySymbol}
                onChange={(e) => onCurrencyChange(e.target.value)}
                className="rounded-lg bg-[#0b1316] border border-[#8FA8AD]/30 px-2 py-1 text-xs text-[#DBEAE5]"
              >
                <option value="₹">₹ INR</option>
                <option value="$">$ USD</option>
                <option value="€">€ EUR</option>
                <option value="£">£ GBP</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {subgroups.map((sg) => (
              <span
                key={sg.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-[#010101]/65 border border-[#8FA8AD]/25 text-[#DBEAE5]"
              >
                <span className="text-[10px] uppercase text-[#8FA8AD]">{sg.scope}:</span>
                {sg.name}
                <button
                  type="button"
                  onClick={() => onRemoveSubgroup(sg.id)}
                  className="text-[#8FA8AD] hover:text-[#FF3B3B] cursor-pointer"
                  aria-label={`Remove ${sg.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={newScope}
              onChange={(e) => setNewScope(e.target.value as UserSubgroup['scope'])}
              className="rounded-xl bg-[#0b1316] border border-[#8FA8AD]/30 px-2.5 py-1.5 text-xs text-[#DBEAE5]"
            >
              <option value="business">Business</option>
              <option value="education">Education</option>
              <option value="hobby">Hobby / Skill</option>
            </select>
            <input
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder="Add custom venture, subject, or hobby"
              className="flex-1 min-w-[160px] rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3 py-1.5 text-xs text-[#DBEAE5]"
            />
            <button
              type="button"
              onClick={() => {
                if (newGroupName.trim()) {
                  onAddSubgroup(newScope, newGroupName);
                  setNewGroupName('');
                }
              }}
              className="chrome-surface-btn px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* Backup Export / Import */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="chrome-surface-btn px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="chrome-pill-idle px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="chrome-pill-active px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
