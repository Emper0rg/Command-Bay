import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { ChromeEmblem } from './ChromeAssets';
import { OtpAuthPanel } from './OtpAuthPanel';
import { PrivacyModal } from './PrivacyModal';

export const LoginPage: React.FC = () => {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <div
      className="norvex-canvas flex flex-col justify-center items-center overflow-y-auto"
      style={{
        minHeight: '100dvh',
        paddingTop: 'max(20px, env(safe-area-inset-top, 0px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        paddingBottom: 'max(24px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
      }}
    >
      <div className="halftone-tr anim-halftone" />
      <div className="halftone-bl anim-halftone" />
      <div className="halftone-mid anim-halftone" />

      <div className="relative z-10 w-full max-w-md my-auto glass-card anim-rise p-5 sm:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <ChromeEmblem className="w-12 h-12 sm:w-14 sm:h-14 anim-emblem" />
          <div className="anim-rise anim-delay-1">
            <div className="text-2xl sm:text-4xl leading-none text-[#DBEAE5]">
              <span className="font-doto">COMMAND</span>{' '}
              <span className="font-serif-italic">Bay</span>
            </div>
            <p className="text-xs sm:text-sm text-[#8FA8AD] mt-2">
              Sign in with Email OTP to open your private tasks, goals, wishlist, and journal across devices.
            </p>
          </div>
        </div>

        <div className="glass-card-subtle anim-rise anim-delay-2 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="font-doto text-[11px] text-[#8FA8AD]">VERIFY IDENTITY</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#5EA3B5]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Private RLS Sync
            </span>
          </div>
          <OtpAuthPanel autoFocusContact onOpenPrivacy={() => setPrivacyOpen(true)} />
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#8FA8AD] px-1">
          <span>Minimum age: 13+</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="text-[#5EA3B5] hover:text-[#DBEAE5] underline underline-offset-2 cursor-pointer"
          >
            Privacy Policy
          </button>
        </div>
      </div>

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};
