import React, { useEffect, useRef, useState } from 'react';

interface TelemetryRingProps {
  label: string;
  percent: number;
  accent: 'cryo' | 'synapse' | 'mist' | 'steel';
  size?: 'sm' | 'md' | 'lg';
}

const ACCENT_MAP: Record<TelemetryRingProps['accent'], { fill: string; glow: string }> = {
  cryo: { fill: '#5EA3B5', glow: 'rgba(94, 163, 181, 0.85)' },
  synapse: { fill: '#DBEAE5', glow: 'rgba(219, 234, 229, 0.78)' },
  mist: { fill: '#8FA8AD', glow: 'rgba(143, 168, 173, 0.72)' },
  steel: { fill: '#3D616D', glow: 'rgba(61, 97, 109, 0.9)' },
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularArc(cx: number, cy: number, rOuter: number, rInner: number, pct: number) {
  const clamped = Math.max(0, Math.min(99.9, pct));
  if (clamped <= 0) return '';
  const angle = (clamped / 100) * 360;
  const largeArc = angle > 180 ? 1 : 0;

  const startOuter = polarToCartesian(cx, cy, rOuter, 0);
  const endOuter = polarToCartesian(cx, cy, rOuter, angle);
  const startInner = polarToCartesian(cx, cy, rInner, angle);
  const endInner = polarToCartesian(cx, cy, rInner, 0);

  return [
    `M ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
    `L ${startInner.x.toFixed(2)} ${startInner.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${endInner.x.toFixed(2)} ${endInner.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const TelemetryRing: React.FC<TelemetryRingProps> = ({
  label,
  percent,
  accent,
  size = 'md',
}) => {
  const target = Math.max(0, Math.min(100, Math.round(percent)));
  const [animatedPct, setAnimatedPct] = useState(0);
  const [animating, setAnimating] = useState(false);
  const currentRef = useRef(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = target;
      setAnimatedPct(target);
      setAnimating(false);
      return;
    }

    const from = currentRef.current;
    if (Math.abs(target - from) < 0.05) {
      currentRef.current = target;
      setAnimatedPct(target);
      setAnimating(false);
      return;
    }

    setAnimating(true);
    const duration = Math.min(720, Math.max(360, Math.abs(target - from) * 9 + 260));
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Cubic-out glide for crisp aerospace gauge deceleration
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setAnimatedPct(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setAnimatedPct(target);
        setAnimating(false);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const roundedDisplay = Math.max(0, Math.min(100, Math.round(animatedPct)));
  const angle = (animatedPct / 100) * 360;
  const tip = polarToCartesian(60, 60, 55, angle);
  const palette = ACCENT_MAP[accent];

  const pxSize = size === 'sm' ? 72 : size === 'lg' ? 124 : 112;
  const gradId = `chrome-tip-${accent}-${label.replace(/\W+/g, '')}`;

  return (
    <div className="group flex flex-col items-center gap-1.5 select-none">
      <svg
        width={pxSize}
        height={pxSize}
        viewBox="0 0 120 120"
        role="img"
        aria-label={`${label} ${target} percent`}
        className="overflow-visible transition-transform duration-300 ease-out group-hover:scale-[1.04]"
        style={{
          transform: animating ? 'scale(1.03)' : undefined,
        }}
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#DBEAE5" />
            <stop offset="100%" stopColor="#3D616D" />
          </radialGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="55"
          fill="none"
          stroke="#8FA8AD"
          strokeOpacity={animating ? 0.68 : 0.45}
          strokeDasharray="0.7 4.2"
          strokeLinecap="round"
        />
        {animatedPct >= 99.6 ? (
          <path
            d="M60 14A46 46 0 1 1 59.99 14ZM60 32A28 28 0 1 0 60.01 32Z"
            fill={palette.fill}
            fillOpacity="0.9"
            fillRule="evenodd"
            style={{
              filter: `drop-shadow(0 0 ${animating ? '13px' : '8px'} ${palette.glow})`,
            }}
          />
        ) : animatedPct > 0.2 ? (
          <path
            d={describeAnnularArc(60, 60, 46, 28, animatedPct)}
            fill={palette.fill}
            fillOpacity="0.9"
            style={{
              filter: `drop-shadow(0 0 ${animating ? '13px' : '8px'} ${palette.glow})`,
            }}
          />
        ) : null}
        <g fill="none" stroke="#DBEAE5" strokeOpacity="0.45" strokeWidth="0.75">
          <circle cx="60" cy="60" r="46" />
          <circle cx="60" cy="60" r="28" />
        </g>
        <circle
          cx={tip.x}
          cy={tip.y}
          r={animating ? 4.3 : 3.8}
          fill={`url(#${gradId})`}
          stroke="#010101"
          strokeWidth="0.6"
          style={{
            filter: animating ? `drop-shadow(0 0 6px ${palette.glow})` : undefined,
          }}
        />
        <text
          x="60"
          y="65"
          textAnchor="middle"
          fill="#DBEAE5"
          className="font-doto"
          style={{ fontSize: '16px', fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}
        >
          {roundedDisplay}%
        </text>
      </svg>
      <div className="text-[11px] sm:text-xs font-bold tracking-tight text-[#DBEAE5] text-center">
        {label}
      </div>
    </div>
  );
};

export const ChromeEmblem: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="norvex-chrome" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="28%" stopColor="#DBEAE5" />
        <stop offset="56%" stopColor="#3D616D" />
        <stop offset="82%" stopColor="#8FA8AD" />
        <stop offset="100%" stopColor="#DBEAE5" />
      </linearGradient>
      <radialGradient id="norvex-core-node" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="45%" stopColor="#5EA3B5" />
        <stop offset="100%" stopColor="#162329" />
      </radialGradient>
    </defs>
    {/* Continuous double-track liquid-chrome Command Bay C-shell */}
    <path
      d="M 37.75 11.62 A 18.5 18.5 0 1 0 37.75 36.38 A 2.75 2.75 0 0 0 33.66 32.70 A 13 13 0 1 1 33.66 15.30 A 2.75 2.75 0 0 0 37.75 11.62 Z"
      fill="none"
      stroke="url(#norvex-chrome)"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Inner dashboard telemetry progress arc */}
    <path
      d="M 28.4 17.6 A 7.8 7.8 0 1 0 29.8 29.2"
      fill="none"
      stroke="url(#norvex-chrome)"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    {/* Glowing cryo-teal & chrome orbital node at the bay opening */}
    <circle
      cx="33.5"
      cy="24"
      r="3.1"
      fill="url(#norvex-core-node)"
      stroke="#DBEAE5"
      strokeWidth="0.55"
    />
  </svg>
);

interface WeekColumn {
  label: string;
  date: string;
  count: number;
  filled: number;
  isToday: boolean;
}

export const WeekDotMatrix: React.FC<{ columns: WeekColumn[] }> = ({ columns }) => (
  <div className="flex justify-center gap-3 sm:gap-3.5">
    {columns.map((col) => {
      const dots = Array.from({ length: 6 }, (_, idx) => {
        // Fill from bottom up (index 5 is bottom)
        const levelFromBottom = 6 - idx;
        return levelFromBottom <= col.filled;
      });
      return (
        <div key={col.date} className="flex flex-col items-center gap-1.5" title={`${col.date}: ${col.count} completed`}>
          {dots.map((active, i) => (
            <span
              key={i}
              className="w-2.5 h-2.5 rounded-full transition-all"
              style={{
                background: active
                  ? 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #DBEAE5 55%, #8FA8AD 100%)'
                  : 'rgba(143, 168, 173, 0.16)',
                boxShadow: active ? '0 0 8px rgba(219, 234, 229, 0.35)' : 'none',
              }}
            />
          ))}
          <span
            className={`font-doto text-xs mt-0.5 ${
              col.isToday ? 'text-[#DBEAE5] underline decoration-[#5EA3B5] underline-offset-4' : 'text-[#8FA8AD]'
            }`}
          >
            {col.label}
          </span>
        </div>
      );
    })}
  </div>
);
