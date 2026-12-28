"use client";

import { Languages, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isBangla, locale, type Locale, setLocale, t } from "@/i18n";
import { setTheme, useDark } from "@/lib/theme";

/** Each language is named in its own script, so it can be found from either side. */
export const LANGUAGES: { value: Locale; label: string }[] = [
  { value: "en", label: "English" },
  { value: "bn", label: "বাংলা" },
];

const other = LANGUAGES.find((item) => item.value !== locale) ?? LANGUAGES[0];

export function LanguageButton() {
  return (
    <Button variant="ghost" className="hidden px-2 md:inline-flex" lang={other.value} aria-label={isBangla ? "Switch to English" : "বাংলায় দেখুন"} onClick={() => setLocale(other.value)}>
      <Languages /> {other.label}
    </Button>
  );
}

export function ThemeButton() {
  const dark = useDark();
  const label = dark ? t("Switch to light theme") : t("Switch to dark theme");
  return (
    <Button variant="ghost" size="icon" className="hidden md:inline-flex" aria-label={label} title={label} onClick={() => setTheme(dark ? "light" : "dark")}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
