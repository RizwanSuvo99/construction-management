import { today } from "@/lib/dates";
import { refresh } from "@/store/database-store";
import type { Project, ProjectProgress, ProjectStage, StageStatus } from "@/types";
import { api } from "./api";

export type ProjectInput = Omit<Project, "id" | "archived">;
export type StageInput = Pick<ProjectStage, "startDate" | "expectedEndDate" | "actualEndDate" | "percent" | "description">;
export type ProgressInput = Omit<ProjectProgress, "id" | "authorId">;

/** A free code such as CUM-RES-011. The server counts every project, including ones this user cannot see. */
export const generateProjectCode = async (district: string, type: string) => (await api.get<{ code: string }>("/projects/next-code", { district, type })).code;

/** Shown while editing; the server works it out again when saving. */
export const stageStatus = (percent: number, expectedEndDate?: string): StageStatus => {
  if (percent >= 100) return "completed";
  if (percent <= 0) return "not-started";
  return expectedEndDate && expectedEndDate < today() ? "delayed" : "in-progress";
};

/** Files are uploaded when they are chosen, so a record is saved with their ids. */
const toBody = ({ cover, land: { documents, ...land }, ...rest }: ProjectInput) => ({ ...rest, coverId: cover?.id, land: { ...land, documentIds: documents.map((file) => file.id) } });

export const projectService = {
  async create(input: ProjectInput, initialInvestment = 0): Promise<Project> {
    const project = await api.post<Project>("/projects", { ...toBody(input), initialInvestment });
    await refresh("projects", "stages", "investments", "capital", "users");
    return project;
  },

  async update(id: string, input: ProjectInput): Promise<Project> {
    const project = await api.put<Project>(`/projects/${id}`, toBody(input));
    await refresh("projects");
    return project;
  },

  async setArchived(id: string, archived: boolean): Promise<void> {
    await api.post(`/projects/${id}/${archived ? "archive" : "restore"}`);
    await refresh("projects");
  },

  async updateStage(id: string, input: StageInput): Promise<void> {
    await api.put(`/stages/${id}`, input);
    await refresh("stages");
  },

  /** Records a site update and moves the stage to the reported percentage. */
  async addProgress({ projectId, photos, ...input }: ProgressInput): Promise<void> {
    await api.post(`/projects/${projectId}/progress`, { ...input, photoIds: photos.map((file) => file.id) });
    await refresh("progress", "stages");
  },

  async removeProgress(id: string): Promise<void> {
    await api.delete(`/progress/${id}`);
    await refresh("progress");
  },
};
