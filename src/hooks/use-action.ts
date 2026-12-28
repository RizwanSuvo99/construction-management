import { useCallback, useState } from "react";
import { toast } from "sonner";
import { ServiceError } from "@/services";

/** Runs a service call, reports the outcome, and exposes the pending state. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>, success?: string): Promise<boolean> => {
    setPending(true);
    try {
      await action();
      if (success) toast.success(success);
      return true;
    } catch (error) {
      if (!(error instanceof ServiceError)) console.error(error);
      toast.error(error instanceof ServiceError ? error.message : "The change was not saved. Try again.");
      return false;
    } finally {
      setPending(false);
    }
  }, []);
  return { pending, run };
}
