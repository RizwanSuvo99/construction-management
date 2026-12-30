import { useEffect, useState } from "react";
import type { DateRange } from "@/lib/dates";
import { type DashboardFigures, dashboardService, ServiceError } from "@/services";

/** Figures from the database. The last ones stay on screen while newer ones load. */
export function useFigures(projectId: string, { from, to }: DateRange, records: unknown) {
  const [state, setState] = useState<{ figures?: DashboardFigures; error?: string; key?: string }>({});
  const [attempt, setAttempt] = useState(0);
  const key = [projectId, from, to].join("|");
  useEffect(() => {
    let current = true;
    dashboardService.figures(projectId, { from, to }).then(
      (figures) => current && setState({ figures, key }),
      (error: unknown) => current && setState((before) => ({ ...before, error: error instanceof ServiceError ? error.message : String(error) })),
    );
    return () => {
      current = false;
    };
    // `records` changes after every edit, which is when the totals need reading again.
  }, [projectId, from, to, key, records, attempt]);
  return { figures: state.figures, error: state.error, stale: state.key !== key, retry: () => setAttempt((count) => count + 1) };
}
