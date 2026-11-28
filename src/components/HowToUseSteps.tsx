import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { LucideIcon } from 'lucide-react';
import { useLiteMode } from '../context/LiteModeContext';
import { MOTION_CONFIG } from '../design-system/tokens';

export interface HowToStepItem {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  animationType?: 'pulse-scale' | 'float' | 'tilt';
}

interface HowToUseStepsProps {
  title?: string;
  subtitle?: string;
  steps: HowToStepItem[];
  onActionLabel?: string;
  onAction?: () => void;
}

/**
 * Interactive 3-step "How to use" visual guide with numbered steps and lightweight looping animations.
 * Animations pause cleanly when Lite mode or prefers-reduced-motion is active.
 */
export const HowToUseSteps: React.FC<HowToUseStepsProps> = ({
  title = 'How to use this tool',
  subtitle = 'Three quick steps from item check to doorstep pickup.',
  steps,
  onActionLabel = 'Start using tool',
  onAction,
}) => {
  const prefersReduced = useReducedMotion();
  const { isLiteMode } = useLiteMode();
  const staticMode = Boolean(prefersReduced || isLiteMode);

  const getLoopAnimate = (type?: HowToStepItem['animationType']) => {
    if (staticMode) return undefined;
    if (type === 'float') {
      return { y: [0, -4, 0] };
    }
    if (type === 'tilt') {
      return { rotate: [-5, 5, -5] };
    }
    return { scale: [1, 1.08, 1] };
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="font-display text-lg font-bold text-[#1E293B] dark:text-[#F1F5F3]">
          {title}
        </h3>
        <p className="text-xs sm:text-sm text-[#52635C] dark:text-[#94A39E]">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.number}
              initial={staticMode ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={staticMode ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={{
                duration: staticMode ? 0.15 : MOTION_CONFIG.duration.base,
                delay: staticMode ? 0 : idx * 0.08,
                ease: MOTION_CONFIG.ease,
              }}
              className="rounded-xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-data text-xs font-bold text-[#1B4332] dark:text-[#40916C]">
                  STEP {step.number}
                </span>
                <motion.div
                  animate={getLoopAnimate(step.animationType)}
                  transition={
                    staticMode
                      ? undefined
                      : {
                          repeat: Infinity,
                          duration: 2.4,
                          delay: idx * 0.3,
                          ease: 'easeInOut',
                        }
                  }
                  className="w-10 h-10 rounded-xl bg-[#EEF4F0] dark:bg-[#20302A] text-[#1B4332] dark:text-[#40916C] flex items-center justify-center"
                >
                  <Icon className="w-5 h-5" />
                </motion.div>
              </div>
              <div className="space-y-1">
                <h4 className="font-display font-bold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                  {step.title}
                </h4>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                  {step.description}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>

      {onAction && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onAction}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] dark:bg-[#FBBF24] dark:hover:bg-[#F59E0B] text-[#111827] dark:text-[#0F1714] font-semibold text-xs sm:text-sm cursor-pointer"
          >
            {onActionLabel}
          </button>
        </div>
      )}
    </div>
  );
};
