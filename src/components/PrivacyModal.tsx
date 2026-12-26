import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-card anim-modal w-full sm:max-w-lg max-h-[88vh] overflow-y-auto p-5 sm:p-6 rounded-t-3xl sm:rounded-[22px] space-y-4"
        role="dialog"
        aria-modal="true"
        aria-label="Privacy Policy"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#5EA3B5] shrink-0" />
            <div>
              <h2 className="font-doto text-lg text-[#DBEAE5] m-0">PRIVACY POLICY</h2>
              <p className="text-[11px] text-[#8FA8AD] m-0">COMMAND Bay · Effective Dec 26, 2026</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="chrome-pill-idle rounded-full p-2 cursor-pointer"
            aria-label="Close privacy policy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed text-[#8FA8AD]">
          <div className="glass-card-subtle p-3.5 space-y-1.5">
            <div className="font-doto text-[11px] text-[#DBEAE5]">1. WHAT IS STORED</div>
            <p className="m-0">
              Your <strong className="text-[#DBEAE5]">email</strong> is used only for Email OTP login.
              Tasks, goals, wishlist savings, skills, and journal notes live strictly under your{' '}
              <strong className="text-[#DBEAE5]">auth.uid()</strong> with PostgreSQL Row Level Security
              (RLS) plus local IndexedDB for offline access. Push notification keys are stored only if
              you enable alerts.
            </p>
          </div>

          <div className="glass-card-subtle p-3.5 space-y-1.5">
            <div className="font-doto text-[11px] text-[#DBEAE5]">2. AGE REQUIREMENT (13+)</div>
            <p className="m-0">
              COMMAND Bay is intended for users aged <strong className="text-[#DBEAE5]">13 or older</strong>{' '}
              (or the minimum consent age in your country). Signing in requires confirming you meet
              this minimum age.
            </p>
          </div>

          <div className="glass-card-subtle p-3.5 space-y-1.5">
            <div className="font-doto text-[11px] text-[#DBEAE5]">3. NO ADS OR TRACKING</div>
            <p className="m-0">
              Zero ad networks, zero behavioral analytics, and your data is never sold or visible to
              other users. Infrastructure uses <strong className="text-[#DBEAE5]">Supabase</strong>{' '}
              (auth/DB), <strong className="text-[#DBEAE5]">Cloudflare</strong> (Workers hosting,
              Turnstile bot check, reminder Cron), and your browser push service if enabled.
            </p>
          </div>

          <div className="glass-card-subtle p-3.5 space-y-1.5">
            <div className="font-doto text-[11px] text-[#DBEAE5]">4. YOUR CONTROLS</div>
            <p className="m-0">
              Inside <strong className="text-[#DBEAE5]">Sync &amp; Workspace</strong>, you can{' '}
              <strong className="text-[#DBEAE5]">Export JSON</strong> anytime, turn off device push
              reminders, run <strong className="text-[#DBEAE5]">Clear All</strong> to wipe cloud &amp;
              local workspace data, or <strong className="text-[#DBEAE5]">Sign out</strong> to erase
              all local browser data immediately.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#8FA8AD]/20">
          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-[#5EA3B5] hover:text-[#DBEAE5]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Full standalone page
          </a>
          <button
            type="button"
            onClick={onClose}
            className="chrome-pill-active px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
