import { create } from "zustand";
import { persist } from "zustand/middleware";

/** The user's choice. "system" follows the OS colour-scheme setting. */
export type Theme = "light" | "dark" | "system";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export interface ThemeStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

/** The theme actually painted: "system" resolved against the OS setting. */
export const resolveTheme = (theme: Theme): "light" | "dark" => {
  if (theme !== "system") return theme;
  return typeof window !== "undefined" && window.matchMedia(DARK_QUERY).matches
    ? "dark"
    : "light";
};

/** Paint a theme: index.css keys the dark tokens off `data-theme` on <html>. */
export const applyTheme = (theme: Theme): void => {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  // Transitions off for this one repaint (index.css): otherwise the background
  // changes at once and everything with a transition catches up later.
  root.dataset.themeSwitching = "";
  root.dataset.theme = resolveTheme(theme);
  void document.body.offsetHeight; // apply the new colours before they come back
  delete root.dataset.themeSwitching;
};

/**
 * Re-paint on an OS colour-scheme change while the choice is "system".
 * Returns the unsubscribe function, so it slots straight into a useEffect.
 */
export const followSystemTheme = (): (() => void) => {
  const query = window.matchMedia(DARK_QUERY);
  const onChange = () => applyTheme("system");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
    }),
    {
      name: "litefront-theme",
      // Kept at 1: another number would drop the choice saved by today's users.
      version: 1,
      // Skip automatic hydration: under SSR the store must render its default
      // ("system") on the first client paint to match the server (so the toggle
      // icon doesn't trigger a hydration mismatch). The persisted value is
      // pulled in explicitly after mount via `persist.rehydrate()` (see
      // ThemeToggle); the visual theme itself is applied pre-paint by the inline
      // script in __root, so there's no flash.
      skipHydration: true,
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme);
      },
    },
  ),
);
