"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type DateRange, RANGE_LABELS, type RangePreset, presetRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { Combobox, type Option } from "./combobox";

/** One row of filters above whatever it scopes. On phones the selects fold behind a button. */
export function FilterBar({
  search,
  onSearch,
  searchPlaceholder = t("Search"),
  active = 0,
  changed,
  onReset,
  actions,
  children,
}: {
  search?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  active?: number;
  changed?: boolean;
  onReset?: () => void;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2" data-print="hide">
      {onSearch && (
        <div className="relative min-w-40 flex-1 md:max-w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="pl-8" />
        </div>
      )}
      {children && (
        <Button variant="outline" className="md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal />{" "}{active > 0 ? t("Filters ({0})", active) : t("Filters")}
        </Button>
      )}
      {children && (
        <div className={cn("order-last w-full grid-cols-2 gap-2 md:order-none md:flex md:w-auto md:flex-wrap [&>*]:min-w-0", open ? "grid" : "hidden")}>{children}</div>
      )}
      {changed && onReset && (
        <Button variant="ghost" onClick={onReset}>
          {t("Clear filters")}
        </Button>
      )}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options, className }: { label: string; value: string; onChange: (value: string) => void; options: Option[]; className?: string }) {
  return <Combobox prefix={label} value={value} onChange={onChange} options={options} clearable className={cn("md:w-40", className)} />;
}

const PRESETS: RangePreset[] = ["7d", "30d", "3m", "6m", "year", "all", "custom"];

export interface PeriodState {
  preset: RangePreset;
  custom: DateRange;
}

export function usePeriod(initial: RangePreset = "all") {
  const [state, setState] = useState<PeriodState>({ preset: initial, custom: {} });
  return {
    state,
    setState,
    range: presetRange(state.preset, state.custom),
    changed: state.preset !== initial,
    reset: () => setState({ preset: initial, custom: {} }),
  };
}

export function PeriodFilter({ state, onChange }: { state: PeriodState; onChange: (state: PeriodState) => void }) {
  return (
    <>
      <Combobox
        label={t("Period")}
        value={state.preset}
        onChange={(preset) => onChange({ ...state, preset: preset as RangePreset })}
        options={PRESETS.map((value) => ({ value, label: RANGE_LABELS[value] }))}
        className="md:w-36"
      />
      {state.preset === "custom" && (
        <div className="col-span-2 flex items-center gap-1.5">
          <Input type="date" aria-label={t("From date")} value={state.custom.from ?? ""} max={state.custom.to} onChange={(event) => onChange({ ...state, custom: { ...state.custom, from: event.target.value || undefined } })} />
          <span className="text-muted-foreground">{t("to")}</span>
          <Input type="date" aria-label={t("To date")} value={state.custom.to ?? ""} min={state.custom.from} onChange={(event) => onChange({ ...state, custom: { ...state.custom, to: event.target.value || undefined } })} />
        </div>
      )}
    </>
  );
}
