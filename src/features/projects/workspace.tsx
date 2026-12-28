"use client";

import { MapPin, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { NotFound } from "@/components/shared/not-found";
import { ProjectStatusBadge, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useApp } from "@/hooks/use-app";
import type { ProjectFigures } from "@/lib/books";
import { shortLocation } from "@/lib/format";
import { cn } from "@/lib/utils";
import { openModal } from "@/store/modal-store";
import { t } from "@/i18n";
import type { ModuleKey } from "@/types";

const TABS: { label: string; path: string; module: ModuleKey }[] = [
  { label: t("Overview"), path: "", module: "projects" },
  { label: t("Expenses"), path: "/expenses", module: "expenses" },
  { label: t("Budget"), path: "/budget", module: "projects" },
  { label: t("Materials"), path: "/materials", module: "materials" },
  { label: t("Suppliers"), path: "/suppliers", module: "suppliers" },
  { label: t("Workforce"), path: "/workforce", module: "workforce" },
  { label: t("Payments"), path: "/payments", module: "finance" },
  { label: t("Documents"), path: "/documents", module: "documents" },
  { label: t("Progress"), path: "/progress", module: "projects" },
  { label: t("Activity"), path: "/activity", module: "projects" },
];

/** Header and tabs around every page of one project. */
export function ProjectWorkspace({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const { books, can } = useApp();
  const project = books.projects.get(id);
  if (!project) return <NotFound what={t("project")} href="/projects" back={t("All projects")} />;

  const base = `/projects/${id}`;
  const tabs = TABS.filter((tab) => can(tab.module, "view"));
  const blocked = TABS.find((tab) => tab.path && path.startsWith(base + tab.path) && !can(tab.module, "view"));

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl leading-tight font-semibold">{project.name}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-muted-foreground">
            <ProjectStatusBadge status={project.status} />
            {project.archived && <Status tone="neutral">{t("Archived")}</Status>}
            <span className="num">{project.code}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden /> {shortLocation(project.location)}
            </span>
          </p>
        </div>
        <div className="flex gap-2" data-print="hide">
          {can("projects", "edit") && (
            <Button variant="outline" asChild>
              <Link href={`${base}/edit`}>
                <Pencil />{" "}{t("Edit project")}
              </Link>
            </Button>
          )}
          {can("expenses", "create") && !project.archived && (
            <Button onClick={() => openModal("expense", { projectId: id })}>
              <Plus />{" "}{t("Add expense")}
            </Button>
          )}
        </div>
      </div>
      <nav aria-label={t("Project sections")} className="-mx-4 mt-4 mb-5 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0" data-print="hide">
        <ul className="flex min-w-max gap-5">
          {tabs.map((tab) => {
            const active = tab.path ? path.startsWith(base + tab.path) : path === base;
            return (
              <li key={tab.label}>
                <Link
                  href={base + tab.path}
                  aria-current={active ? "page" : undefined}
                  className={cn("block border-b-2 border-transparent pt-1 pb-2 text-muted-foreground outline-none hover:text-foreground focus-visible:text-foreground focus-visible:underline", active && "border-primary font-semibold text-foreground")}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {blocked ? <NotFound what={t("section")} href={base} back={t("Project overview")} /> : children}
    </>
  );
}

/** The figures for the project in the address. Safe inside `ProjectWorkspace`, which handles a missing project. */
export function useProject(): ProjectFigures {
  const { id } = useParams<{ id: string }>();
  const { books } = useApp();
  const row = books.figures.get(id);
  if (!row) throw new Error(`Project ${id} is not loaded`);
  return row;
}

export function useProjectBills() {
  const { project } = useProject();
  const { books } = useApp();
  return books.bills.filter((bill) => bill.projectId === project.id);
}
