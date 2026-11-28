import React, { useEffect, useState } from 'react';
import { motion, useScroll, useSpring, useReducedMotion } from 'motion/react';
import { CountUp, Reveal } from '../design-system/components';
import { useLiteMode } from '../context/LiteModeContext';

/**
 * Top hairline scroll progress indicator inspired by flagship hardware launches.
 */
export const FlagshipScrollRail: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  if (prefersReduced || isLiteMode) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-[#1B4332] dark:bg-[#40916C] origin-left z-[60] pointer-events-none"
    />
  );
};

/**
 * UnfoldReveal: Delegates to the shared Reveal primitive.
 */
interface UnfoldRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

export const UnfoldReveal: React.FC<UnfoldRevealProps> = ({
  children,
  className = '',
  delay = 0,
}) => {
  return (
    <Reveal variant="scale" delay={delay} className={className}>
      {children}
    </Reveal>
  );
};

/**
 * AnimatedCounter: Delegates to the shared CountUp primitive.
 */
interface AnimatedCounterProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  locale?: boolean;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
  locale = true,
}) => {
  return (
    <CountUp
      value={value}
      decimals={decimals}
      prefix={prefix}
      suffix={suffix}
      className={className}
      locale={locale}
    />
  );
};

/**
 * SpotlightSpecCard: Mouse-tracked radial spotlight with expanding L-brackets.
 * Skips hover lift and radial effect in Lite mode or prefers-reduced-motion.
 */
