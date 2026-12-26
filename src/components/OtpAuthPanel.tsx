import React, { useEffect, useRef, useState } from 'react';
import { Mail } from 'lucide-react';
import {
  isSupabaseConfigured,
  sendEmailOtp,
  toSafeAuthError,
  turnstileSiteKey,
  verifyEmailOtp,
} from '../lib/supabaseClient';
import { TurnstileWidget } from './TurnstileWidget';

interface OtpAuthPanelProps {
  autoFocusContact?: boolean;
  onSuccess?: () => void;
  onOpenPrivacy?: () => void;
}

export const OtpAuthPanel: React.FC<OtpAuthPanelProps> = ({
  autoFocusContact = false,
  onSuccess,
  onOpenPrivacy,
}) => {
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocusContact && !otpSent) {
      emailInputRef.current?.focus();
    }
  }, [autoFocusContact, otpSent]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim() || cooldown > 0) return;
    if (!ageConfirmed) {
      setError('Please confirm you are 13+ and accept the Privacy Policy.');
      return;
    }
    if (turnstileSiteKey && !captchaToken) {
      setError('Please complete the verification check first.');
      return;
    }
    setBusy(true);
    try {
      await sendEmailOtp(email, captchaToken, ageConfirmed);
      setOtpSent(true);
      setCooldown(60);
      setCaptchaReset((n) => n + 1);
      setMessage('Verification code sent to your email.');
    } catch (err) {
      setCaptchaReset((n) => n + 1);
      setError(toSafeAuthError(err, 'Could not send verification code.'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!otpCode.trim() || busy) return;
    setBusy(true);
    try {
      await verifyEmailOtp(email, otpCode);
      setMessage('Signed in. Opening your workspace...');
      setOtpSent(false);
      setOtpCode('');
      onSuccess?.();
    } catch (err) {
      setError(toSafeAuthError(err, 'Invalid or expired verification code.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {!isSupabaseConfigured && (
        <div className="mb-3 rounded-xl border border-[#8FA8AD]/25 bg-[#010101]/60 p-3 text-xs text-[#8FA8AD]">
          Running in <strong className="text-[#DBEAE5]">Offline Local Mode</strong>. Add{' '}
          <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to
          enable live Email OTP sync across devices.
        </div>
      )}

      <div className="mb-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold chrome-pill-active">
        <Mail className="w-3.5 h-3.5 shrink-0" />
        Email OTP
      </div>

      {!otpSent ? (
        <form onSubmit={handleSendOtp} className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              ref={emailInputRef}
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="flex-1 min-w-0 w-full rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2.5 text-base text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
            />
            <button
              type="submit"
              disabled={
                busy ||
                cooldown > 0 ||
                !ageConfirmed ||
                (Boolean(turnstileSiteKey) && !captchaToken)
              }
              className="chrome-surface-btn px-4 py-2.5 min-h-[44px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Sending...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
            </button>
          </div>
          <label className="flex items-start gap-2 pt-1 text-xs text-[#8FA8AD] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ageConfirmed}
              onChange={(e) => {
                setAgeConfirmed(e.target.checked);
                if (error?.includes('13+')) setError(null);
              }}
              className="mt-0.5 w-4 h-4 shrink-0 rounded border-[#8FA8AD]/50 accent-[#5EA3B5] cursor-pointer"
            />
            <span>
              I confirm I am at least <strong className="text-[#DBEAE5]">13 years old</strong> and
              accept the{' '}
              {onOpenPrivacy ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenPrivacy();
                  }}
                  className="text-[#5EA3B5] underline underline-offset-2 hover:text-[#DBEAE5] cursor-pointer"
                >
                  Privacy Policy
                </button>
              ) : (
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5EA3B5] underline underline-offset-2 hover:text-[#DBEAE5]"
                >
                  Privacy Policy
                </a>
              )}
              .
            </span>
          </label>
          {turnstileSiteKey && (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              resetSignal={captchaReset}
              onVerify={setCaptchaToken}
            />
          )}
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-2.5">
          <input
            required
            autoFocus
            inputMode="numeric"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="Enter verification code"
            className="w-full min-w-0 rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2.5 text-base text-[#DBEAE5] tracking-widest placeholder:tracking-normal placeholder:text-[#8FA8AD]/50"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 chrome-pill-active px-4 py-2.5 min-h-[44px] whitespace-nowrap rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Verifying...' : 'Verify & Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOtpSent(false);
                setError(null);
              }}
              className="chrome-pill-idle px-4 py-2.5 min-h-[44px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold cursor-pointer"
            >
              Back
            </button>
          </div>
        </form>
      )}

      {message && <p className="text-xs text-[#DBEAE5] mt-2.5">{message}</p>}
      {error && <p className="text-xs text-[#FF3B3B] mt-2.5">{error}</p>}
    </div>
  );
};
