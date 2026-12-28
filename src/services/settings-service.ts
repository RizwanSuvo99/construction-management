import { commit, getDb, resetDatabase } from "@/store/database-store";
import type { Settings, User } from "@/types";
import { ServiceError } from "./data-source";
import { t } from "@/i18n";
import { assertCan, logEntry } from "./shared";

export const settingsService = {
  async update(patch: Partial<Settings>, label: string): Promise<void> {
    assertCan("settings", "edit");
    await commit([
      { type: "settings", settings: { ...getDb().settings, ...patch } },
      logEntry({ action: "updated", module: "settings", record: label, description: `Changed ${label.toLowerCase()}` }),
    ]);
  },

  /** Read state belongs to the reader, so it needs no permission and leaves no log. */
  async markRead(ids: string[]): Promise<void> {
    const { settings } = getDb();
    const read = new Set([...settings.readNotificationIds, ...ids]);
    await commit([{ type: "settings", settings: { ...settings, readNotificationIds: [...read] } }]);
  },

  /** Stands in for signing in as someone else until there is an authentication server. */
  async switchUser(userId: string): Promise<void> {
    const { users, settings } = getDb();
    if (!users.some((user) => user.id === userId && user.active)) throw new ServiceError(t("That user is not active."));
    await commit([{ type: "settings", settings: { ...settings, currentUserId: userId } }]);
  },

  /** Your own profile can be edited without access to user management. */
  async updateProfile(patch: Pick<User, "name" | "email" | "phone" | "photo">): Promise<void> {
    const { users, settings } = getDb();
    const user = users.find((row) => row.id === settings.currentUserId);
    if (!user) throw new ServiceError(t("Your user record no longer exists."));
    if (users.some((row) => row.id !== user.id && row.email.toLowerCase() === patch.email.toLowerCase())) {
      throw new ServiceError(t("{0} already belongs to another user.", patch.email));
    }
    await commit([{ type: "put", collection: "users", record: { ...user, ...patch } }]);
  },

  async restoreSampleData(): Promise<void> {
    assertCan("settings", "delete");
    await resetDatabase();
  },
};