interface SpotlightSpecCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const SpotlightSpecCard: React.FC<SpotlightSpecCardProps> = ({
  children,
  className = '',
  onClick,
}) => {
  const [hovered, setHovered] = useState(false);
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const staticMode = Boolean(prefersReduced || isLiteMode);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (staticMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.div
      onMouseEnter={() => !staticMode && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseMove={handleMouseMove}
      whileHover={staticMode ? undefined : { y: -4 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] transition-colors ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {!staticMode && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: hovered ? 1 : 0,
              background:
                'radial-gradient(380px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(27,67,50,0.08), transparent 50%)',
            }}
          />
          <motion.div
            aria-hidden="true"
            animate={hovered ? { opacity: 1, scale: 1 } : { opacity: 0.18, scale: 0.85 }}
            transition={{ duration: 0.22 }}
            className="absolute top-2.5 left-2.5 w-4 h-4 border-l-2 border-t-2 border-[#1B4332] dark:border-[#40916C] rounded-tl-sm origin-top-left pointer-events-none"
          />
          <motion.div
            aria-hidden="true"
            animate={hovered ? { opacity: 1, scale: 1 } : { opacity: 0.18, scale: 0.85 }}
            transition={{ duration: 0.22 }}
            className="absolute bottom-2.5 right-2.5 w-4 h-4 border-r-2 border-b-2 border-[#1B4332] dark:border-[#40916C] rounded-br-sm origin-bottom-right pointer-events-none"
          />
        </>
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
};

/**
 * FoldCompareSlider: Direct pointer/touch draggable split comparison slider.
 */
interface FoldCompareSliderProps {
  leftLabel: string;
  leftTitle: string;
  leftPoints: string[];
  rightLabel: string;
  rightTitle: string;
  rightPoints: string[];
}

export const FoldCompareSlider: React.FC<FoldCompareSliderProps> = ({
  leftLabel,
  leftTitle,
  leftPoints,
  rightLabel,
  rightTitle,
  rightPoints,
}) => {
  const [split, setSplit] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const isDraggingRef = React.useRef(false);
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const staticMode = Boolean(prefersReduced || isLiteMode);

  const updateSplitFromClientX = React.useCallback((clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.min(100, Math.max(0, Math.round(rawPct * 10) / 10));
    setSplit(clamped);
  }, []);

  useEffect(() => {
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      updateSplitFromClientX(e.clientX);
    };

    const stopDragging = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', stopDragging);
    window.addEventListener('pointercancel', stopDragging);
    window.addEventListener('blur', stopDragging);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', stopDragging);
      window.removeEventListener('pointercancel', stopDragging);
      window.removeEventListener('blur', stopDragging);
    };
  }, [updateSplitFromClientX]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsSnapping(false);
    isDraggingRef.current = true;
    setIsDragging(true);
    updateSplitFromClientX(e.clientX);
  };

  const snapTo = (pct: number) => {
    isDraggingRef.current = false;
    setIsDragging(false);
    setIsSnapping(!staticMode);
    setSplit(pct);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C]">
            Side-by-side comparison
          </p>
          <h3 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3]">
            Drag to compare rates and weighing
          </h3>
        </div>

        {/* Clickable quick-snap tabs */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] self-start sm:self-auto">
          {[
            { label: leftLabel.split(' ')[0], pct: 92 },
            { label: '50 / 50', pct: 50 },
            { label: rightLabel.split(' ')[0], pct: 8 },
          ].map((preset) => {
            const isClose = Math.abs(split - preset.pct) <= 10;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => snapTo(preset.pct)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  isClose
                    ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                    : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Directly Pointer-Draggable Comparison Canvas */}
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Compare traditional pickup and ReScrap"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        onDragStart={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            setIsSnapping(true);
            setSplit((s) => Math.max(0, Math.round(s - 5)));
          }
          if (e.key === 'ArrowRight') {
            setIsSnapping(true);
            setSplit((s) => Math.min(100, Math.round(s + 5)));
          }
        }}
        onPointerDown={handlePointerDown}
        className={`relative rounded-xl overflow-hidden border border-[#E2E8E5] dark:border-[#263630] min-h-[260px] select-none touch-none bg-[#EEF4F0] dark:bg-[#0F1714] focus-visible:outline-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C] ${
          isDragging ? 'cursor-grabbing' : 'cursor-ew-resize'
        }`}
      >
        {/* Right Underlay: ReScrap Standard */}
        <div className="p-6 sm:p-8 flex flex-col justify-between min-h-[260px] pointer-events-none select-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
              {rightLabel}
            </span>
            <span className="font-data text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
              0% hidden cuts
            </span>
          </div>
          <h4 className="font-display text-xl font-bold text-[#1E293B] dark:text-[#F1F5F3] mt-4">
            {rightTitle}
          </h4>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#1E293B] dark:text-[#F1F5F3]">
            {rightPoints.map((pt) => (
              <li key={pt} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#1B4332] dark:bg-[#40916C] shrink-0" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Left Clipped Overlay: Traditional Experience */}
        <div
          className="absolute inset-0 bg-[#FFFFFF] dark:bg-[#182420] p-6 sm:p-8 flex flex-col justify-between min-h-[260px] pointer-events-none select-none"
          style={{
            clipPath: `inset(0 ${100 - split}% 0 0)`,
            transition: isSnapping && !isDragging ? 'clip-path 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-[#52635C] dark:text-[#94A39E]">
              {leftLabel}
            </span>
            <span className="font-data text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
              Variable rates
            </span>
          </div>
          <h4 className="font-display text-xl font-bold text-[#52635C] dark:text-[#94A39E] mt-4">
            {leftTitle}
          </h4>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#52635C] dark:text-[#94A39E]">
            {leftPoints.map((pt) => (
              <li key={pt} className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#94A39E] shrink-0" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Vertical Split Line */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-0.5 bg-[#F59E0B] dark:bg-[#FBBF24] pointer-events-none"
          style={{
            left: `${split}%`,
            transition: isSnapping && !isDragging ? 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
          }}
        />

        {/* Centered Grab Handle */}
        <div
          aria-hidden="true"
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#F59E0B] dark:bg-[#FBBF24] text-[#111827] dark:text-[#0F1714] font-bold text-sm flex items-center justify-center shadow-lg border-2 border-white dark:border-[#0F1714] pointer-events-none"
          style={{
            left: `clamp(22px, ${split}%, calc(100% - 22px))`,
            transition: isSnapping && !isDragging ? 'left 0.2s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
          }}
        >
          ⇆
        </div>
      </div>

      {/* Tactile Range Scrubber */}
      <div className="flex items-center gap-4">
        <span className="text-sm font-medium text-[#52635C] dark:text-[#94A39E] whitespace-nowrap">
          {leftLabel}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={split}
          aria-label="Slide comparison position"
          onPointerDown={() => setIsSnapping(false)}
          onChange={(e) => {
            setIsSnapping(false);
            setSplit(Number(e.target.value));
          }}
          style={{
            background: `linear-gradient(to right, var(--brand-primary) 0%, var(--brand-primary) ${split}%, var(--border-subtle) ${split}%, var(--border-subtle) 100%)`,
          }}
          className="rescrap-slider touch-none"
        />
        <span className="text-sm font-semibold text-[#1B4332] dark:text-[#40916C] whitespace-nowrap">
          {rightLabel}
        </span>
      </div>
    </div>
  );
};

/**
 * FoldSpecTabs: Spring layoutId animated switcher across tabs and filters.
 */
interface FoldSpecTabsProps<T extends string> {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  layoutGroupId: string;
  className?: string;
}

export function FoldSpecTabs<T extends string>({
  options,
  value,
  onChange,
  layoutGroupId,
  className = '',
}: FoldSpecTabsProps<T>) {
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const staticMode = Boolean(prefersReduced || isLiteMode);

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EEF4F0] dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] ${className}`}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`relative min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              active
                ? 'text-white dark:text-[#0F1714]'
                : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
            }`}
          >
            {active &&
              (staticMode ? (
                <span className="absolute inset-0 rounded-lg bg-[#1B4332] dark:bg-[#40916C]" />
              ) : (
                <motion.span
                  layoutId={layoutGroupId}
                  transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-lg bg-[#1B4332] dark:bg-[#40916C]"
                />
              ))}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
