import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react';
import type { NavView } from '../types/tracker';

export interface TourStep {
  id: string;
  view: NavView;
  mobileHomeTab?: 'tasks' | 'goals' | 'to_buy' | 'skills';
  selector: string;
  badge: string;
  title: string;
  body: React.ReactNode;
  uiRef: string;
}

export const COMMAND_BAY_TOUR_STEPS: TourStep[] = [
  {
    id: 'navigation',
    view: 'home',
    selector: '[data-tour="nav-bar"]',
    badge: 'STEP 01 · NAVIGATION',
    title: 'Sliding Liquid-Glass Bar',
    uiRef: 'Highlighted: Navigation Bar (Home · Tasks · Goals · To-buy · Skills · Journal · Archive)',
    body: (
      <>
        Use this frosted chrome bar to glide smoothly between views — the dashboard, detailed{' '}
        <strong className="text-[#DBEAE5]">Tasks / Goals / To-buy / Skills</strong> pages, your{' '}
        <strong className="text-[#DBEAE5]">Journal</strong>, and <strong className="text-[#DBEAE5]">Archive</strong>.
      </>
    ),
  },
  {
    id: 'rings',
    view: 'home',
    selector: '[data-tour="telemetry-rings"]',
    badge: 'STEP 02 · LIVE METRICS',
    title: 'Animated Rings & This Week',
    uiRef: 'Highlighted: 4 Progress Rings & THIS WEEK Matrix',
    body: (
      <>
        Your four chrome gauges (<strong className="text-[#DBEAE5]">Tasks</strong>,{' '}
        <strong className="text-[#DBEAE5]">Goals</strong>,{' '}
        <strong className="text-[#DBEAE5]">To-buy saved</strong>, and{' '}
        <strong className="text-[#DBEAE5]">Skills</strong>) sweep automatically as you progress.{' '}
        <strong className="text-[#DBEAE5]">THIS WEEK</strong> tracks your daily completion dots Mon–Sun.
      </>
    ),
  },
  {
    id: 'add',
    view: 'home',
    selector: '[data-tour="add-btn"]',
    badge: 'STEP 03 · CREATE ANYTHING',
    title: 'One "+ Add" Button',
    uiRef: 'Highlighted: + Add Button',
    body: (
      <>
        Start everything from <strong className="text-[#FF6B63]">+ Add</strong>. Pick{' '}
        <strong className="text-[#DBEAE5]">Task</strong>, <strong className="text-[#DBEAE5]">Goal</strong>,{' '}
        <strong className="text-[#DBEAE5]">To-buy</strong>, or <strong className="text-[#DBEAE5]">Skill</strong>, set a
        calendar date &amp; time or repeat cycle, and tap <strong className="text-[#DBEAE5]">Save</strong>.
      </>
    ),
  },
  {
    id: 'tasks',
    view: 'home',
    mobileHomeTab: 'tasks',
    selector: '[data-tour="tasks-card"]',
    badge: 'STEP 04 · DAILY FLOW',
    title: 'Tasks, Repeating Chores & Overdue',
    uiRef: 'Highlighted: TASKS Panel & Circle Tick',
    body: (
      <>
        Tap the circle next to a task to tick it off: normal tasks move to{' '}
        <strong className="text-[#DBEAE5]">Archive</strong>, repeating chores jump to their next cycle, and
        unfinished overdue items turn <strong className="text-[#FF3B3B]">red</strong>.
      </>
    ),
  },
  {
    id: 'goals',
    view: 'goals',
    selector: '[data-tour="goals-tour"]',
    badge: 'STEP 05 · MILESTONES',
    title: 'Goals & Skills Move by Steps',
    uiRef: 'Highlighted: GOALS / SKILLS Page (+ Step & Checklists)',
    body: (
      <>
        Notice the glass nav slid to <strong className="text-[#DBEAE5]">Goals</strong>! Add steps inside any Goal or{' '}
        <strong className="text-[#DBEAE5]">Skills</strong> card using <strong className="text-[#DBEAE5]">+ Step</strong>,
        then tick steps off to move its dot bar and ring forward.
      </>
    ),
  },
  {
    id: 'to_buy',
    view: 'to_buy',
    selector: '[data-tour="tobuy-tour"]',
    badge: 'STEP 06 · SAVINGS',
    title: 'To-buy Wishlist & Bought',
    uiRef: 'Highlighted: TO-BUY Page (+500 / Set / Bought)',
    body: (
      <>
        Track savings toward things you want using <strong className="text-[#DBEAE5]">+₹500</strong> or open any item to{' '}
        <strong className="text-[#DBEAE5]">Set</strong> an exact saved amount. Tap{' '}
        <strong className="text-[#DBEAE5]">Bought</strong> when purchased to archive it.
      </>
    ),
  },
  {
    id: 'journal',
    view: 'journal',
    selector: '[data-tour="journal-tour"]',
    badge: 'STEP 07 · REFLECTION',
    title: 'Autosaved Daily Journal & Archive',
    uiRef: 'Highlighted: JOURNAL Page (Mood 1–5 & FINISHED ON TODAY)',
    body: (
      <>
        Pick Mood <strong className="text-[#DBEAE5]">1–5</strong> and write your day — notes autosave continuously, and{' '}
        <strong className="text-[#DBEAE5]">FINISHED ON TODAY</strong> lists everything you completed. Archived items stay
        restorable in <strong className="text-[#DBEAE5]">Archive</strong>.
      </>
    ),
  },
  {
    id: 'sync',
    view: 'home',
    selector: '[data-tour="sync-btn"]',
    badge: 'STEP 08 · SYNC & GUIDE',
    title: 'Cross-Device Sync & Replay Anytime',
    uiRef: 'Highlighted: Cloud Sync Button & ? Guide Button',
    body: (
      <>
        Your workspace works offline and syncs automatically to your private{' '}
        <strong className="text-[#DBEAE5]">Email OTP</strong> account across Laptop, iPad, and Phone. Tap the{' '}
        <strong className="text-[#DBEAE5]">Cloud icon</strong> for groups &amp; backups, or{' '}
        <strong className="text-[#DBEAE5]">?</strong> anytime to replay this tour.
      </>
    ),
  },
];

