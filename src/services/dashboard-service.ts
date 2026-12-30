import type { DateRange } from "@/lib/dates";
import type { ProjectStatus } from "@/types";
import { api } from "./api";

/** Added up by the database. The period covers money in and bills; the position is as of today. */
export interface DashboardFigures {
  projects: Record<ProjectStatus, number>;
  period: { landInvested: number; constructionInvested: number; spent: number; bills: number };
  position: { budget: number; remaining: number; outstanding: number; overdue: number; available: number };
  byMonth: { month: string; invested: number; spent: number; paid: number }[];
  byProject: { projectId: string; invested: number; spent: number }[];
  byCategory: { categoryId: string; bills: number; amount: number }[];
  recent: { id: string; number: string; date: string; projectId: string; type: "Investment" | "Payment"; title: string; payee: string | null; credit: number; debit: number }[];
}

export const dashboardService = {
  figures: (projectId: string, range: DateRange) => api.get<DashboardFigures>("/dashboard", { projectId, ...range }),
};
