import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export const THEMES = [
  { id: "gemini-light", name: "Gemini Light", description: "Soft purple, pink and blue" },
  { id: "midnight", name: "Midnight", description: "Deep black and purple" },
  { id: "aurora", name: "Aurora", description: "Cyan, blue and violet" },
  { id: "sunset", name: "Sunset", description: "Orange, pink and purple" },
  { id: "dynamic", name: "Dynamic", description: "Automatically shifting colours" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

type ThemeContextType = {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
};

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeId>("midnight");

  useEffect(() => {
    const saved = localStorage.getItem("manish-ai-theme") as ThemeId | null;
    if (saved && THEMES.some((item) => item.id === saved)) setTheme(saved);
  }, []);

  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    document.documentElement.classList.toggle("dark", theme !== "gemini-light");
    document.documentElement.style.colorScheme =
      theme === "gemini-light" ? "light" : "dark";
    localStorage.setItem("manish-ai-theme", theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
