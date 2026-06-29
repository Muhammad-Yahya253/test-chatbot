"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type Theme = "dark" | "light";

interface ThemeProviderProps {
  children: React.ReactNode;
}

interface ThemeProviderState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeProviderContext = createContext<ThemeProviderState | undefined>(undefined);

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>("dark");

  // Read from localStorage on client mount only (avoids SSR mismatch)
  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem("chatbot-theme") : null;
    if (stored === "light" || stored === "dark") {
      setThemeState(stored);
    }
  }, []);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem("chatbot-theme", newTheme);
  };

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    
    // Apply CSS transition class to documentElement and body
    const root = document.documentElement;
    const body = document.body;
    
    root.style.transition = "background-color 1.8s cubic-bezier(0.4, 0, 0.2, 1), color 1.8s cubic-bezier(0.4, 0, 0.2, 1), border-color 1.8s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 1.8s cubic-bezier(0.4, 0, 0.2, 1)";
    body.style.transition = "background-color 1.8s cubic-bezier(0.4, 0, 0.2, 1), color 1.8s cubic-bezier(0.4, 0, 0.2, 1), border-color 1.8s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 1.8s cubic-bezier(0.4, 0, 0.2, 1)";
    
    setTheme(newTheme);
    
    setTimeout(() => {
      root.style.transition = "";
      body.style.transition = "";
    }, 1800);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);

  return (
    <ThemeProviderContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);
  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider");
  return context;
};

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="flex items-center gap-2 p-2 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors w-full"
      data-testid="button-toggle-theme"
    >
      <div className="relative w-5 h-5 flex items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {theme === "dark" ? (
            <motion.div
              key="moon"
              initial={{ rotate: -180, scale: 0.8, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 180, scale: 0.8, opacity: 0 }}
              transition={{ duration: 1.8, ease: [0.4, 0, 0.2, 1] }}
              className="absolute inset-0"
            >
              <Moon className="w-5 h-5" />
            </motion.div>
          ) : (
            <motion.div
              key="sun"
              initial={{ rotate: -180, scale: 0.8, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={{ rotate: 180, scale: 0.8, opacity: 0 }}
              transition={{ duration: 1.8, ease: [0.4, 0, 0.2, 1] }}
              className="absolute inset-0"
            >
              <Sun className="w-5 h-5" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <span className="text-sm font-medium">
        {theme === "dark" ? "Dark mode" : "Light mode"}
      </span>
    </button>
  );
}
