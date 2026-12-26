import { createTheme } from "@uiw/codemirror-themes";
import { tags as t } from "@lezer/highlight";

/**
 * json.ist editor themes, tuned to match the surrounding app palette so the
 * editor never looks like a bolted-on widget.
 */

export const jsonistLight = createTheme({
  theme: "light",
  settings: {
    // CSS variables, so the editor follows SOCode's surfaces inside SOCode;
    // on the website they resolve to the same colors as before.
    background: "var(--bg-panel)",
    foreground: "#1e293b",
    caret: "#10b981",
    selection: "#10b98122",
    selectionMatch: "#10b98133",
    lineHighlight: "#10b9810d",
    gutterBackground: "var(--bg-elev)",
    gutterForeground: "#94a3b8",
    gutterBorder: "transparent",
    fontFamily:
      'ui-monospace, "SF Mono", "JetBrains Mono", "Fira Code", Menlo, monospace',
  },
  styles: [
    { tag: t.propertyName, color: "#0369a1" },
    { tag: t.string, color: "#15803d" },
    { tag: t.number, color: "#b45309" },
    { tag: [t.bool, t.null], color: "#9333ea" },
    { tag: [t.punctuation, t.separator], color: "#64748b" },
  ],
});

export const jsonistDark = createTheme({
  theme: "dark",
  settings: {
    background: "var(--bg-panel)",
    foreground: "#e2e8f0",
    caret: "#34d399",
    selection: "#34d39926",
    selectionMatch: "#34d39940",
    lineHighlight: "#ffffff0a",
    gutterBackground: "var(--bg-panel)",
    gutterForeground: "#475569",
    gutterBorder: "transparent",
    fontFamily:
      'ui-monospace, "SF Mono", "JetBrains Mono", "Fira Code", Menlo, monospace',
  },
  styles: [
    { tag: t.propertyName, color: "#7dd3fc" },
    { tag: t.string, color: "#86efac" },
    { tag: t.number, color: "#fcd34d" },
    { tag: [t.bool, t.null], color: "#d8b4fe" },
    { tag: [t.punctuation, t.separator], color: "#94a3b8" },
  ],
});
