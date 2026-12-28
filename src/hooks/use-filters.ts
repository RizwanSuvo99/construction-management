import { latinDigits, t } from "@/i18n";
import { useCallback, useState } from "react";

/** Holds a flat set of filter values. An empty string means "not filtered". */
export function useFilters<T extends Record<string, string>>(initial: T) {
  const [defaults] = useState(initial);
  const [values, setValues] = useState(initial);
  const set = useCallback((key: keyof T, value: string) => setValues((current) => ({ ...current, [key]: value })), []);
  const reset = useCallback(() => setValues(defaults), [defaults]);
  const active = Object.keys(values).filter((key) => key !== "search" && values[key] !== defaults[key]).length;
  return { values, set, reset, active, changed: active > 0 || values.search !== defaults.search };
}

/** True when every word of the query appears somewhere in the given text. */
export function matches(query: string | undefined, ...text: (string | undefined)[]): boolean {
  if (!query?.trim()) return true;
  const haystack = text.map((part) => part && `${part} ${t(part)}`).filter(Boolean).join(" ").toLowerCase();
  return latinDigits(query)
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
