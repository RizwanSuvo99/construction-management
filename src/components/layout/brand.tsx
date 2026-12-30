"use client";

import Link from "next/link";
import { useApp } from "@/hooks/use-app";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Brand({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { company } = useApp().settings;
  return (
    <Link href="/" onClick={onNavigate} className={cn("flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring", collapsed && "justify-center")}>
      {company.logo?.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
        <img src={company.logo.url} alt="" className="size-8 shrink-0 rounded-md object-cover" />
      ) : (
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
          {initials(company.name)}
        </span>
      )}
      <span className={cn("min-w-0", collapsed && "sr-only")}>
        <span className="block truncate leading-tight font-semibold">{company.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{company.tagline}</span>
      </span>
    </Link>
  );
}
