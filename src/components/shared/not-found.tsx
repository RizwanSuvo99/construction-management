import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./page";

export function NotFound({ what, href, back }: { what: string; href: string; back: string }) {
  return (
    <div className="rounded-md border bg-card">
      <EmptyState
        heading="h1"
        title={`This ${what} is not available`}
        description="It may have been deleted, or it belongs to a project you do not have access to."
        action={
          <Button asChild variant="outline">
            <Link href={href}>{back}</Link>
          </Button>
        }
      />
    </div>
  );
}
