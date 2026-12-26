import { useCallback, useEffect, useState } from "react";
import { FILE_MODE } from "../host/socode";

export type Theme = "light" | "dark";

const STORAGE_KEY = "jsonist:theme";

/** SOCode marks <html> with `dark` or `light` and switches it live. */
function hostTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  if (FILE_MODE) return hostTheme();
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  // Default to light unless the user has explicitly chosen a theme.
  return "light";
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    if (!FILE_MODE) window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  // Inside SOCode the app's theme follows SOCode's.
  useEffect(() => {
    if (!FILE_MODE) return;
    const root = document.documentElement;
    root.classList.add("socode-host");
    const observer = new MutationObserver(() => setTheme(hostTheme()));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const toggleTheme = useCallback(() => {
    if (FILE_MODE) return;
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  return { theme, toggleTheme };
}
