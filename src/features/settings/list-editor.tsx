"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Add and remove short text values. Values still used by records cannot be removed. */
export function ListEditor({ values, itemName, locked, blocked, onChange }: { values: string[]; itemName: string; locked?: boolean; blocked?: (value: string) => string | undefined; onChange: (values: string[]) => Promise<unknown> }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const add = async () => {
    const value = draft.trim();
    if (!value) return setError(`Enter a ${itemName}`);
    if (values.some((item) => item.toLowerCase() === value.toLowerCase())) return setError(`${value} is already in the list`);
    setError("");
    setDraft("");
    await onChange([...values, value]);
  };
  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {values.map((value) => {
          const reason = blocked?.(value);
          return (
            <li key={value} className="inline-flex h-8 items-center gap-1 rounded-md border bg-background pl-2.5 text-[0.8125rem]">
              {value}
              {reason || locked ? (
                <span className="pr-2.5 text-xs text-muted-foreground">{reason && `(${reason})`}</span>
              ) : (
                <button type="button" aria-label={`Remove ${value}`} onClick={() => void onChange(values.filter((item) => item !== value))} className="rounded-sm p-1.5 text-muted-foreground outline-none hover:text-danger focus-visible:ring-2 focus-visible:ring-ring">
                  <X className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
        {!values.length && <li className="text-muted-foreground">None added yet.</li>}
      </ul>
      {!locked && (
        <form
          className="mt-3 flex max-w-sm gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <Input value={draft} onChange={(event) => setDraft(event.target.value)} aria-label={`New ${itemName}`} aria-invalid={!!error} placeholder={`New ${itemName}`} />
          <Button type="submit" variant="outline">
            <Plus /> Add
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
