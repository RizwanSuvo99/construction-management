"use client";

import { useSyncExternalStore } from "react";
import { LanguageButton, ThemeButton } from "@/components/layout/preference-controls";
import { BuildingElevation } from "@/components/shared/building-elevation";
import { Skeleton } from "@/components/ui/skeleton";

const noChange = () => () => {};

/** The pages outside the app. The form appears once the browser knows the language, and is ready to be used from the first key press. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  const ready = useSyncExternalStore(noChange, () => true, () => false);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm overflow-hidden rounded-md border bg-card">
        <BuildingElevation id="sign-in" type="Apartment" progress={60} className="h-44 border-b" />
        <div className="p-6">
          {ready ? (
            children
          ) : (
            <div className="grid gap-4" aria-busy="true">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </div>
          )}
        </div>
      </div>
      {ready && (
        <div className="mt-3 flex gap-1 *:inline-flex!">
          <LanguageButton />
          <ThemeButton />
        </div>
      )}
    </main>
  );
}
