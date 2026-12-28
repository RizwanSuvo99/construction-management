import { useSyncExternalStore } from "react";
import { t } from "@/i18n";

export type Theme = "light" | "dark" | "system";

/* The script in the page head reads the same key before the first paint. */
const KEY = "nirman-ledger:theme";
const EVENT = "theme-change";
const DARK = "(prefers-color-scheme: dark)";

export const THEME_LABELS: Record<Theme, string> = { light: t("Light"), dark: t("Dark"), system: t("Same as device") };

function getTheme(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

const isDark = () => document.documentElement.classList.contains("dark");

function apply() {
  const theme = getTheme();
  document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && window.matchMedia(DARK).matches));
  window.dispatchEvent(new Event(EVENT));
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  apply();
}

/** Follows changes made here, in another tab, and by the device. */
function subscribe(listener: () => void) {
  const device = window.matchMedia(DARK);
  const onStorage = (event: StorageEvent) => event.key === KEY && apply();
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  device.addEventListener("change", apply);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
    device.removeEventListener("change", apply);
  };
}

export const useTheme = () => useSyncExternalStore(subscribe, getTheme, () => "system" as const);
export const useDark = () => useSyncExternalStore(subscribe, isDark, () => false);
