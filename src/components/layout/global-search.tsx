"use client";

import { Building2, FileText, HardHat, type LucideIcon, ReceiptText, Truck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NAV_ITEMS } from "@/config/navigation";
import { useApp } from "@/hooks/use-app";
import { matches } from "@/hooks/use-filters";
import { shortLocation } from "@/lib/format";
import { t } from "@/i18n";
import { useQuickActions } from "./quick-actions";

interface Hit {
  id: string;
  label: string;
  detail: string;
  href: string;
  text: string;
}

export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={t("Search")} description={t("Find a project, bill, supplier, person or document")} className="top-[12%] translate-y-0 sm:max-w-xl">
      {open && <SearchBody close={() => onOpenChange(false)} />}
    </CommandDialog>
  );
}

function SearchBody({ close }: { close: () => void }) {
  const { db, books, can, fmt } = useApp();
  const router = useRouter();
  const quickActions = useQuickActions();
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const list: { title: string; icon: LucideIcon; hits: Hit[] }[] = [];
    if (can("projects", "view")) {
      list.push({ title: t("Projects"), icon: Building2, hits: db.projects.map((item) => ({ id: item.id, label: item.name, detail: `${item.code}, ${shortLocation(item.location)}`, href: `/projects/${item.id}`, text: `${item.name} ${item.code} ${item.type} ${shortLocation(item.location)}` })) });
    }
    if (can("expenses", "view")) {
      list.push({ title: t("Expenses"), icon: ReceiptText, hits: books.bills.map((bill) => ({ id: bill.id, label: bill.title, detail: `${bill.number}, ${fmt.money(bill.amount)}, ${bill.project.name}`, href: `/expenses/${bill.id}`, text: `${bill.title} ${bill.number} ${bill.voucherNumber} ${bill.payee} ${bill.project.name} ${bill.category.name}` })) });
    }
    if (can("suppliers", "view")) {
      list.push({ title: t("Suppliers"), icon: Truck, hits: db.suppliers.map((item) => ({ id: item.id, label: item.company, detail: `${t(item.businessType)}, ${item.phone}`, href: `/suppliers/${item.id}`, text: `${item.company} ${item.name} ${item.phone} ${item.businessType}` })) });
    }
    if (can("workforce", "view")) {
      list.push({ title: t("People"), icon: HardHat, hits: db.employees.map((item) => ({ id: item.id, label: item.name, detail: `${t(item.designation)}, ${item.phone}`, href: `/workforce/${item.id}`, text: `${item.name} ${item.code} ${item.phone} ${item.designation}` })) });
    }
    if (can("documents", "view")) {
      list.push({ title: t("Documents"), icon: FileText, hits: db.documents.map((item) => ({ id: item.id, label: item.title, detail: `${t(item.type)}, ${books.projects.get(item.projectId)?.name ?? ""}`, href: `/projects/${item.projectId}/documents`, text: `${item.title} ${item.type} ${item.file.name}` })) });
    }
    return list;
  }, [db, books, can, fmt]);

  const go = (href: string) => {
    close();
    router.push(href);
  };
  const typing = query.trim().length > 1;

  return (
    <Command shouldFilter={false}>
      <CommandInput value={query} onValueChange={setQuery} placeholder={t("Search projects, bills, suppliers, people")} />
      <CommandList className="max-h-[60vh]">
        {typing ? (
          <>
            <CommandEmpty>{t("Nothing matches “{0}”.", query)}</CommandEmpty>
            {groups.map(({ title, icon: Icon, hits }) => {
              const found = hits.filter((hit) => matches(query, hit.text)).slice(0, 6);
              return (
                found.length > 0 && (
                  <CommandGroup key={title} heading={title}>
                    {found.map((hit) => (
                      <CommandItem key={hit.id} value={`${title}-${hit.id}`} onSelect={() => go(hit.href)}>
                        <Icon className="text-muted-foreground" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate">{hit.label}</span>
                          <span className="block truncate text-xs text-muted-foreground">{hit.detail}</span>
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )
              );
            })}
          </>
        ) : (
          <>
            <CommandGroup heading={t("Record something")}>
              {quickActions.map(({ label, icon: Icon, run }) => (
                <CommandItem
                  key={label}
                  onSelect={() => {
                    close();
                    run();
                  }}
                >
                  <Icon className="text-muted-foreground" aria-hidden /> {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandGroup heading={t("Go to")}>
              {NAV_ITEMS.filter((item) => can(item.module, "view")).map((item) => (
                <CommandItem key={item.href} onSelect={() => go(item.href)}>
                  <item.icon className="text-muted-foreground" aria-hidden /> {item.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </Command>
  );
}
