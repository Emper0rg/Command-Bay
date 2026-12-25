import React, { useState } from 'react';
import { Bell, Check, Share, Smartphone, X } from 'lucide-react';
import { enableDevicePush, isIosNeedsInstall, isPushSupported } from '../lib/pushClient';

export const NotificationStepsList: React.FC = () => {
  const iosNeedsHome = isIosNeedsInstall();
  const denied = typeof Notification !== 'undefined' && Notification.permission === 'denied';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
      <div className="flex items-start gap-2 rounded-xl bg-[#010101]/50 border border-[#8FA8AD]/15 px-2.5 py-2">
        <span className="shrink-0 w-4 h-4 rounded-full bg-[#3D616D]/50 border border-[#5EA3B5]/50 text-[#DBEAE5] font-doto text-[10px] flex items-center justify-center">
          1
        </span>
        <span className="text-[#8FA8AD] leading-snug">
          {iosNeedsHome ? (
            <>
              Tap <strong className="text-[#DBEAE5]">Share</strong>{' '}
              <Share className="w-3 h-3 inline text-[#5EA3B5]" /> →{' '}
              <strong className="text-[#DBEAE5]">Add to Home Screen</strong> first
            </>
          ) : (
            <>
              Tap <strong className="text-[#DBEAE5]">Enable alerts</strong> below or the{' '}
              <strong className="text-[#DBEAE5]">Bell</strong> icon
            </>
          )}
        </span>
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-[#010101]/50 border border-[#8FA8AD]/15 px-2.5 py-2">
        <span className="shrink-0 w-4 h-4 rounded-full bg-[#3D616D]/50 border border-[#5EA3B5]/50 text-[#DBEAE5] font-doto text-[10px] flex items-center justify-center">
          2
        </span>
        <span className="text-[#8FA8AD] leading-snug">
          {denied ? (
            <>
              Blocked: tap the browser <strong className="text-[#DBEAE5]">Lock / Tune</strong> icon →{' '}
              <strong className="text-[#DBEAE5]">Notifications → Allow</strong>
            </>
          ) : (
            <>
              Choose <strong className="text-[#DBEAE5]">Allow</strong> when your browser asks for
              permission
            </>
          )}
        </span>
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-[#010101]/50 border border-[#8FA8AD]/15 px-2.5 py-2">
        <span className="shrink-0 w-4 h-4 rounded-full bg-[#3D616D]/50 border border-[#5EA3B5]/50 text-[#DBEAE5] font-doto text-[10px] flex items-center justify-center">
          3
        </span>
        <span className="text-[#8FA8AD] leading-snug">
          <Smartphone className="w-3 h-3 inline text-[#5EA3B5] mr-1" />
          Repeat once on each device (Laptop, iPad &amp; Phone)
        </span>
      </div>
    </div>
  );
};

interface NotificationGuideBannerProps {
  userId: string;
  onEnabled: () => void;
  onDismiss: () => void;
}

export const NotificationGuideBanner: React.FC<NotificationGuideBannerProps> = ({
  userId,
  onEnabled,
  onDismiss,
}) => {
  const [busy, setBusy] = useState(false);
  const [doneFlash, setDoneFlash] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const iosNeedsHome = isIosNeedsInstall();
  const supported = isPushSupported();

  const handleEnable = async () => {
    if (busy || doneFlash) return;
    setBusy(true);
    setErr(null);
    try {
      await enableDevicePush(userId);
      setDoneFlash(true);
      window.setTimeout(() => {
        onEnabled();
      }, 650);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not enable notifications.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card anim-rise p-3.5 sm:p-4 space-y-2.5 border-[#5EA3B5]/35">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-[#3D616D]/45 border border-[#5EA3B5]/50 flex items-center justify-center shrink-0">
            <Bell className="w-3.5 h-3.5 text-[#5EA3B5]" />
          </span>
          <div>
            <div className="font-doto text-xs sm:text-sm text-[#DBEAE5]">
              TURN ON TASK REMINDERS
            </div>
            <p className="text-[11px] text-[#8FA8AD] m-0">
              Get friendly nudges when a task is due soon — even when the app is closed.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!iosNeedsHome && supported && (
            <button
              type="button"
              disabled={busy || doneFlash}
              onClick={handleEnable}
              className={`chrome-pill-active px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                doneFlash ? 'btn-saved-flash' : ''
              }`}
            >
              {doneFlash ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  Alerts On
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5" />
                  {busy ? 'Enabling...' : 'Enable alerts'}
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="chrome-pill-idle p-1.5 rounded-full text-[#8FA8AD] hover:text-[#DBEAE5] cursor-pointer"
            aria-label="Hide notification guide"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <NotificationStepsList />

      {err && <p className="text-xs text-[#FF3B3B] m-0">{err}</p>}
    </div>
  );
};
