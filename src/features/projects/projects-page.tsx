"use client";

import { Archive, ArchiveRestore, LayoutGrid, List, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { BuildingElevation } from "@/components/shared/building-elevation";
import { confirm } from "@/components/shared/confirm";
import { type Column, DataTable, ExportButton } from "@/components/shared/data-table";
import { FilterBar, FilterSelect } from "@/components/shared/filter-bar";
import { BudgetMeter, StageStrip } from "@/components/shared/meters";
import { EmptyState, PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { ProjectStatusBadge, projectStatusLabel, Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { asOptions } from "@/components/forms/fields";
import { PROJECT_STATUSES } from "@/config/constants";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { matches, useFilters } from "@/hooks/use-filters";
import { type ProjectFigures, sum } from "@/lib/books";
import { percent, plural, shortLocation, unitName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { projectService } from "@/services";
import { t } from "@/i18n";
import type { Project } from "@/types";

export function useArchiveProject() {
  const { run } = useAction();
  return (project: Project) => {
    if (project.archived) {
      void run(() => projectService.setArchived(project.id, false), t("Project restored"));
      return;
    }
    confirm({
      title: t("Archive {0}?", project.name),
      description: t("It leaves the project list and new-record forms. Its bills and payments still count in every total, and you can restore it at any time."),
      confirmLabel: t("Archive project"),
      destructive: false,
      success: t("Project archived"),
      action: () => projectService.setArchived(project.id, true),
    });
  };
}

function ProjectActions({ project }: { project: Project }) {
  const { can } = useApp();
  const archive = useArchiveProject();
  return (
    <RowActions
      label={project.name}
      actions={[
        { label: t("Edit"), icon: Pencil, href: `/projects/${project.id}/edit`, hidden: !can("projects", "edit") },
        { label: project.archived ? t("Restore") : t("Archive"), icon: project.archived ? ArchiveRestore : Archive, onSelect: () => archive(project), hidden: !can("projects", "delete") },
      ]}
    />
  );
}

export function ProjectCover({ row, className }: { row: ProjectFigures; className?: string }) {
  const { project } = row;
  if (project.cover?.url) {
    // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
    return <img src={project.cover.url} alt="" className={cn("w-full object-cover", className)} />;
  }
  return <BuildingElevation id={project.id} type={project.type} progress={row.progress} className={className} />;
}

function ProjectCard({ row }: { row: ProjectFigures }) {
  const { fmt } = useApp();
  const { project } = row;
  return (
    <article className="relative overflow-hidden rounded-md border bg-card focus-within:border-ring hover:border-ring">
      <ProjectCover row={row} className="h-32 border-b" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-semibold">
              <Link href={`/projects/${project.id}`} className="outline-none after:absolute after:inset-0">
                {project.name}
              </Link>
            </h2>
            <p className="text-[0.8125rem] text-muted-foreground">{shortLocation(project.location)}</p>
          </div>
          <div className="relative z-10">
            <ProjectActions project={project} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <ProjectStatusBadge status={project.status} />
          {project.archived && <Status tone="neutral">{t("Archived")}</Status>}
          <span className="num">{project.code}</span>
        </div>
        <dl className="num mt-4 grid gap-3 text-[0.8125rem]">
          <div>
            <div className="mb-1 flex justify-between">
              <dt className="text-muted-foreground">{t("Built")}</dt>
              <dd className="font-medium">{percent(row.progress)}</dd>
            </div>
            <StageStrip stages={row.stages} />
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <dt className="text-muted-foreground">{t("Spent of {0}", fmt.compact(row.budget))}</dt>
              <dd className="font-medium">{fmt.compact(row.spent)}</dd>
            </div>
            <BudgetMeter used={row.used} progress={row.progress} />
          </div>
        </dl>
      </div>
    </article>
  );
}

export function ProjectsPage() {
  const { books, can, fmt, settings } = useApp();
  const [view, setView] = useState<"list" | "grid">("list");
  const { values, set, reset, active, changed } = useFilters({ search: "", status: "", division: "", district: "", type: "", show: "current" });
  const all = useMemo(() => [...books.figures.values()], [books]);
  const unique = (pick: (project: Project) => string) => asOptions([...new Set(all.map((row) => pick(row.project)))].sort());

  const rows = all.filter(
    ({ project }) =>
      (values.show === "all" || project.archived === (values.show === "archived")) &&
      matches(values.search, project.name, project.code, project.type, project.location.district, project.location.upazila, project.location.area) &&
      (!values.status || project.status === values.status) &&
      (!values.division || project.location.division === values.division) &&
      (!values.district || project.location.district === values.district) &&
      (!values.type || project.type === values.type),
  );

  const columns = useMemo<Column<ProjectFigures>[]>(
    () => [
      {
        id: "name",
        header: t("Project"),
        value: (row) => row.project.name,
        cell: (row) => (
          <span className="block min-w-48">
            <Link href={`/projects/${row.project.id}`} className="font-medium underline-offset-3 hover:underline">
              {row.project.name}
            </Link>
            <span className="num block text-xs text-muted-foreground">{row.project.code}</span>
          </span>
        ),
        footer: (items) => plural(items.length, "project"),
      },
      { id: "status", header: t("Status"), value: (row) => projectStatusLabel(row.project.status), cell: (row) => <ProjectStatusBadge status={row.project.status} /> },
      { id: "type", header: t("Type"), value: (row) => row.project.type },
      { id: "location", header: t("Location"), value: (row) => shortLocation(row.project.location), cell: (row) => <span className="block min-w-32">{shortLocation(row.project.location)}</span> },
      { id: "land", header: t("Land area"), align: "right", value: (row) => row.project.land.area, cell: (row) => `${fmt.number(row.project.land.area)} ${unitName(row.project.land.unit)}` },
      { id: "progress", header: t("Progress"), value: (row) => Math.round(row.progress), cell: (row) => (<span className="flex w-36 items-center gap-2"><StageStrip stages={row.stages} /><span className="num w-9 shrink-0 text-right">{percent(row.progress)}</span></span>) },
      { id: "budget", header: t("Budget"), align: "right", value: (row) => row.budget, cell: (row) => fmt.compact(row.budget), footer: (items) => fmt.compact(sum(items, (row) => row.budget)) },
      { id: "invested", header: t("Invested"), align: "right", value: (row) => row.invested, cell: (row) => fmt.compact(row.invested), footer: (items) => fmt.compact(sum(items, (row) => row.invested)) },
      { id: "spent", header: t("Spent"), align: "right", value: (row) => row.spent, cell: (row) => fmt.compact(row.spent), footer: (items) => fmt.compact(sum(items, (row) => row.spent)) },
      { id: "remaining", header: t("Remaining"), align: "right", value: (row) => row.remaining, cell: (row) => <span className={cn("font-medium", row.remaining < 0 && "text-danger")}>{fmt.compact(row.remaining)}</span>, footer: (items) => fmt.compact(sum(items, (row) => row.remaining)) },
      { id: "start", header: t("Start"), value: (row) => row.project.startDate, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.project.startDate)}</span> },
      { id: "end", header: t("Expected completion"), value: (row) => row.project.expectedEndDate, cell: (row) => <span className="num whitespace-nowrap">{fmt.date(row.project.expectedEndDate)}</span> },
      { id: "actions", header: "", cell: (row) => <ProjectActions project={row.project} /> },
    ],
    [fmt],
  );

  const empty = {
    title: all.length ? t("No projects match these filters") : t("No projects yet"),
    description: all.length ? t("Clear a filter to see more.") : t("Create a project to start recording land, bills and progress."),
  };

  return (
    <>
      <PageHeader
        title={t("Projects")}
        description={t("Land, budget and progress for every site.")}
        actions={
          can("projects", "create") && (
            <Button asChild>
              <Link href="/projects/new">
                <Plus />{" "}{t("Create project")}
              </Link>
            </Button>
          )
        }
      />
      <Panel flush className={view === "grid" ? "mb-4" : undefined}>
        <div className={cn("p-3", view === "list" && "border-b")}>
          <FilterBar
            search={values.search}
            onSearch={(value) => set("search", value)}
            searchPlaceholder={t("Search projects")}
            active={active}
            changed={changed}
            onReset={reset}
            actions={
              <>
                <div role="group" aria-label={t("View")} className="flex rounded-lg border border-input bg-card p-0.5">
                  {([["list", t("List view"), List], ["grid", t("Grid view"), LayoutGrid]] as const).map(([key, label, Icon]) => (
                    <button key={key} type="button" aria-label={label} aria-pressed={view === key} onClick={() => setView(key)} className={cn("rounded-md p-1.5 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring", view === key && "bg-secondary text-foreground")}>
                      <Icon className="size-3.5" />
                    </button>
                  ))}
                </div>
                {can("projects", "export") && <ExportButton filename="projects" columns={columns} rows={rows} />}
              </>
            }
          >
            <FilterSelect label={t("Status")} value={values.status} onChange={(value) => set("status", value)} options={PROJECT_STATUSES} className="md:w-34" />
            <FilterSelect
              label={t("Division")}
              value={values.division}
              onChange={(value) => {
                set("division", value);
                set("district", "");
              }}
              options={asOptions(settings.divisions)}
              className="md:w-36"
            />
            <FilterSelect label={t("District")} value={values.district} onChange={(value) => set("district", value)} options={asOptions([...new Set(all.filter((row) => !values.division || row.project.location.division === values.division).map((row) => row.project.location.district))].sort())} className="md:w-36" />
            <FilterSelect label={t("Type")} value={values.type} onChange={(value) => set("type", value)} options={unique((project) => project.type)} className="md:w-34" />
            <FilterSelect label={t("Show")} value={values.show} onChange={(value) => set("show", value || "current")} options={[{ value: "current", label: t("Current") }, { value: "archived", label: t("Archived") }, { value: "all", label: t("Everything") }]} className="md:w-36" />
          </FilterBar>
        </div>
        {view === "list" && (
          <DataTable rows={rows} columns={columns} rowId={(row) => row.project.id} rowHref={(row) => `/projects/${row.project.id}`} initialSort={{ id: "start", desc: true }} columnMenu empty={empty} mobile={(row) => <MobileProject row={row} />} />
        )}
      </Panel>
      {view === "grid" &&
        (rows.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map((row) => (
              <ProjectCard key={row.project.id} row={row} />
            ))}
          </div>
        ) : (
          <Panel>
            <EmptyState {...empty} />
          </Panel>
        ))}
    </>
  );
}

function MobileProject({ row }: { row: ProjectFigures }) {
  const { fmt } = useApp();
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/projects/${row.project.id}`} className="font-medium">
            {row.project.name}
          </Link>
          <p className="text-[0.8125rem] text-muted-foreground">{shortLocation(row.project.location)}</p>
        </div>
        <ProjectActions project={row.project} />
      </div>
      <div className="mt-2 flex items-center gap-3">
        <ProjectStatusBadge status={row.project.status} />
        <StageStrip stages={row.stages} />
        <span className="num text-xs font-medium">{percent(row.progress)}</span>
      </div>
      <p className="num mt-2 text-[0.8125rem] text-muted-foreground">
        {t("{0} spent of {1},", fmt.compact(row.spent), fmt.compact(row.budget))}{" "}<span className={row.remaining < 0 ? "text-danger" : "text-foreground"}>{t("{0} left", fmt.compact(row.remaining))}</span>
      </p>
    </div>
  );
}
