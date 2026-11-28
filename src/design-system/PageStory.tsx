import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { CountUp, Reveal } from './components';
import { MOTION_CONFIG, SURFACE, TYPE_SCALE } from './tokens';
import { useLiteMode } from '../context/LiteModeContext';

export interface HeroStatSpec {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  note?: string;
}

export interface PageHeroProps {
  id?: string;
  eyebrow: string;
  title: string;
  supportText: string;
  stat: HeroStatSpec;
  extraStats?: HeroStatSpec[];
  actions?: React.ReactNode;
  moreActions?: React.ReactNode;
  className?: string;
}

/**
 * Calm Minimalist Page Hero:
 * One big headline, plain-language support line, one primary stat card, one primary action,
 * and optional secondary actions tucked behind "More options".
 */
export const PageHero: React.FC<PageHeroProps> = ({
  id = 'overview',
  eyebrow,
  title,
  supportText,
  stat,
  extraStats,
  actions,
  moreActions,
  className = '',
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const allStats = extraStats && extraStats.length > 0 ? [stat, ...extraStats] : [stat];

  return (
    <section
      id={id}
      className={`scroll-mt-32 ${SURFACE.card} p-6 sm:p-8 lg:p-12 ${className}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className={TYPE_SCALE.kicker}>{eyebrow}</p>
          <h1 className={`${TYPE_SCALE.pageTitle} text-[#1E293B] dark:text-[#F1F5F3]`}>
            {title}
          </h1>
          <p className={`${TYPE_SCALE.body} max-w-2xl`}>{supportText}</p>
          {(actions || moreActions) && (
            <div className="pt-2 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {actions}
                {moreActions && (
                  <button
                    type="button"
                    aria-expanded={moreOpen}
                    onClick={() => setMoreOpen((prev) => !prev)}
                    className={SURFACE.outlineCta}
                  >
                    <span>More options</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        moreOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}
              </div>
              {moreActions && moreOpen && (
                <div className="pt-2 flex flex-wrap items-center gap-3 border-t border-[#E2E8E5] dark:border-[#263630]">
                  {moreActions}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          className={`lg:col-span-5 grid gap-4 ${
            allStats.length > 1 ? 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-1' : 'grid-cols-1'
          }`}
        >
          {allStats.map((item, idx) => (
            <div
              key={item.label}
              className={`rounded-2xl p-6 border ${
                idx === 0
                  ? 'bg-[#1B4332] dark:bg-[#14201C] border-[#1B4332] dark:border-[#263630] text-white'
                  : 'bg-[#EEF4F0] dark:bg-[#0F1714] border-[#E2E8E5] dark:border-[#263630] text-[#1E293B] dark:text-[#F1F5F3]'
              }`}
            >
              <p
                className={`text-sm font-semibold ${
                  idx === 0 ? 'text-white/80' : 'text-[#52635C] dark:text-[#94A39E]'
                }`}
              >
                {item.label}
              </p>
              <div
                className={`font-data tabular-nums font-bold mt-2 ${
                  allStats.length > 1 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
                } ${idx === 0 ? 'text-white' : 'text-[#1B4332] dark:text-[#40916C]'}`}
              >
                <CountUp
                  value={item.value}
                  prefix={item.prefix}
                  suffix={item.suffix}
                  decimals={item.decimals}
                  startFromZero
                />
              </div>
              {item.note && (
                <p
                  className={`text-sm mt-2 ${
                    idx === 0 ? 'text-white/80' : 'text-[#52635C] dark:text-[#94A39E]'
                  }`}
                >
                  {item.note}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export interface StoryChapterProps {
  id: string;
  label: string;
  title: string;
  copy: string;
  visual?: React.ReactNode;
  children?: React.ReactNode;
  reverse?: boolean;
  className?: string;
}

/**
 * Calm section wrapper with label, clear headline, concise plain-language copy,
 * optional visual, and body below on an 8px spacing grid.
 */
export const StoryChapter: React.FC<StoryChapterProps> = ({
  id,
  label,
  title,
  copy,
  visual,
  children,
  reverse = false,
  className = '',
}) => {
  return (
    <section id={id} className={`scroll-mt-32 space-y-8 ${className}`}>
      <Reveal>
        <div
          className={
            visual
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center'
              : 'max-w-3xl space-y-3'
          }
        >
          <div
            className={
              visual
                ? `lg:col-span-7 space-y-3 ${reverse ? 'lg:order-2' : ''}`
                : 'space-y-3'
            }
          >
            <p className={TYPE_SCALE.kicker}>{label}</p>
            <h2 className={`${TYPE_SCALE.sectionTitle} text-[#1E293B] dark:text-[#F1F5F3]`}>
              {title}
            </h2>
            <p className={`${TYPE_SCALE.body} max-w-2xl`}>{copy}</p>
          </div>

          {visual && (
            <div className={`lg:col-span-5 ${reverse ? 'lg:order-1' : ''}`}>{visual}</div>
          )}
        </div>
      </Reveal>

      {children && <div>{children}</div>}
    </section>
  );
};

export interface FaqItem {
  q: string;
  a: string;
}

export interface PageFaqAndCtaProps {
  faqId?: string;
  label?: string;
  title?: string;
  faqs: FaqItem[];
  cta: {
    kicker?: string;
    title: string;
    copy: string;
    buttonLabel: string;
    onAction: () => void;
    secondaryLabel?: string;
    onSecondaryAction?: () => void;
  };
}

/**
 * End-of-page accessible FAQ accordion + calm single-accent Final Call to Action card.
 */
export const PageFaqAndCta: React.FC<PageFaqAndCtaProps> = ({
  faqId = 'faq',
  label = 'Quick Answers',
  title = 'Frequently asked questions',
  faqs,
  cta,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const simpleFade = Boolean(prefersReduced || isLiteMode);

  return (
    <section id={faqId} className="scroll-mt-32 space-y-12">
      <Reveal className="space-y-6">
        <div className="space-y-2">
          <p className={TYPE_SCALE.kicker}>{label}</p>
          <h2 className={`${TYPE_SCALE.sectionTitle} text-[#1E293B] dark:text-[#F1F5F3]`}>
            {title}
          </h2>
        </div>

        <div className={`${SURFACE.card} divide-y divide-[#E2E8E5] dark:divide-[#263630]`}>
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full min-h-[56px] px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F7FAF8] dark:hover:bg-[#20302A]/50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]"
                >
                  <span className="font-semibold text-sm sm:text-base text-[#1E293B] dark:text-[#F1F5F3]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#52635C] dark:text-[#94A39E] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: simpleFade ? 0.12 : MOTION_CONFIG.duration.fast }}
                      className="px-6 pb-6 text-sm sm:text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="rounded-3xl bg-[#1B4332] dark:bg-[#14201C] border border-[#1B4332] dark:border-[#263630] p-8 sm:p-12 text-white flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-3 max-w-xl">
            {cta.kicker && (
              <p className="text-sm font-semibold text-[#95D5B2]">
                {cta.kicker}
              </p>
            )}
            <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {cta.title}
            </h3>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">{cta.copy}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            {cta.secondaryLabel && cta.onSecondaryAction && (
              <button
                type="button"
                onClick={cta.onSecondaryAction}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {cta.secondaryLabel}
              </button>
            )}
            <button
              type="button"
              onClick={cta.onAction}
              className="min-h-[44px] px-6 py-3 rounded-xl bg-white hover:bg-[#EEF4F0] text-[#1B4332] dark:bg-[#40916C] dark:hover:bg-[#52B788] dark:text-[#0F1714] font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>{cta.buttonLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Reveal>
    </section>
  );
};
