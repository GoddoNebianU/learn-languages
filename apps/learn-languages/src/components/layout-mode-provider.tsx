"use client";

import { createContext, useContext, useEffect, useState } from "react";

type LayoutMode = "classic" | "minimal";

type LayoutModeContextType = {
  layoutMode: LayoutMode;
  setLayoutMode: (mode: LayoutMode) => void;
};

const LayoutModeContext = createContext<LayoutModeContextType | null>(null);

const STORAGE_KEY = "layout-mode";
const DEFAULT_MODE: LayoutMode = "classic";

function getInitialMode(): LayoutMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "minimal" ? "minimal" : DEFAULT_MODE;
}

function applyMode(mode: LayoutMode): void {
  const root = document.documentElement;
  if (mode === "minimal") {
    root.dataset.layout = "minimal";
  } else {
    delete root.dataset.layout;
  }
}

export function LayoutModeProvider({ children }: { children: React.ReactNode }) {
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(DEFAULT_MODE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = getInitialMode();
    if (saved !== layoutMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLayoutModeState(saved);
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    applyMode(layoutMode);
    localStorage.setItem(STORAGE_KEY, layoutMode);
  }, [layoutMode, hydrated]);

  const setLayoutMode = (mode: LayoutMode) => {
    setLayoutModeState(mode);
  };

  return (
    <LayoutModeContext.Provider value={{ layoutMode, setLayoutMode }}>
      {children}
    </LayoutModeContext.Provider>
  );
}

export function useLayoutMode() {
  const context = useContext(LayoutModeContext);
  if (!context) {
    throw new Error("useLayoutMode must be used within a LayoutModeProvider");
  }
  return context;
}
