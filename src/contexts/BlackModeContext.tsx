import React, { createContext, useContext, type ReactNode } from 'react';

/**
 * The old offline "black mode" is retired: it always reports off and nothing can switch it on.
 * The provider, hook and type keep their names so existing callers compile unchanged.
 */
interface BlackModeContextType {
  isBlackMode: boolean;
  activateBlackMode: () => void;
  deactivateBlackMode: () => void;
}

const noop = () => {};
const OFF: BlackModeContextType = { isBlackMode: false, activateBlackMode: noop, deactivateBlackMode: noop };

const BlackModeContext = createContext<BlackModeContextType | undefined>(undefined);

// Clear what an older build may have left behind in this browser.
try {
  localStorage.removeItem('_bm');
  document.documentElement.classList.remove('bm-active');
} catch { /* storage blocked */ }

export const BlackModeProvider: React.FC<{ children: ReactNode }> = ({ children }) => (
  <BlackModeContext.Provider value={OFF}>{children}</BlackModeContext.Provider>
);

export const useBlackMode = () => {
  const context = useContext(BlackModeContext);
  if (!context) throw new Error('useBlackMode must be used within BlackModeProvider');
  return context;
};
