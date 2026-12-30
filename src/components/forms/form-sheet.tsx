"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { closeModal } from "@/store/modal-store";
import { t } from "@/i18n";
import { useUploading } from "@/lib/files";
import { cn } from "@/lib/utils";

/** Side sheet for record forms: the page stays in view, the actions stay in reach. */
export function FormSheet({
  title,
  description,
  submitLabel,
  pending,
  onSubmit,
  wide,
  children,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const uploading = useUploading();
  return (
    <Sheet open onOpenChange={(open) => !open && !pending && closeModal()}>
      <SheetContent
        className={cn("gap-0 p-0 data-[side=right]:w-full", wide ? "data-[side=right]:sm:max-w-2xl" : "data-[side=right]:sm:max-w-lg")}
        // A stray click outside should not throw away a half-filled form.
        onInteractOutside={(event) => event.preventDefault()}
        aria-describedby={description ? undefined : ""}
      >
        <SheetHeader className="border-b px-5 py-4 pr-12">
          <SheetTitle className="text-base font-semibold">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
        </SheetHeader>
        <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          <div className="flex justify-end gap-2 border-t bg-muted/50 px-5 py-3">
            <Button type="button" variant="outline" disabled={pending} onClick={closeModal}>
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={pending || uploading}>
              {pending ? t("Saving") : submitLabel}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function FormSection({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={cn("border-t pt-4 not-first:mt-6 first:border-t-0 first:pt-0", className)}>
      <legend className="sr-only">{title}</legend>
      <p aria-hidden className="font-semibold">
        {title}
      </p>
      {description && <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">{description}</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
