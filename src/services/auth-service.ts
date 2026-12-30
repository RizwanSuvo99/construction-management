import { restart, signedOut } from "@/store/database-store";
import { api } from "./api";

export const authService = {
  async login(email: string, password: string): Promise<void> {
    await api.open("/auth/login", { email, password });
    void restart();
  },

  async logout(): Promise<void> {
    await api.open("/auth/logout", {});
    signedOut();
  },

  describeLink: (token: string) => api.open<{ name: string; email: string }>(`/auth/password-link/${encodeURIComponent(token)}`),

  async setPassword(token: string, password: string): Promise<void> {
    await api.open("/auth/set-password", { token, password });
    void restart();
  },

  changePassword: (currentPassword: string, newPassword: string) => api.post("/auth/change-password", { currentPassword, newPassword }),

  /** Super Admin only. Leave the id out to go back to your own account. */
  async viewAs(userId?: string): Promise<void> {
    await api.post("/auth/view-as", { userId });
    await restart();
  },
};
