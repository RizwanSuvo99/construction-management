"use client";

import { type LucideIcon, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  href?: string;
  destructive?: boolean;
  hidden?: boolean;
}

export function RowActions({ label, actions }: { label: string; actions: RowAction[] }) {
  const visible = actions.filter((action) => !action.hidden);
  if (!visible.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t("Actions for {0}", label)}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {visible.map(({ label: text, icon: Icon, onSelect, href, destructive }) => {
          const content = (
            <>
              {Icon && <Icon />} {text}
            </>
          );
          return (
            <DropdownMenuItem key={text} variant={destructive ? "destructive" : "default"} onSelect={onSelect} asChild={!!href}>
              {href ? <Link href={href}>{content}</Link> : content}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
