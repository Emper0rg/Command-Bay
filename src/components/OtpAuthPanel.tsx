import React, { useEffect, useRef, useState } from 'react';
import { Mail, Phone } from 'lucide-react';
import {
  isSupabaseConfigured,
  sendEmailOtp,
  sendPhoneOtp,
  toSafeAuthError,
  turnstileSiteKey,
  verifyEmailOtp,
  verifyPhoneOtp,
} from '../lib/supabaseClient';
import { TurnstileWidget } from './TurnstileWidget';

interface OtpAuthPanelProps {
  autoFocusContact?: boolean;
  onSuccess?: () => void;
}

export const OtpAuthPanel: React.FC<OtpAuthPanelProps> = ({
  autoFocusContact = false,
  onSuccess,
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
  const contactInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocusContact && !otpSent) {
      contactInputRef.current?.focus();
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
          ? 'Verification code sent to your email.'
          : 'SMS verification code sent to your phone.',
      );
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
      if (channel === 'email') {
        await verifyEmailOtp(contact, otpCode);
      } else {
        await verifyPhoneOtp(contact, otpCode);
      }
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
            setMessage(null);
          }}
          className={`py-2 px-2.5 min-h-[40px] rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            channel === 'email' ? 'chrome-pill-active' : 'chrome-pill-idle'
          }`}
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          Email OTP
        </button>
        <button
          type="button"
          onClick={() => {
            setChannel('phone');
            setOtpSent(false);
            setError(null);
            setMessage(null);
          }}
          className={`py-2 px-2.5 min-h-[40px] rounded-full text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            channel === 'phone' ? 'chrome-pill-active' : 'chrome-pill-idle'
          }`}
        >
          <Phone className="w-3.5 h-3.5 shrink-0" />
          Phone OTP
        </button>
      </div>

      {!otpSent ? (
        <form onSubmit={handleSendOtp} className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              ref={contactInputRef}
              required
              type={channel === 'email' ? 'email' : 'tel'}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={channel === 'email' ? 'you@example.com' : '+91 98765 43210'}
              className="flex-1 rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2.5 text-base text-[#DBEAE5] placeholder:text-[#8FA8AD]/50"
            />
            <button
              type="submit"
              disabled={busy || cooldown > 0 || (Boolean(turnstileSiteKey) && !captchaToken)}
              className="chrome-surface-btn px-4 py-2.5 min-h-[44px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Sending...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send OTP'}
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
            autoFocus
            inputMode="numeric"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="Enter verification code"
            className="flex-1 rounded-xl bg-[#010101]/70 border border-[#8FA8AD]/30 px-3.5 py-2.5 text-base text-[#DBEAE5] tracking-widest"
          />
          <button
            type="submit"
            disabled={busy}
            className="chrome-pill-active px-4 py-2.5 min-h-[44px] whitespace-nowrap shrink-0 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Verifying...' : 'Verify & Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setOtpSent(false);
              setError(null);
            }}
            className="chrome-pill-idle px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer"
          >
            Back
          </button>
        </form>
      )}

      {message && <p className="text-xs text-[#DBEAE5] mt-2.5">{message}</p>}
      {error && <p className="text-xs text-[#FF3B3B] mt-2.5">{error}</p>}
    </div>
  );
};
