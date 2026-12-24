import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface GlassNavItem<T extends string> {
  id: T;
  label: string;
}

interface SlidingGlassNavProps<T extends string> {
  items: readonly GlassNavItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  size?: 'md' | 'sm';
  fullWidth?: boolean;
  className?: string;
  dataTour?: string;
}

/**
 * Frosted liquid-glass capsule navigation bar with a hardware-accelerated
 * gliding chrome pill indicator that measures its active tab cleanly.
 */
export function SlidingGlassNav<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  className = '',
  dataTour,
}: SlidingGlassNavProps<T>) {
  const dockRef = useRef<HTMLElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [slider, setSlider] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const dock = dockRef.current;
    const btn = btnRefs.current[activeId];
    if (!dock || !btn) {
      setSlider((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const left = btn.offsetLeft;
    const width = btn.offsetWidth;
    if (width <= 0) return;
    setSlider({ left, width, ready: true });
  }, [activeId]);

  useLayoutEffect(() => {
    measure();
    const dock = dockRef.current;
    if (!dock) return;

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(dock);
    window.addEventListener('resize', measure);
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) measure();
    });

    return () => {
      cancelled = true;
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, items]);

  const padClass =
    size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2 text-xs';

  return (
    <nav
      ref={dockRef}
      data-tour={dataTour}
      aria-label={ariaLabel}
      className={`glass-nav-dock ${fullWidth ? 'w-full flex' : ''} ${className}`}
    >
      <span
        aria-hidden="true"
        className="glass-nav-slider"
        style={{
          width: `${slider.width}px`,
          transform: `translate3d(${slider.left}px, 0, 0)`,
          opacity: slider.ready ? 1 : 0,
        }}
      />
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onChange(item.id)}
            className={`glass-nav-tab font-bold whitespace-nowrap cursor-pointer ${padClass} ${
              fullWidth ? 'flex-1 text-center' : ''
            } ${
              active
                ? 'text-[#010101]'
                : 'text-[#8FA8AD] hover:text-[#DBEAE5]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
