"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

export interface Option {
  value: string;
  label: string;
  hint?: string;
}

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
  /** Shown before the value, for filters. */
  prefix?: string;
  /** Accessible name when there is no visible label or prefix. */
  label?: string;
  clearable?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  describedBy?: string;
  className?: string;
}

export function Combobox({ value, onChange, options, placeholder = t("Select"), prefix, label, clearable, disabled, invalid, id, describedBy, className }: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const canClear = clearable && !!selected && !disabled;

  return (
    <div className={cn("relative min-w-0", className)}>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger
          id={id}
          type="button"
          disabled={disabled}
          role="combobox"
          aria-label={label ?? prefix}
          aria-expanded={open}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={cn(
            "flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 text-left text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 aria-invalid:border-destructive",
            prefix && selected && "border-primary/50 bg-accent",
          )}
        >
          <span className={cn("min-w-0 flex-1 truncate", !selected && "text-muted-foreground")}>
            {prefix && selected && <span className="text-muted-foreground">{prefix}: </span>}
            {selected?.label ?? prefix ?? placeholder}
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground", canClear && "invisible")} aria-hidden />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 gap-0 p-0">
          <Command>
            {options.length > 7 && <CommandInput placeholder={t("Type to search")} />}
            <CommandList className="max-h-64">
              <CommandEmpty>{t("Nothing matches.")}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.hint ?? ""} ${option.value}`}
                    data-checked={option.value === value}
                    className="[&>svg:last-child]:hidden"
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("size-3.5 shrink-0", option.value !== value && "opacity-0")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint && <span className="block truncate text-xs text-muted-foreground">{option.hint}</span>}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {canClear && (
        <button type="button" onClick={() => onChange("")} aria-label={t("Clear {0}", prefix ?? t("selection"))} className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
