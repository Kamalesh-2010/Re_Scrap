/**
 * ReScrap Shared Design System Tokens
 * Clean 60-30-10 color hierarchy for daytime clarity and evening dark mode.
 */

export const COLORS = {
  light: {
    canvas: '#F7FAF8',
    surface: '#FFFFFF',
    subtle: '#EEF4F0',
    border: '#E2E8E5',
    brand: '#1B4332',
    brandHover: '#143326',
    cash: '#F59E0B',
    cashHover: '#D97706',
    cashInk: '#111827',
    text: '#1E293B',
    muted: '#52635C',
    success: '#16A34A',
    pending: '#D97706',
    error: '#DC2626',
  },
  dark: {
    canvas: '#0F1714',
    surface: '#182420',
    subtle: '#20302A',
    border: '#263630',
    brand: '#40916C',
    brandHover: '#52B788',
    cash: '#FBBF24',
    cashHover: '#F59E0B',
    cashInk: '#0F1714',
    text: '#F1F5F3',
    muted: '#94A39E',
    success: '#4ADE80',
    pending: '#FBBF24',
    error: '#F87171',
  },
} as const;

export const TYPE_SCALE = {
  heroTitle: 'font-display font-bold tracking-tight leading-[1.08] text-balance',
  pageTitle: 'font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance leading-[1.1]',
  sectionTitle: 'font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance leading-tight',
  cardTitle: 'font-display text-lg sm:text-xl font-bold tracking-tight',
  kicker: 'text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]',
  body: 'text-sm sm:text-base text-[#52635C] dark:text-[#94A39E] leading-relaxed',
  meta: 'text-xs text-[#52635C] dark:text-[#94A39E]',
  stat: 'font-data tabular-nums font-bold',
} as const;

export const SPACING = {
  pageContainer: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
  sectionY: 'py-14 sm:py-20',
  cardPadding: 'p-5 sm:p-6',
} as const;

export const RADII = {
  control: 'rounded-xl',
  card: 'rounded-2xl',
  pill: 'rounded-full',
} as const;

export const SHADOWS = {
  card: 'shadow-sm',
  elevated: 'shadow-lg shadow-[#0F1714]/8 dark:shadow-black/30',
  stickyNav: 'shadow-md shadow-[#0F1714]/8 dark:shadow-black/35',
} as const;

export const SURFACE = {
  card: 'rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630]',
  subtle: 'rounded-2xl bg-[#EEF4F0] dark:bg-[#20302A] border border-[#E2E8E5] dark:border-[#263630]',
  interactiveCard:
    'rounded-2xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] transition-colors',
  primaryCta:
    'min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] dark:text-[#0F1714] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]',
  secondaryCta:
    'min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:hover:bg-[#52B788] dark:text-[#0F1714] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]',
  outlineCta:
    'min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] text-[#1E293B] dark:text-[#F1F5F3] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4332] dark:focus-visible:outline-[#40916C]',
} as const;

export const MOTION_CONFIG = {
  duration: {
    fast: 0.16,
    base: 0.36,
    slow: 0.52,
  },
  ease: [0.16, 1, 0.3, 1] as const,
  spring: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 30,
  },
  viewport: {
    once: true,
    amount: 0.15,
  },
} as const;
