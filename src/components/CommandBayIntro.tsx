import React, { useCallback, useEffect, useRef, useState } from 'react';

interface CommandBayIntroProps {
  onComplete: () => void;
}

interface Particle {
  x: number;
  y: number;
  sx: number;
  sy: number;
  delay: number;
  r: number;
}

interface LayoutMetrics {
  w: number;
  h: number;
  titleSize: number;
  baySize: number;
  dotY: number;
  dotRadius: number;
  commandY: number;
  bayY: number;
  ringsY: number;
  ringRad: number;
}

const TOTAL_DURATION = 5.0; // seconds before handoff
const FADE_START = 4.35;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);

function readSafeInsets() {
  const style = getComputedStyle(document.documentElement);
  const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    top: px('--sat'),
    right: px('--sar'),
    bottom: px('--sab'),
    left: px('--sal'),
  };
}

function buildHalftoneCanvas(radius: number, maxAlpha: number): HTMLCanvasElement {
  const size = Math.ceil(radius * 2) + 4;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  const c = size / 2;
  ctx.fillStyle = '#f4f4f4';
  for (let j = -radius; j < radius; j += 11) {
    for (let i = -radius; i < radius; i += 11) {
      const k = 1 - Math.hypot(i, j) / radius;
      if (k > 0) {
        ctx.globalAlpha = maxAlpha * k;
        ctx.beginPath();
        ctx.arc(c + i, c + j, 2.8 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  return off;
}

export const CommandBayIntro: React.FC<CommandBayIntroProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const completedRef = useRef(false);
  const startMsRef = useRef<number | null>(null);
  const [exiting, setExiting] = useState(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 260);
  }, [onComplete]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      onComplete();
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      completedRef.current = true;
      onComplete();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      finishIntro();
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      finishIntro();
      return;
    }

    let raf = 0;
    let active = true;
    let dotoLoaded = false;
    let serifLoaded = false;
    let particles: Particle[] = [];
    let metrics: LayoutMetrics | null = null;
    let halftoneTR: HTMLCanvasElement | null = null;
    let halftoneBL: HTMLCanvasElement | null = null;
    let halftoneRadius = 0;

    const getTitleFont = (size: number) =>
      dotoLoaded
        ? `900 ${size}px "Doto", ui-monospace, monospace`
        : `900 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    const getBayFont = (size: number) =>
      serifLoaded
        ? `italic 400 ${size}px "Instrument Serif", Georgia, serif`
        : `italic 400 ${size}px Georgia, "Times New Roman", serif`;

    const setupScene = () => {
      try {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const safe = readSafeInsets();
        const availW = Math.max(240, w - safe.left - safe.right - 32);
        const availH = Math.max(240, h - safe.top - safe.bottom - 78);

        let titleSize = Math.max(26, Math.min(availW / 5.4, availH / 4.3, 126));

        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const g = off.getContext('2d');
        if (!g) throw new Error('Offscreen 2D context unavailable');

        g.font = getTitleFont(titleSize);
        const measuredW = g.measureText('COMMAND').width;
        if (measuredW > availW * 0.94 && measuredW > 0) {
          titleSize = titleSize * ((availW * 0.94) / measuredW);
        }

        let ringRad = Math.max(22, Math.min(availW / 8.5, availH / 7, 46));
        let baySize = titleSize * 0.86;
        let dotRadius = Math.max(3, Math.min(titleSize * 0.055, 5));

        let g1 = Math.max(10, titleSize * 0.22);
        let g2 = Math.max(4, titleSize * 0.08);
        let g3 = Math.max(16, titleSize * 0.34);

        const computeBlockH = () =>
          dotRadius * 2 +
          g1 +
          titleSize * 0.78 +
          g2 +
          baySize * 0.78 +
          g3 +
          ringRad * 2;

        const rawH = computeBlockH();
        if (rawH > availH) {
          const scale = availH / rawH;
          titleSize *= scale;
          baySize *= scale;
          dotRadius = Math.max(2.5, dotRadius * scale);
          ringRad = Math.max(18, ringRad * scale);
          g1 *= scale;
          g2 *= scale;
          g3 *= scale;
        }

        const blockH = computeBlockH();
        const centerRegionTop = safe.top + Math.max(12, (h - safe.top - safe.bottom - blockH) / 2);

        const dotY = centerRegionTop + dotRadius;
        const commandY = dotY + dotRadius + g1 + titleSize * 0.39;
        const bayY = commandY + titleSize * 0.39 + g2 + baySize * 0.39;
        const ringsY = bayY + baySize * 0.39 + g3 + ringRad;

        metrics = {
          w,
          h,
          titleSize,
          baySize,
          dotY,
          dotRadius,
          commandY,
          bayY,
          ringsY,
          ringRad,
        };

        // Sample COMMAND into dot-matrix particles
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#f4f4f4';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = getTitleFont(titleSize);
        g.fillText('COMMAND', w / 2, commandY);

        const data = g.getImageData(0, 0, w, h).data;
        const step = Math.max(3, Math.round(titleSize / 21));
        const nextParticles: Particle[] = [];
        const cx = w / 2;
        const cy = h / 2;

        for (let j = 0; j < h; j += step) {
          for (let i = 0; i < w; i += step) {
            if (data[(j * w + i) * 4 + 3] > 128) {
              const angle = Math.random() * Math.PI * 2;
              const dist = Math.max(w, h) * (0.28 + Math.random() * 0.52);
              nextParticles.push({
                x: i,
                y: j,
                sx: cx + Math.cos(angle) * dist,
                sy: cy + Math.sin(angle) * dist,
                delay: Math.random() * 0.45,
                r: Math.max(1.1, step * 0.36),
              });
            }
          }
        }
        particles = nextParticles;

        halftoneRadius = Math.min(w, h) * 0.44;
        halftoneTR = buildHalftoneCanvas(halftoneRadius, 0.4);
        halftoneBL = buildHalftoneCanvas(halftoneRadius, 0.28);
      } catch {
        finishIntro();
      }
    };

    const drawFrame = (t: number) => {
      if (!metrics) return;
      const m = metrics;
      const fadeOut = 1 - clamp01((t - FADE_START) / (TOTAL_DURATION - FADE_START));

      ctx.clearRect(0, 0, m.w, m.h);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, m.w, m.h);

      // Cached halftone corner blooms
      const htScale = easeOutCubic(t / 1.5);
      if (htScale > 0.02 && halftoneTR && halftoneBL) {
        ctx.save();
        ctx.globalAlpha = fadeOut;
        const rDraw = halftoneRadius * htScale;
        ctx.drawImage(halftoneTR, m.w - rDraw, -rDraw, rDraw * 2, rDraw * 2);
        ctx.drawImage(halftoneBL, -rDraw, m.h - rDraw, rDraw * 2, rDraw * 2);
        ctx.restore();
      }

      const zoom = 1 + Math.pow(clamp01((t - 4.2) / 0.8), 2) * 0.12;
      ctx.save();
      ctx.translate(m.w / 2, m.h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-m.w / 2, -m.h / 2);

      // Dot-matrix COMMAND particles
      ctx.fillStyle = '#f4f4f4';
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const k = easeOutCubic((t - p.delay) / 1.45);
        ctx.globalAlpha = fadeOut * (0.14 + 0.86 * k);
        const px = p.sx + (p.x - p.sx) * k;
        const py = p.sy + (p.y - p.sy) * k;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small red accent dot above COMMAND
      ctx.globalAlpha = fadeOut * easeOutCubic((t - 1.1) / 0.7);
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(m.w / 2, m.dotY, m.dotRadius, 0, Math.PI * 2);
      ctx.fill();

      // Italic "Bay"
      ctx.fillStyle = '#f4f4f4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = fadeOut * easeOutCubic((t - 1.5) / 0.8);
      ctx.font = getBayFont(m.baySize);
      ctx.fillText('Bay', m.w / 2, m.bayY);

      // Single pie chart filling 0% -> 100%, shifting from grey to yellow
      const k = easeOutCubic((t - 1.95) / 1.95);
      const cx = m.w / 2;
      const cy = m.ringsY;
      const pieOuter = m.ringRad;
      const pieInner = m.ringRad * 0.52;
      const midR = (pieOuter + pieInner) / 2;
      const bandWidth = pieOuter - pieInner;

      // Interpolate RGB from mist grey (143, 152, 158) -> vivid yellow (255, 210, 63)
      const rCol = Math.round(143 + (255 - 143) * k);
      const gCol = Math.round(152 + (210 - 152) * k);
      const bCol = Math.round(158 + (63 - 158) * k);
      const fillCol = `rgb(${rCol}, ${gCol}, ${bCol})`;

      // Neutral grey base ring
      const baseAlpha = fadeOut * clamp01((t - 1.8) / 0.45);
      ctx.globalAlpha = baseAlpha * 0.28;
      ctx.strokeStyle = '#8fa8ad';
      ctx.lineWidth = bandWidth;
      ctx.beginPath();
      ctx.arc(cx, cy, midR, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp inner & outer chrome borders
      ctx.globalAlpha = baseAlpha * 0.42;
      ctx.strokeStyle = 'rgba(219, 234, 229, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, pieOuter, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, pieInner, 0, Math.PI * 2);
      ctx.stroke();

      if (k > 0.005) {
        const endAngle = -Math.PI / 2 + Math.PI * 2 * k;
        // Soft outer glow pass intensifying toward yellow
        ctx.globalAlpha = fadeOut * (0.14 + 0.22 * k);
        ctx.strokeStyle = fillCol;
        ctx.lineWidth = bandWidth * 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, midR, -Math.PI / 2, endAngle);
        ctx.stroke();

        // Active filled pie sweep
        ctx.globalAlpha = fadeOut * 0.96;
        ctx.lineWidth = bandWidth;
        ctx.beginPath();
        ctx.arc(cx, cy, midR, -Math.PI / 2, endAngle);
        ctx.stroke();
      }

      // Live 0% -> 100% readout inside the ring
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = fillCol;
      ctx.font = getTitleFont(Math.max(11, Math.round(pieInner * 0.72)));
      ctx.fillText(`${Math.round(k * 100)}%`, cx, cy + 1);

      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      if (!active || completedRef.current) return;
      try {
        if (startMsRef.current === null) {
          startMsRef.current = now;
        }
        const elapsed = (now - startMsRef.current) / 1000;
        drawFrame(elapsed);
        if (elapsed < TOTAL_DURATION) {
          raf = window.requestAnimationFrame(tick);
        } else {
          finishIntro();
        }
      } catch {
        finishIntro();
      }
    };

    const handleResize = () => {
      if (!active || completedRef.current) return;
      setupScene();
      if (startMsRef.current !== null) {
        drawFrame((performance.now() - startMsRef.current) / 1000);
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    const fontLoadPromise = document.fonts
      ? Promise.all([
          document.fonts.load('900 48px "Doto"').then(() => {
            dotoLoaded = document.fonts.check('900 48px "Doto"');
          }),
          document.fonts.load('italic 400 48px "Instrument Serif"').then(() => {
            serifLoaded = document.fonts.check('italic 400 48px "Instrument Serif"');
          }),
        ]).catch(() => undefined)
      : Promise.resolve();

    Promise.race([
      fontLoadPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
    ]).then(() => {
      if (!active || completedRef.current) return;
      setupScene();
      raf = window.requestAnimationFrame(tick);
    });

    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [finishIntro, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-50 bg-black transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ height: '100dvh', width: '100vw', overflow: 'hidden' }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Command Bay opening animation"
        className="block w-full h-full"
      />
      <button
        type="button"
        onClick={finishIntro}
        aria-label="Skip intro"
        style={{
          right: 'calc(16px + env(safe-area-inset-right, 0px))',
          bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          minWidth: '64px',
          minHeight: '44px',
        }}
        className="fixed px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[#f4f4f4] border border-white/30 font-doto text-xs tracking-wider cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DBEAE5]"
      >
        SKIP
      </button>
    </div>
  );
};
