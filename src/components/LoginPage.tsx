import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { ChromeEmblem } from './ChromeAssets';
import { OtpAuthPanel } from './OtpAuthPanel';

interface LoginPageProps {
  onContinueOffline?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onContinueOffline }) => {
  return (
    <div className="norvex-canvas flex items-center justify-center px-4 py-10">
      <div className="halftone-tr" />
      <div className="halftone-bl" />
      <div className="halftone-mid" />

      <div className="relative z-10 w-full max-w-md glass-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <ChromeEmblem className="w-14 h-14" />
          <div>
            <div className="text-3xl sm:text-4xl leading-none text-[#DBEAE5]">
              <span className="font-doto">COMMAND</span>{' '}
              <span className="font-serif-italic">Bay</span>
            </div>
            <p className="text-xs sm:text-sm text-[#8FA8AD] mt-2">
              Sign in with Email or Phone OTP to open your private tasks, goals, wishlist, and journal across devices.
            </p>
          </div>
        </div>

        <div className="glass-card-subtle p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-doto text-[11px] text-[#8FA8AD]">VERIFY IDENTITY</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#5EA3B5]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Private RLS Sync
            </span>
          </div>
          <OtpAuthPanel />
        </div>

        {onContinueOffline && (
          <div className="text-center">
            <button
              type="button"
              onClick={onContinueOffline}
              className="text-xs text-[#8FA8AD] hover:text-[#DBEAE5] underline underline-offset-4 cursor-pointer"
            >
              Continue in local offline mode
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
