import { getDb, patchSettings, refresh, restart } from "@/store/database-store";
import type { Settings, User } from "@/types";
import { api } from "./api";

type SettingsPatch = Partial<Omit<Settings, "currentUserId" | "readNotificationIds">>;

export const settingsService = {
  async update({ company, ...patch }: SettingsPatch): Promise<void> {
    const { logo, ...details } = company ?? {};
    await api.patch("/settings", { ...patch, company: company && { ...details, logoId: logo?.id } });
    await refresh();
  },

  /** Marked on screen at once. If the server cannot be told, the alerts simply return as unread. */
  async markRead(ids: string[]): Promise<void> {
    const before = getDb().settings.readNotificationIds;
    patchSettings({ readNotificationIds: [...new Set([...before, ...ids])] });
    // While looking at the app as someone else, their alerts must stay unread.
    if (!getDb().session.viewer) await api.post("/notifications/read", { ids });
  },

  /** Your own profile can be edited without access to user management. */
  async updateProfile({ photo, ...details }: Pick<User, "name" | "email" | "phone" | "photo">): Promise<void> {
    await api.put("/auth/me", { ...details, photoId: photo?.id });
    await refresh("users");
  },

  async restoreSampleData(): Promise<void> {
    await api.post("/settings/restore-sample");
    await restart();
  },
};
