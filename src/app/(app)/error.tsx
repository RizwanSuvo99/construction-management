"use client";

import { useEffect } from "react";
import { EmptyState } from "@/components/shared/page";
import { t } from "@/i18n";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="rounded-md border bg-card">
      <EmptyState title={t("This page could not be shown")} description={t("Your records are safe. Try again, or open another section from the menu.")} action={<Button onClick={reset}>{t("Try again")}</Button>} />
    </div>
  );
}
