import React, { useEffect, useRef, useState } from 'react';

export interface ToastNotice {
  id: number;
  title: string;
  badge?: string;
}

/**
 * Miniature animated yellow ring + stroke-drawn checkmark matching CommandBayIntro.
 */
export const YellowTickBadge: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className="shrink-0 overflow-visible"
  >
    <circle
      cx="12"
      cy="12"
      r="9.5"
      stroke="rgba(143, 168, 173, 0.3)"
      strokeWidth="2.2"
    />
    <circle
      cx="12"
      cy="12"
      r="9.5"
      stroke="#FFD23F"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="60"
      strokeDashoffset="60"
      transform="rotate(-90 12 12)"
      className="anim-yellow-ring-fill"
      style={{ filter: 'drop-shadow(0 0 6px rgba(255, 210, 63, 0.65))' }}
    />
    <path
      d="M7.6 12.3 L10.6 15.3 L16.6 8.9"
      stroke="#FFD23F"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="16"
      strokeDashoffset="16"
      className="anim-yellow-check-draw"
      style={{ filter: 'drop-shadow(0 0 5px rgba(255, 210, 63, 0.8))' }}
    />
  </svg>
);

export const ActionToast: React.FC<{ toast: ToastNotice | null }> = ({ toast }) => {
  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 z-[60] pointer-events-none px-3 w-full max-w-sm flex justify-center"
      style={{ top: 'max(14px, env(safe-area-inset-top, 0px))' }}
    >
      <div className="glass-card anim-toast-in px-3.5 py-2.5 rounded-full flex items-center gap-2.5 border-[#FFD23F]/45 shadow-[0_12px_36px_rgba(0,0,0,0.72),0_0_20px_rgba(255,210,63,0.16)]">
        <YellowTickBadge size={22} />
        <span className="text-xs font-semibold text-[#DBEAE5] truncate max-w-[200px]">
          {toast.title}
        </span>
        {toast.badge && (
          <span className="font-doto text-[10px] px-2 py-0.5 rounded-full bg-[#FFD23F]/15 border border-[#FFD23F]/50 text-[#FFD23F] shrink-0">
            {toast.badge}
          </span>
        )}
      </div>
    </div>
  );
};

interface TaskCheckButtonProps {
  completed?: boolean;
  overdue?: boolean;
  size?: 'sm' | 'md';
  ariaLabel: string;
  onComplete: () => void;
}

/**
 * Interactive task circle that rotates 360deg and fills into a glowing yellow
 * checkmark ring (matching the intro animation) before triggering completion.
 */
export const TaskCheckButton: React.FC<TaskCheckButtonProps> = ({
  completed = false,
  overdue = false,
  size = 'sm',
  ariaLabel,
  onComplete,
}) => {
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (animating) return;

    if (completed) {
      onComplete();
      return;
    }

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      onComplete();
      return;
    }

    setAnimating(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setAnimating(false);
      onComplete();
    }, 520);
  };

  const dim = size === 'sm' ? 16 : 18;

  if (animating || completed) {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={ariaLabel}
        style={{ width: `${dim}px`, height: `${dim}px` }}
        className="shrink-0 relative flex items-center justify-center rounded-full cursor-pointer focus:outline-none"
      >
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 24 24"
          fill="none"
          className={`overflow-visible ${animating ? 'anim-circle-rotate-yellow' : ''}`}
        >
          <circle
            cx="12"
            cy="12"
            r="9.5"
            stroke="#FFD23F"
            strokeWidth="2.4"
            fill="rgba(255, 210, 63, 0.14)"
            style={{ filter: 'drop-shadow(0 0 6px rgba(255, 210, 63, 0.78))' }}
          />
          <path
            d="M7.4 12.2 L10.6 15.4 L16.8 8.8"
            stroke="#FFD23F"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="16"
            strokeDashoffset={animating ? undefined : 0}
            className={animating ? 'anim-yellow-check-draw' : ''}
            style={{ filter: 'drop-shadow(0 0 5px rgba(255, 210, 63, 0.9))' }}
          />
        </svg>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      style={{ width: `${dim}px`, height: `${dim}px` }}
      className={`rounded-full border-[1.5px] shrink-0 flex items-center justify-center transition-all duration-200 cursor-pointer hover:scale-110 active:scale-95 ${
        overdue
          ? 'border-[#FF3B3B] hover:bg-[#FF3B3B]/20'
          : 'border-[#DBEAE5]/85 hover:border-[#FFD23F] hover:bg-[#FFD23F]/15'
      }`}
    />
  );
};