interface GuidedTourProps {
  open: boolean;
  onNavigateView: (view: NavView, mobileHomeTab?: 'tasks' | 'goals' | 'to_buy' | 'skills') => void;
  onClose: () => void;
}

interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return el;
    }
  }
  return null;
}

export const GuidedTour: React.FC<GuidedTourProps> = ({ open, onNavigateView, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<BoxRect | null>(null);
  const [finishing, setFinishing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const maskId = useId();
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({ w: 380, h: 250 });
  const finishTimerRef = useRef<number | null>(null);

  const step = COMMAND_BAY_TOUR_STEPS[stepIndex] ?? COMMAND_BAY_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === COMMAND_BAY_TOUR_STEPS.length - 1;

  // Reset step to 0 whenever opened
  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setFinishing(false);
    }
    return () => {
      if (finishTimerRef.current) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };
  }, [open]);

  // Navigate the live workspace view so the sliding glass nav visibly animates
  useLayoutEffect(() => {
    if (!open) return;
    onNavigateView(step.view, step.mobileHomeTab);
  }, [open, step, onNavigateView]);

  const measureTarget = useCallback(() => {
    if (!open) return;
    const el = findVisibleTarget(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    setTargetRect({
      left: Math.max(4, r.left - pad),
      top: Math.max(4, r.top - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [open, step.selector]);

  useEffect(() => {
    if (!open) return;
    const scrollIfNeeded = () => {
      const el = findVisibleTarget(step.selector);
      if (!el) return;
      const style = window.getComputedStyle(el);
      if (style.position !== 'fixed') {
        const r = el.getBoundingClientRect();
        if (r.top < 12 || r.bottom > window.innerHeight - 12) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    };

    const raf1 = requestAnimationFrame(() => {
      scrollIfNeeded();
      measureTarget();
    });
    const t1 = window.setTimeout(measureTarget, 90);
    const t2 = window.setTimeout(measureTarget, 320);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      cancelAnimationFrame(raf1);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, step.selector, stepIndex, measureTarget]);

  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      setCardSize({ w: r.width, h: r.height });
    }
  }, [open, stepIndex]);

  const handleFinish = useCallback(() => {
    if (finishTimerRef.current) return;
    setFinishing(true);
    onNavigateView('home', 'tasks');
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      onClose();
    }, 260);
  }, [onClose, onNavigateView]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onNavigateView('home', 'tasks');
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) handleFinish();
        else setStepIndex((i) => Math.min(COMMAND_BAY_TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!isFirst) setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isFirst, isLast, handleFinish, onClose, onNavigateView]);

  if (!open) return null;

  // Smart card placement that never clips or hides the highlighted element
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(400, vw - 24);
  const gap = 14;

  let cardTop = Math.max(16, (vh - cardSize.h) / 2);
  let cardLeft = Math.max(12, (vw - cardWidth) / 2);

  if (targetRect) {
    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = vw - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    if (spaceBelow >= cardSize.h + gap + 12) {
      cardTop = targetRect.top + targetRect.height + gap;
      const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
      cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, desiredLeft));
    } else if (spaceAbove >= cardSize.h + gap + 12) {
      cardTop = targetRect.top - cardSize.h - gap;
      const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
      cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, desiredLeft));
    } else if (spaceRight >= cardWidth + gap + 12) {
      cardLeft = targetRect.left + targetRect.width + gap;
      cardTop = Math.max(12, Math.min(vh - cardSize.h - 12, targetRect.top));
    } else if (spaceLeft >= cardWidth + gap + 12) {
      cardLeft = targetRect.left - cardWidth - gap;
      cardTop = Math.max(12, Math.min(vh - cardSize.h - 12, targetRect.top));
    } else {
      cardTop = spaceBelow >= spaceAbove
        ? Math.max(12, vh - cardSize.h - 14)
        : 14;
      const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
      cardLeft = Math.max(12, Math.min(vw - cardWidth - 12, desiredLeft));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="COMMAND Bay interactive walkthrough"
    >
      {/* Dimmed spotlight cutout overlay */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        aria-hidden="true"
        onClick={() => {
          onNavigateView('home', 'tasks');
          onClose();
        }}
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={18}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(1, 1, 1, 0.72)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Gliding Liquid-Chrome Highlight Ring around the active UI item */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="tour-spotlight-ring"
          style={{
            left: `${targetRect.left}px`,
            top: `${targetRect.top}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
          }}
        />
      )}

      {/* Floating Frosted Coachmark Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className="glass-card anim-modal fixed p-4 sm:p-5 space-y-3.5 transition-[top,left] duration-300 ease-out"
        style={{
          width: `${cardWidth}px`,
          left: `${cardLeft}px`,
          top: `${cardTop}px`,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3D616D]/35 border border-[#8FA8AD]/30 text-[10px] font-doto text-[#DBEAE5]">
            <Compass className="w-3 h-3 text-[#5EA3B5]" />
            {step.badge}
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigateView('home', 'tasks');
              onClose();
            }}
            className="chrome-pill-idle px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" />
            Skip
          </button>
        </div>

        <div key={step.id} className="anim-view-in space-y-2">
          <h3 className="font-doto text-lg text-[#DBEAE5] m-0">{step.title}</h3>
          <div className="text-[11px] text-[#5EA3B5] font-semibold bg-[#010101]/55 border border-[#5EA3B5]/30 rounded-lg px-2.5 py-1.5">
            {step.uiRef}
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-[#8FA8AD] m-0">
            {step.body}
          </p>
        </div>

        {/* Clickable step dots */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Walkthrough steps">
            {COMMAND_BAY_TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === stepIndex
                    ? 'w-5 bg-[#DBEAE5] shadow-[0_0_8px_rgba(219,234,229,0.65)]'
                    : idx < stepIndex
                      ? 'w-2 bg-[#5EA3B5]'
                      : 'w-2 bg-[#8FA8AD]/35 hover:bg-[#8FA8AD]/65'
                }`}
              />
            ))}
          </div>
          <span className="font-doto text-[11px] text-[#8FA8AD] tabular-nums">
            {String(stepIndex + 1).padStart(2, '0')} / {String(COMMAND_BAY_TOUR_STEPS.length).padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#8FA8AD]/20">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="chrome-pill-idle px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={handleFinish}
              className={`chrome-add-btn px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                finishing ? 'btn-saved-flash' : ''
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              {finishing ? 'Ready!' : 'Got it · Start'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(COMMAND_BAY_TOUR_STEPS.length - 1, i + 1))}
              className="chrome-pill-active px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
