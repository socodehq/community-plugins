import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export interface Tab {
  id: string;
  title: string;
  content: string;
}

interface TabsState {
  tabs: Tab[];
  activeId: string;
}

const STORAGE_KEY = "jsonist:tabs";
const SAVE_DEBOUNCE_MS = 300;

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nextUntitledTitle(tabs: Tab[]): string {
  const used = new Set(tabs.map((t) => t.title));
  let n = 1;
  while (used.has(`Untitled ${n}`)) n += 1;
  return `Untitled ${n}`;
}

function makeTab(tabs: Tab[] = []): Tab {
  return { id: newId(), title: nextUntitledTitle(tabs), content: "" };
}

function freshState(): TabsState {
  const tab = makeTab();
  return { tabs: [tab], activeId: tab.id };
}

function loadInitialState(): TabsState {
  if (typeof window === "undefined") {
    const tab = makeTab();
    return { tabs: [tab], activeId: tab.id };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TabsState>;
      const tabs = (parsed.tabs ?? []).filter(
        (t): t is Tab =>
          !!t &&
          typeof t.id === "string" &&
          typeof t.title === "string" &&
          typeof t.content === "string",
      );
      if (tabs.length > 0) {
        const activeId = tabs.some((t) => t.id === parsed.activeId)
          ? (parsed.activeId as string)
          : tabs[0].id;
        return { tabs, activeId };
      }
    }
  } catch {
    // Corrupt storage — start fresh.
  }
  const tab = makeTab();
  return { tabs: [tab], activeId: tab.id };
}

export function useTabs({ persist = true }: { persist?: boolean } = {}) {
  const [state, setState] = useState<TabsState>(() =>
    persist ? loadInitialState() : freshState(),
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist (debounced — content changes on every keystroke).
  useEffect(() => {
    if (!persist) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Quota exceeded or storage unavailable — keep working in memory.
      }
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state, persist]);

  /** Flush the current tabs to localStorage immediately. */
  const saveNow = useCallback((): boolean => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(stateRef.current),
      );
      return true;
    } catch {
      return false;
    }
  }, []);

  /** Wipe saved tabs from localStorage and start over with one empty tab. */
  const clearStorage = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage unavailable — still reset the in-memory state.
    }
    const tab = makeTab();
    setState({ tabs: [tab], activeId: tab.id });
  }, []);

  const activeTab = useMemo(
    () => state.tabs.find((t) => t.id === state.activeId) ?? state.tabs[0],
    [state],
  );

  const selectTab = useCallback((id: string) => {
    setState((prev) =>
      prev.tabs.some((t) => t.id === id) ? { ...prev, activeId: id } : prev,
    );
  }, []);

  const addTab = useCallback(() => {
    setState((prev) => {
      const tab = makeTab(prev.tabs);
      return { tabs: [...prev.tabs, tab], activeId: tab.id };
    });
  }, []);

  /** Open imported files as tabs. An empty untouched active tab is reused. */
  const addTabsWithContent = useCallback(
    (files: Array<{ title: string; content: string }>) => {
      if (files.length === 0) return;
      setState((prev) => {
        const tabs = [...prev.tabs];
        let activeId = prev.activeId;
        let first = true;
        for (const { title, content } of files) {
          const uniqueTitle = (() => {
            const used = new Set(tabs.map((t) => t.title));
            if (!used.has(title)) return title;
            let n = 2;
            while (used.has(`${title} (${n})`)) n += 1;
            return `${title} (${n})`;
          })();
          const activeIndex = tabs.findIndex((t) => t.id === prev.activeId);
          if (first && activeIndex !== -1 && tabs[activeIndex].content.trim() === "") {
            tabs[activeIndex] = { ...tabs[activeIndex], title: uniqueTitle, content };
            activeId = tabs[activeIndex].id;
          } else {
            const tab: Tab = { id: newId(), title: uniqueTitle, content };
            tabs.push(tab);
            activeId = tab.id;
          }
          first = false;
        }
        return { tabs, activeId };
      });
    },
    [],
  );

  const closeTab = useCallback((id: string) => {
    setState((prev) => {
      const index = prev.tabs.findIndex((t) => t.id === id);
      if (index === -1) return prev;
      const tabs = prev.tabs.filter((t) => t.id !== id);
      // Never leave the user without a tab.
      if (tabs.length === 0) {
        const tab = makeTab();
        return { tabs: [tab], activeId: tab.id };
      }
      const activeId =
        prev.activeId === id
          ? tabs[Math.min(index, tabs.length - 1)].id
          : prev.activeId;
      return { tabs, activeId };
    });
  }, []);

  /** Move the dragged tab to the position currently held by `overId`. */
  const moveTab = useCallback((id: string, overId: string) => {
    setState((prev) => {
      const from = prev.tabs.findIndex((t) => t.id === id);
      const to = prev.tabs.findIndex((t) => t.id === overId);
      if (from === -1 || to === -1 || from === to) return prev;
      const tabs = [...prev.tabs];
      const [moved] = tabs.splice(from, 1);
      tabs.splice(to, 0, moved);
      return { ...prev, tabs };
    });
  }, []);

  const renameTab = useCallback((id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => (t.id === id ? { ...t, title: trimmed } : t)),
    }));
  }, []);

  const updateActiveContent = useCallback((content: string) => {
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) =>
        t.id === prev.activeId ? { ...t, content } : t,
      ),
    }));
  }, []);

  return {
    tabs: state.tabs,
    activeId: state.activeId,
    activeTab,
    selectTab,
    addTab,
    addTabsWithContent,
    closeTab,
    moveTab,
    renameTab,
    updateActiveContent,
    saveNow,
    clearStorage,
  };
}
