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
  eyebrowSize: number;
  dotY: number;
  dotRadius: number;
  eyebrowY: number;
  commandY: number;
  bayY: number;
  ringsY: number;
  ringRad: number;
  ringGap: number;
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

        let ringRad = Math.max(15, Math.min(availW / 12.2, availH / 8.8, 42));
        let baySize = titleSize * 0.86;
        let eyebrowSize = Math.max(10, Math.min(titleSize * 0.22, 18));
        let dotRadius = Math.max(3, Math.min(titleSize * 0.055, 5));

        let g1 = Math.max(8, titleSize * 0.16);
        let g2 = Math.max(9, titleSize * 0.22);
        let g3 = Math.max(4, titleSize * 0.08);
        let g4 = Math.max(12, titleSize * 0.28);

        const computeBlockH = () =>
          dotRadius * 2 +
          g1 +
          eyebrowSize +
          g2 +
          titleSize * 0.78 +
          g3 +
          baySize * 0.78 +
          g4 +
          ringRad * 2;

        const rawH = computeBlockH();
        if (rawH > availH) {
          const scale = availH / rawH;
          titleSize *= scale;
          baySize *= scale;
          eyebrowSize = Math.max(9, eyebrowSize * scale);
          dotRadius = Math.max(2.5, dotRadius * scale);
          ringRad = Math.max(13, ringRad * scale);
          g1 *= scale;
          g2 *= scale;
          g3 *= scale;
          g4 *= scale;
        }

        const blockH = computeBlockH();
        const centerRegionTop = safe.top + Math.max(12, (h - safe.top - safe.bottom - blockH) / 2);

        const dotY = centerRegionTop + dotRadius;
        const eyebrowY = dotY + dotRadius + g1 + eyebrowSize * 0.5;
        const commandY = eyebrowY + eyebrowSize * 0.5 + g2 + titleSize * 0.39;
        const bayY = commandY + titleSize * 0.39 + g3 + baySize * 0.39;
        const ringsY = bayY + baySize * 0.39 + g4 + ringRad;

        metrics = {
          w,
          h,
          titleSize,
          baySize,
          eyebrowSize,
          dotY,
          dotRadius,
          eyebrowY,
          commandY,
          bayY,
          ringsY,
          ringRad,
          ringGap: ringRad * 2.55,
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

      // Small red dot + "WELCOME TO"
      const eyebrowAlpha = fadeOut * easeOutCubic((t - 1.2) / 0.7);
      ctx.globalAlpha = eyebrowAlpha;
      ctx.fillStyle = '#ff3b3b';
      ctx.beginPath();
      ctx.arc(m.w / 2, m.dotY, m.dotRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f4f4f4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = getTitleFont(m.eyebrowSize);
      ctx.fillText('WELCOME TO', m.w / 2, m.eyebrowY);

      // Italic "Bay"
      ctx.globalAlpha = fadeOut * easeOutCubic((t - 1.65) / 0.8);
      ctx.font = getBayFont(m.baySize);
      ctx.fillText('Bay', m.w / 2, m.bayY);

      // Four dashboard telemetry rings (blue, yellow, white, white)
      const rings: [string, number][] = [
        ['#3d7bff', 0.65],
        ['#ffd23f', 0.45],
        ['#f4f4f4', 0.4],
        ['#f4f4f4', 0.3],
      ];
      for (let i = 0; i < rings.length; i++) {
        const [col, pct] = rings[i];
        const k = easeOutCubic((t - 2.15 - i * 0.16) / 1.15);
        const cx = m.w / 2 + (i - 1.5) * m.ringGap;
        const cy = m.ringsY;

        ctx.globalAlpha = fadeOut * clamp01(k * 3);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, m.ringRad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, m.ringRad * 0.6, 0, Math.PI * 2);
        ctx.stroke();

        const endAngle = -Math.PI / 2 + Math.PI * 2 * pct * k;
        // Soft wide glow pass (cheaper and smoother than shadowBlur on mobile)
        ctx.globalAlpha = fadeOut * 0.25 * clamp01(k * 2);
        ctx.strokeStyle = col;
        ctx.lineWidth = m.ringRad * 0.56;
        ctx.beginPath();
        ctx.arc(cx, cy, m.ringRad * 0.8, -Math.PI / 2, endAngle);
        ctx.stroke();

        // Crisp core arc
        ctx.globalAlpha = fadeOut * clamp01(k * 3);
        ctx.lineWidth = m.ringRad * 0.38;
        ctx.beginPath();
        ctx.arc(cx, cy, m.ringRad * 0.8, -Math.PI / 2, endAngle);
        ctx.stroke();
      }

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
