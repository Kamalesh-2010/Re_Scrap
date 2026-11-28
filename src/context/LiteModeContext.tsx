import React, { createContext, useContext, useEffect, useState } from 'react';

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface LiteModeContextValue {
  isLiteMode: boolean;
  autoDetectedSlow: boolean;
  toggleLiteMode: () => void;
  setLiteMode: (value: boolean) => void;
}

const STORAGE_KEY = 'rescrap_lite_mode';

function detectSlowConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
}

const LiteModeContext = createContext<LiteModeContextValue>({
  isLiteMode: false,
  autoDetectedSlow: false,
  toggleLiteMode: () => {},
  setLiteMode: () => {},
});

export const LiteModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [autoDetectedSlow, setAutoDetectedSlow] = useState<boolean>(() => detectSlowConnection());
  const [hasExplicitChoice, setHasExplicitChoice] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'true' || saved === 'false';
    } catch {
      return false;
    }
  });

  const [isLiteMode, setIsLiteModeState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore storage errors
    }
    return detectSlowConnection();
  });

  useEffect(() => {
    document.documentElement.classList.toggle('lite-mode', isLiteMode);
  }, [isLiteMode]);

  useEffect(() => {
    const nav = navigator as Navigator & { connection?: NetworkInformationLike };
    const conn = nav.connection;
    if (!conn?.addEventListener) return;

    const handleConnectionChange = () => {
      const slow = detectSlowConnection();
      setAutoDetectedSlow(slow);
      if (!hasExplicitChoice) {
        setIsLiteModeState(slow);
      }
    };

    conn.addEventListener('change', handleConnectionChange);
    return () => {
      conn.removeEventListener?.('change', handleConnectionChange);
    };
  }, [hasExplicitChoice]);

  const setLiteMode = (value: boolean) => {
    setHasExplicitChoice(true);
    setIsLiteModeState(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // ignore storage errors
    }
  };

  const toggleLiteMode = () => {
    setLiteMode(!isLiteMode);
  };

  return (
    <LiteModeContext.Provider
      value={{
        isLiteMode,
        autoDetectedSlow,
        toggleLiteMode,
        setLiteMode,
      }}
    >
      {children}
    </LiteModeContext.Provider>
  );
};

export function useLiteMode(): LiteModeContextValue {
  return useContext(LiteModeContext);
}
