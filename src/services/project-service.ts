import { STAGES } from "@/config/constants";
import { today } from "@/lib/dates";
import { commit, getDb } from "@/store/database-store";
import type { PaymentMethod, Project, ProjectProgress, ProjectStage, StageStatus } from "@/types";
import type { Operation } from "./data-source";
import { ServiceError } from "./data-source";
import { t } from "@/i18n";
import { assertCan, findOrFail, logEntry, newId, nextNumber } from "./shared";

export type ProjectInput = Omit<Project, "id" | "archived">;
export type StageInput = Pick<ProjectStage, "startDate" | "expectedEndDate" | "actualEndDate" | "percent" | "status" | "description">;
export type ProgressInput = Omit<ProjectProgress, "id" | "authorId">;

/** e.g. "Cumilla", "Residential" becomes CUM-RES-011. */
export function generateProjectCode(district: string, type: string): string {
  const part = (value: string) => value.replace(/[^a-z]/gi, "").slice(0, 3).toUpperCase().padEnd(3, "X");
  const highest = getDb().projects.reduce((max, project) => Math.max(max, Number(project.code.split("-").pop()) || 0), 0);
  return `${part(district)}-${part(type)}-${String(highest + 1).padStart(3, "0")}`;
}

function assertCodeFree(code: string, id?: string) {
  if (getDb().projects.some((project) => project.code === code && project.id !== id)) {
    throw new ServiceError(t("Project code {0} is already in use.", code));
  }
}

export const stageStatus = (percent: number, expectedEndDate?: string): StageStatus => {
  if (percent >= 100) return "completed";
  if (percent <= 0) return "not-started";
  return expectedEndDate && expectedEndDate < today() ? "delayed" : "in-progress";
};

export const projectService = {
  async create(input: ProjectInput, initialInvestment = 0): Promise<Project> {
    assertCan("projects", "create");
    assertCodeFree(input.code);
    const project: Project = { ...input, id: newId("prj"), archived: false };
    const operations: Operation[] = [
      { type: "put", collection: "projects", record: project },
      ...STAGES.map(
        (stage, index): Operation => ({
          type: "put",
          collection: "stages",
          record: {
            id: `${project.id}-stage-${index + 1}`,
            projectId: project.id,
            name: stage.name,
            order: index + 1,
            percent: 0,
            status: "not-started",
            description: "",
          },
        }),
      ),
      logEntry({ action: "created", module: "projects", record: project.name, projectId: project.id, description: "Created the project" }),
    ];
    if (initialInvestment > 0) {
      const method: PaymentMethod = "Bank transfer";
      operations.push({
        type: "put",
        collection: "investments",
        record: {
          id: newId("inv"),
          number: nextNumber("INV", getDb().investments.map((item) => item.number)),
          projectId: project.id,
          purpose: "construction",
          source: "Initial investment",
          amount: initialInvestment,
          date: input.startDate > today() ? today() : input.startDate,
          method,
          reference: "",
          notes: input.investmentNotes,
        },
      });
    }
    // A user limited to certain projects must be able to see the one they just made.
    const { users, settings } = getDb();
    const user = users.find((item) => item.id === settings.currentUserId);
    if (user && !user.allProjects) {
      operations.push({ type: "put", collection: "users", record: { ...user, projectIds: [...user.projectIds, project.id] } });
    }
    await commit(operations);
    return project;
  },

  async update(id: string, input: ProjectInput): Promise<Project> {
    assertCan("projects", "edit");
    assertCodeFree(input.code, id);
    const project: Project = { ...findOrFail(getDb().projects, id, "project"), ...input };
    await commit([
      { type: "put", collection: "projects", record: project },
      logEntry({ action: "updated", module: "projects", record: project.name, projectId: id, description: "Edited project details" }),
    ]);
    return project;
  },

  async setArchived(id: string, archived: boolean): Promise<void> {
    assertCan("projects", "delete");
    const project = findOrFail(getDb().projects, id, "project");
    await commit([
      { type: "put", collection: "projects", record: { ...project, archived } },
      logEntry({
        action: archived ? "archived" : "restored",
        module: "projects",
        record: project.name,
        projectId: id,
        description: archived ? "Archived the project" : "Restored the project",
      }),
    ]);
  },

  async updateStage(id: string, input: StageInput): Promise<void> {
    assertCan("projects", "edit");
    const stage = findOrFail(getDb().stages, id, "stage");
    await commit([
      { type: "put", collection: "stages", record: { ...stage, ...input } },
      logEntry({
        action: "updated",
        module: "projects",
        record: stage.name,
        projectId: stage.projectId,
        description: `Set ${stage.name.toLowerCase()} to ${input.percent}%`,
      }),
    ]);
  },

  /** Records a site update and moves the stage to the reported percentage. */
  async addProgress(input: ProgressInput): Promise<void> {
    assertCan("projects", "edit");
    const stage = findOrFail(getDb().stages, input.stageId, "stage");
    const status = stageStatus(input.percent, stage.expectedEndDate);
    await commit([
      { type: "put", collection: "progress", record: { ...input, id: newId("prg"), authorId: getDb().settings.currentUserId } },
      {
        type: "put",
        collection: "stages",
        record: {
          ...stage,
          percent: input.percent,
          status,
          startDate: stage.startDate ?? input.date,
          actualEndDate: status === "completed" ? input.date : undefined,
        },
      },
      logEntry({
        action: "updated",
        module: "projects",
        record: stage.name,
        projectId: input.projectId,
        description: `Moved ${stage.name.toLowerCase()} from ${stage.percent}% to ${input.percent}%`,
      }),
    ]);
  },

  async removeProgress(id: string): Promise<void> {
    assertCan("projects", "delete");
    const update = findOrFail(getDb().progress, id, "progress update");
    await commit([
      { type: "delete", collection: "progress", id },
      logEntry({ action: "deleted", module: "projects", record: "Progress update", projectId: update.projectId, description: "Deleted a progress update" }),
    ]);
  },
};
