import { useSyncExternalStore } from "react";
import { t } from ".";

const noChange = () => () => {};

/**
 * For the few texts that are also rendered on the server, which only knows
 * English. Everything behind the loading screen can call `t` directly.
 */
export function useTranslation(): typeof t {
  const ready = useSyncExternalStore(noChange, () => true, () => false);
  return ready ? t : (text) => text;
}
