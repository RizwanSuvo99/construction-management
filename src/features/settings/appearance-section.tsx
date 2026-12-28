"use client";

import { Panel } from "@/components/shared/page";
import { LANGUAGES } from "@/components/layout/preference-controls";
import { locale, setLocale, t } from "@/i18n";
import { setTheme, type Theme, THEME_LABELS, useTheme } from "@/lib/theme";

function Choices<T extends string>({ name, legend, value, options, onChange }: { name: string; legend: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-w-36 cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="accent-primary outline-none" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Kept in this browser for whoever uses it, so every role can change it. */
export function AppearanceSection() {
  const theme = useTheme();
  return (
    <div className="grid grid-cols-1 gap-4">
      <Panel title={t("Language")} description={t("Menus, forms, figures and dates change. Names and notes you typed stay as you wrote them.")}>
        <Choices name="language" legend={t("Language")} value={locale} options={LANGUAGES} onChange={setLocale} />
      </Panel>
      <Panel title={t("Theme")} description={t("Vouchers and printed pages always stay light.")}>
        <Choices name="theme" legend={t("Theme")} value={theme} options={(Object.keys(THEME_LABELS) as Theme[]).map((value) => ({ value, label: THEME_LABELS[value] }))} onChange={setTheme} />
      </Panel>
    </div>
  );
}
