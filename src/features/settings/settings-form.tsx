"use client";

import { Panel } from "@/components/shared/page";
import { t } from "@/i18n";
import { useUploading } from "@/lib/files";
import { Button } from "@/components/ui/button";

/** Panel with a form and one save button. `locked` explains why it cannot be saved. */
export function SettingsForm({ title, description, pending, dirty, locked, onSubmit, children }: { title: string; description?: string; pending: boolean; dirty: boolean; locked?: boolean; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; children: React.ReactNode }) {
  const uploading = useUploading();
  return (
    <Panel title={title} description={description}>
      <form noValidate onSubmit={onSubmit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
        <div className="mt-5 flex items-center gap-3 border-t pt-4">
          <Button type="submit" disabled={pending || uploading || !dirty || locked}>
            {pending ? t("Saving") : t("Save changes")}
          </Button>
          {locked && <p className="text-[0.8125rem] text-muted-foreground">{t("Your role can view settings but not change them.")}</p>}
        </div>
      </form>
    </Panel>
  );
}
