import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { EmptyState } from "./page";

export function NotFound({ what, href, back }: { what: string; href: string; back: string }) {
  return (
    <div className="rounded-md border bg-card">
      <EmptyState
        heading="h1"
        title={t("This {0} is not available", what)}
        description={t("It may have been deleted, or it belongs to a project you do not have access to.")}
        action={
          <Button asChild variant="outline">
            <Link href={href}>{back}</Link>
          </Button>
        }
      />
    </div>
  );
}
