import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'motion/react';
import { useLiteMode } from '../context/LiteModeContext';
import { MOTION_CONFIG, TYPE_SCALE } from './tokens';

export interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: 'fade-up' | 'fade' | 'scale';
}

/**
 * Shared scroll-reveal primitive using compositor-only transform & opacity (< 600ms, once).
 * Simplifies to an instant fade when prefers-reduced-motion or Lite mode is active.
 */
export const Reveal: React.FC<RevealProps> = ({
  children,
  className = '',
  delay = 0,
  variant = 'fade-up',
}) => {
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const simpleFadeOnly = Boolean(prefersReduced || isLiteMode);

  const initial = simpleFadeOnly
    ? { opacity: 0 }
    : variant === 'fade'
    ? { opacity: 0 }
    : variant === 'scale'
    ? { opacity: 0, y: 12, scale: 0.98 }
    : { opacity: 0, y: 14 };

  const visible = simpleFadeOnly
    ? { opacity: 1 }
    : variant === 'fade'
    ? { opacity: 1 }
    : variant === 'scale'
    ? { opacity: 1, y: 0, scale: 1 }
    : { opacity: 1, y: 0 };

  return (
    <motion.div
      initial={initial}
      whileInView={visible}
      viewport={MOTION_CONFIG.viewport}
      transition={{
        duration: simpleFadeOnly ? MOTION_CONFIG.duration.fast : MOTION_CONFIG.duration.base,
        delay: simpleFadeOnly ? 0 : Math.min(delay, 0.2),
        ease: MOTION_CONFIG.ease,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export interface CountUpProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  locale?: boolean;
  startFromZero?: boolean;
}

/**
 * Scroll-triggered count-up stat component with tabular numerals (< 600ms).
 * Renders immediately in Lite mode or prefers-reduced-motion.
 */
export const CountUp: React.FC<CountUpProps> = ({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className = '',
  locale = true,
  startFromZero = false,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const skipAnimation = Boolean(prefersReduced || isLiteMode);

  const [display, setDisplay] = useState<number>(() =>
    skipAnimation ? value : startFromZero ? 0 : value
  );
  const currentRef = useRef<number>(skipAnimation ? value : startFromZero ? 0 : value);

  useEffect(() => {
    if (skipAnimation) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }
    if (!inView) return;

    const fromValue = currentRef.current;
    const controls = animate(fromValue, value, {
      duration: MOTION_CONFIG.duration.slow,
      ease: MOTION_CONFIG.ease,
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, inView, skipAnimation]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : locale
      ? Math.round(display).toLocaleString('en-IN')
      : String(Math.round(display));

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

export interface StickyChapterItem {
  id: string;
  label: string;
}

export interface StickyChapterNavProps {
  chapters: StickyChapterItem[];
  className?: string;
  ariaLabel?: string;
}

/**
 * Slim sticky mini-nav used on Home and Impact story pages.
 */
export const StickyChapterNav: React.FC<StickyChapterNavProps> = ({
  chapters,
  className = '',
  ariaLabel = 'Page sections',
}) => {
  const [activeId, setActiveId] = useState<string>(chapters[0]?.id || '');

  useEffect(() => {
    if (chapters.length === 0) return;

    const elements = chapters
      .map((c) => document.getElementById(c.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-25% 0px -60% 0px',
        threshold: 0.05,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [chapters]);

  const scrollToChapter = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveId(id);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav
      aria-label={ariaLabel}
      className={`sticky top-12 lg:top-16 z-30 bg-[#F7FAF8]/95 dark:bg-[#0F1714]/95 backdrop-blur-md border-b border-[#E2E8E5] dark:border-[#263630] ${className}`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-center sm:justify-start gap-2 overflow-x-auto no-scrollbar py-1.5">
        {chapters.map((chapter) => {
          const isActive = activeId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => scrollToChapter(chapter.id)}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C] ${
                isActive
                  ? 'bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714]'
                  : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3] hover:bg-[#EEF4F0] dark:hover:bg-[#182420]'
              }`}
            >
              {chapter.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export interface SectionHeaderProps {
  label?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  as?: 'h1' | 'h2' | 'h3';
  action?: React.ReactNode;
  className?: string;
}

/**
 * Reusable section header with clear, compact hierarchy.
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  label,
  title,
  description,
  align = 'left',
  as = 'h2',
  action,
  className = '',
}) => {
  const HeadingTag = as;
  const isCentered = align === 'center';

  return (
    <div
      className={`flex flex-col ${
        isCentered
          ? 'items-center text-center max-w-2xl mx-auto'
          : 'md:flex-row md:items-end md:justify-between'
      } gap-3 ${className}`}
    >
      <div className="space-y-1 max-w-2xl">
        {label && <p className={TYPE_SCALE.kicker}>{label}</p>}
        <HeadingTag
          className={`${as === 'h1' ? TYPE_SCALE.pageTitle : TYPE_SCALE.sectionTitle} text-[#1E293B] dark:text-[#F1F5F3]`}
        >
          {title}
        </HeadingTag>
        {description && <p className={TYPE_SCALE.body}>{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
