"use client";

import { Eye } from "lucide-react";
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { t } from "@/i18n";
import { authService } from "@/services";

/** Always visible while a Super Admin looks at the app through someone else's account. */
export function ViewingBanner() {
  const { db, user } = useApp();
  const { pending, run } = useAction();
  const { viewer } = db.session;
  if (!viewer) return null;
  return (
    <div role="status" data-print="hide" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b bg-secondary px-4 py-2 text-[0.8125rem] lg:px-6">
      <Eye className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{t("You are seeing the app as {0}. Nothing can be changed from here.", user.name)}</span>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => void run(() => authService.viewAs())}>
        {t("Back to your account")}
      </Button>
    </div>
  );
}

/** Lists who a Super Admin can look at the app as. Nobody else gets this. */
export function ViewAsItems() {
  const { db, user } = useApp();
  const { run } = useAction();
  const people = db.session.viewAs.filter((person) => person.id !== user.id && person.id !== db.session.viewer?.id);
  if (!people.length) return null;
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{t("View the app as")}</DropdownMenuLabel>
      {people.map((person) => (
        <DropdownMenuItem key={person.id} onSelect={() => void run(() => authService.viewAs(person.id), t("Now viewing as {0}", person.name))}>
          <Eye />
          <span className="min-w-0">
            <span className="block truncate">{person.name}</span>
            <span className="block text-xs text-muted-foreground">{t(person.role)}</span>
          </span>
        </DropdownMenuItem>
      ))}
    </>
  );
}
