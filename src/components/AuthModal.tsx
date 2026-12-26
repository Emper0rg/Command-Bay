import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Bell,
  BellOff,
  Compass,
  Download,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  disableDevicePush,
  enableDevicePush,
  getActivePushSubscription,
  isIosNeedsInstall,
  isPushSupported,
  vapidPublicKey,
} from '../lib/pushClient';
import { NotificationStepsList } from './NotificationGuideCard';
import { PrivacyModal } from './PrivacyModal';
import { signOutUser } from '../lib/supabaseClient';
import type { SyncState, UserSubgroup } from '../types/tracker';
import { ChromeEmblem } from './ChromeAssets';
import { OtpAuthPanel } from './OtpAuthPanel';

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
  onResetWorkspace: () => void;
  onReplayTour?: () => void;
  onPushStatusChange?: (active: boolean) => void;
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
  onResetWorkspace,
  onReplayTour,
  onPushStatusChange,
}) => {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const [newScope, setNewScope] = useState<UserSubgroup['scope']>('business');
  const [newGroupName, setNewGroupName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pushActive, setPushActive] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    getActivePushSubscription().then((sub) => {
      if (!cancelled) {
        setPushActive(Boolean(sub));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const handleTogglePush = async () => {
    if (!user || pushBusy) return;
    setPushBusy(true);
    setPushStatusMsg(null);
    setError(null);
    try {
      if (pushActive) {
        await disableDevicePush(user.id);
        setPushActive(false);
        onPushStatusChange?.(false);
        setPushStatusMsg('Task reminders turned off on this device.');
      } else {
        await enableDevicePush(user.id);
        setPushActive(true);
        onPushStatusChange?.(true);
        setPushStatusMsg('Task reminders enabled on this device.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update notifications.');
    } finally {
      setPushBusy(false);
    }
  };

  if (!open) return null;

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
        className="glass-card anim-modal w-full sm:max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 rounded-t-3xl sm:rounded-[22px]"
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
                  <span>{user.email || 'Authenticated User'}</span>
                </div>
                <p className="text-xs text-[#8FA8AD] mt-0.5">
                  Offline edits queue automatically and sync across Laptop, iPad &amp; Phone.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onClose();
                }}
                className="chrome-pill-idle px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <OtpAuthPanel />
          )}
        </div>

        {/* Task Reminders (Background Web Push) */}
        {user && (
          <div className="glass-card-subtle p-4 mb-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-doto text-xs text-[#8FA8AD]">TASK REMINDERS (PUSH)</span>
              <span
                className={`text-[10px] font-doto px-2.5 py-0.5 rounded-full border ${
                  pushActive
                    ? 'border-[#5EA3B5]/60 text-[#DBEAE5] bg-[#3D616D]/35'
                    : 'border-[#8FA8AD]/30 text-[#8FA8AD]'
                }`}
              >
                {pushActive
                  ? 'ACTIVE'
                  : isIosNeedsInstall()
                    ? 'ADD TO HOME SCREEN'
                    : typeof Notification !== 'undefined' && Notification.permission === 'denied'
                      ? 'BLOCKED'
                      : 'OFF'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#8FA8AD] flex-1 min-w-[200px] m-0">
                {isIosNeedsInstall()
                  ? 'On iPhone/iPad: tap Share → Add to Home Screen, then open the installed app to enable reminders.'
                  : !isPushSupported()
                    ? 'Push alerts require a modern browser with Service Worker notification support.'
                    : !vapidPublicKey
                      ? 'Push server key not configured yet.'
                      : 'Receive gentle nudges when a task is due soon or due now — even when the app is closed.'}
              </p>
              <button
                type="button"
                disabled={pushBusy || (!isPushSupported() && !pushActive) || (!vapidPublicKey && !pushActive)}
                onClick={handleTogglePush}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                  pushActive ? 'chrome-pill-idle' : 'chrome-pill-active'
                }`}
              >
                {pushActive ? (
                  <>
                    <BellOff className="w-3.5 h-3.5" />
                    {pushBusy ? 'Updating...' : 'Turn off'}
                  </>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5" />
                    {pushBusy ? 'Enabling...' : 'Enable alerts'}
                  </>
                )}
              </button>
            </div>
            <NotificationStepsList />
            {pushStatusMsg && <p className="text-xs text-[#5EA3B5] m-0">{pushStatusMsg}</p>}
          </div>
        )}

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

        {/* Backup Export / Import & Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {onReplayTour && (
              <button
                type="button"
                onClick={onReplayTour}
                className="chrome-surface-btn px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-[#5EA3B5]" />
                How it works
              </button>
            )}
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="chrome-pill-idle px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#5EA3B5]" />
              Privacy
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="chrome-surface-btn px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="chrome-pill-idle px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3.5 py-2 rounded-full text-xs font-bold border border-[#FF3B3B]/40 text-[#FF3B3B] hover:bg-[#FF3B3B]/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear All
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  setConfirmClear(false);
                  setMessage('Workspace cleared. Starting blank.');
                }}
                className="px-3.5 py-2 rounded-full text-xs font-bold bg-[#FF3B3B] text-[#010101] cursor-pointer"
              >
                Confirm Clear?
              </button>
            )}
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
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
            className="chrome-pill-active px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
          >
            Done
          </button>
        </div>

        {message && <p className="text-xs text-[#DBEAE5] mt-3">{message}</p>}
        {error && <p className="text-xs text-[#FF3B3B] mt-3">{error}</p>}
      </div>

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
};
