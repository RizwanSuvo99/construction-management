"use client";

import { useSyncExternalStore } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { useAction } from "@/hooks/use-action";

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  action: () => Promise<unknown>;
  success: string;
  onDone?: () => void;
}

let request: ConfirmRequest | null = null;
let open = false;
let version = 0;
const listeners = new Set<() => void>();
const emit = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

/** Asks before doing something that cannot be undone. */
export function confirm(next: ConfirmRequest) {
  request = next;
  open = true;
  emit();
}

const close = () => {
  open = false;
  emit();
};

export function ConfirmHost() {
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => version,
    () => 0,
  );
  const { pending, run } = useAction();
  if (!request) return null;
  const current = request;
  return (
    <AlertDialog open={open} onOpenChange={(value) => !value && !pending && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{current.title}</AlertDialogTitle>
          <AlertDialogDescription>{current.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("Cancel")}</AlertDialogCancel>
          <Button
            variant={current.destructive === false ? "default" : "destructive"}
            disabled={pending}
            onClick={async () => {
              const done = await run(current.action, current.success);
              close();
              if (done) current.onDone?.();
            }}
          >
            {current.confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
