"use client";

import { useId } from "react";
import { type Control, Controller, type FieldValues, type Path } from "react-hook-form";
import { Combobox, type Option } from "@/components/shared/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/types";
import { t } from "@/i18n";
import { FileInput } from "./file-input";

interface FieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  hint?: React.ReactNode;
  optional?: boolean;
  disabled?: boolean;
  className?: string;
}

function FieldFrame({ id, label, hint, optional, error, className, children }: { id: string; label: string; hint?: React.ReactNode; optional?: boolean; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <Label htmlFor={id} className="text-[0.8125rem] leading-snug">
        {label}
        {optional && <span className="font-normal text-muted-foreground">{t("(optional)")}</span>}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-note`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function TextField<T extends FieldValues>({ control, name, type = "text", placeholder, disabled, max, min, autoComplete, ...frame }: FieldProps<T> & { type?: "text" | "email" | "tel" | "date" | "password"; autoComplete?: string; placeholder?: string; max?: string; min?: string }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldFrame id={id} error={fieldState.error?.message} {...frame}>
          <Input {...field} value={field.value ?? ""} id={id} type={type} autoComplete={autoComplete} placeholder={placeholder} disabled={disabled} min={min} max={max} aria-invalid={!!fieldState.error} aria-describedby={`${id}-note`} />
        </FieldFrame>
      )}
    />
  );
}

export function NumberField<T extends FieldValues>({ control, name, suffix, disabled, ...frame }: FieldProps<T> & { suffix?: string }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldFrame id={id} error={fieldState.error?.message} {...frame}>
          <div className="relative">
            <Input
              ref={field.ref}
              name={field.name}
              onBlur={field.onBlur}
              id={id}
              type="number"
              inputMode="decimal"
              step="any"
              disabled={disabled}
              value={field.value === undefined || Number.isNaN(field.value) ? "" : field.value}
              onChange={(event) => field.onChange(event.target.value === "" ? undefined : event.target.valueAsNumber)}
              onWheel={(event) => event.currentTarget.blur()}
              aria-invalid={!!fieldState.error}
              aria-describedby={`${id}-note`}
              className={cn("num", suffix && "pr-14")}
            />
            {suffix && <span className="pointer-events-none absolute top-1/2 right-2.5 max-w-12 -translate-y-1/2 truncate text-xs text-muted-foreground">{suffix}</span>}
          </div>
        </FieldFrame>
      )}
    />
  );
}

export function TextareaField<T extends FieldValues>({ control, name, placeholder, rows = 3, disabled, ...frame }: FieldProps<T> & { placeholder?: string; rows?: number }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldFrame id={id} error={fieldState.error?.message} {...frame}>
          <Textarea {...field} value={field.value ?? ""} id={id} rows={rows} placeholder={placeholder} disabled={disabled} aria-invalid={!!fieldState.error} aria-describedby={`${id}-note`} />
        </FieldFrame>
      )}
    />
  );
}

export function SelectField<T extends FieldValues>({ control, name, options, placeholder, clearable, disabled, onSelect, ...frame }: FieldProps<T> & { options: Option[]; placeholder?: string; clearable?: boolean; onSelect?: (value: string) => void }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldFrame id={id} error={fieldState.error?.message} {...frame}>
          <Combobox
            id={id}
            value={field.value ?? ""}
            onChange={(value) => {
              field.onChange(value);
              onSelect?.(value);
            }}
            options={options}
            placeholder={placeholder}
            clearable={clearable}
            disabled={disabled}
            invalid={!!fieldState.error}
            describedBy={`${id}-note`}
          />
        </FieldFrame>
      )}
    />
  );
}

export function SwitchField<T extends FieldValues>({ control, name, label, hint, className, disabled }: FieldProps<T>) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className={cn("flex items-start justify-between gap-4", className)}>
          <div>
            <Label htmlFor={id} className="text-[0.8125rem]">
              {label}
            </Label>
            {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
          </div>
          <Switch id={id} checked={!!field.value} onCheckedChange={field.onChange} disabled={disabled} />
        </div>
      )}
    />
  );
}

export function FileField<T extends FieldValues>({ control, name, accept, multiple, prompt, ...frame }: FieldProps<T> & { accept: string; multiple?: boolean; prompt: string }) {
  const id = useId();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FieldFrame id={id} error={fieldState.error?.message} {...frame}>
          <FileInput value={(field.value as Attachment[] | undefined) ?? []} onChange={field.onChange} accept={accept} multiple={multiple} prompt={prompt} invalid={!!fieldState.error} />
        </FieldFrame>
      )}
    />
  );
}

export const IMAGE_TYPES = "image/*";
export const DOCUMENT_FILES = "application/pdf,image/*";

export const asOptions = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: t(value) }));
