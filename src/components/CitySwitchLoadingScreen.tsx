import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { MapPin, Truck, TrendingUp } from 'lucide-react';
import { CityProfile } from '../types';
import { useLiteMode } from '../context/LiteModeContext';

interface CitySwitchLoadingScreenProps {
  isOpen: boolean;
  targetCity: CityProfile;
  onComplete?: () => void;
  reason?: 'switch' | 'detect' | 'default';
}

export const CitySwitchLoadingScreen: React.FC<CitySwitchLoadingScreenProps> = ({
  isOpen,
  targetCity,
  onComplete,
  reason = 'switch',
}) => {
  const [progress, setProgress] = useState(15);
  const [activeStep, setActiveStep] = useState(0);
  const { isLiteMode } = useLiteMode();
  const prefersReduced = useReducedMotion();
  const staticMode = Boolean(isLiteMode || prefersReduced);

  const steps = [
    {
      title: `Connecting to ${targetCity.name} EV Recycling Hub`,
      desc: `${targetCity.activeCollectors} verified collectors active`,
    },
    {
      title: 'Loading city rate card',
      desc: `${targetCity.mandiHubName} (Index ${targetCity.baseIndex.toFixed(2)}x)`,
    },
    {
      title: 'Syncing doorstep slot grid',
      desc: `Executive: ${targetCity.defaultCollector.name}`,
    },
    {
      title: 'Ready for pickup',
      desc: `${targetCity.name} rates active`,
    },
  ];

  useEffect(() => {
    if (!isOpen) {
      setProgress(15);
      setActiveStep(0);
      return;
    }

    if (staticMode) {
      setProgress(100);
      setActiveStep(3);
      const tQuick = setTimeout(() => {
        if (onComplete) onComplete();
      }, 280);
      return () => clearTimeout(tQuick);
    }

    const t1 = setTimeout(() => {
      setProgress(48);
      setActiveStep(1);
    }, 240);
    const t2 = setTimeout(() => {
      setProgress(82);
      setActiveStep(2);
    }, 520);
    const t3 = setTimeout(() => {
      setProgress(100);
      setActiveStep(3);
    }, 820);
    const tDone = setTimeout(() => {
      if (onComplete) onComplete();
    }, 1050);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(tDone);
    };
  }, [isOpen, onComplete, staticMode]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1714]/80 backdrop-blur-md p-4"
        >
          <motion.div
            initial={staticMode ? { opacity: 0 } : { scale: 0.94, opacity: 0, y: 10 }}
            animate={staticMode ? { opacity: 1 } : { scale: 1, opacity: 1, y: 0 }}
            exit={staticMode ? { opacity: 0 } : { scale: 0.94, opacity: 0, y: 10 }}
            transition={
              staticMode
                ? { duration: 0.15 }
                : { type: 'spring', damping: 28, stiffness: 320 }
            }
            className="bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] rounded-2xl p-6 sm:p-8 max-w-md w-full text-[#1E293B] dark:text-[#F1F5F3] shadow-2xl space-y-5 text-center"
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1B4332] dark:bg-[#40916C] text-white dark:text-[#0F1714] flex items-center justify-center">
              <MapPin className="h-7 w-7" />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#1B4332] dark:text-[#40916C]">
                {reason === 'detect'
                  ? 'GPS Location Matched'
                  : reason === 'default'
                  ? 'Default City Loaded'
                  : 'Switching City Hub'}
              </p>
              <h3 className="font-display text-2xl font-bold mt-1">
                {targetCity.name}, {targetCity.state}
              </h3>
              <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-1">
                {targetCity.popularAreas.slice(0, 3).join(' · ')}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-left">
              <div className="bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-xl p-3">
                <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                  Active EV Fleet
                </span>
                <span className="text-sm font-bold font-data text-[#1B4332] dark:text-[#40916C] flex items-center gap-1.5 mt-0.5">
                  <Truck className="h-3.5 w-3.5" />
                  {targetCity.activeCollectors} Pods
                </span>
              </div>
              <div className="bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] rounded-xl p-3">
                <span className="text-[11px] text-[#52635C] dark:text-[#94A39E] block">
                  Rate Benchmark
                </span>
                <span className="text-sm font-bold font-data text-[#D97706] dark:text-[#FBBF24] flex items-center gap-1.5 mt-0.5">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {targetCity.baseIndex.toFixed(2)}x
                </span>
              </div>
            </div>

            <div className="space-y-2 text-left">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>{steps[activeStep]?.title}</span>
                <span className="font-data font-bold text-[#1B4332] dark:text-[#40916C]">
                  {progress}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#EEF4F0] dark:bg-[#0F1714] rounded-full overflow-hidden">
                <div
                  className="h-full w-full origin-left bg-[#1B4332] dark:bg-[#40916C] rounded-full transition-transform duration-300"
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
              <p className="text-[11px] text-[#52635C] dark:text-[#94A39E] font-data truncate">
                {steps[activeStep]?.desc}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
