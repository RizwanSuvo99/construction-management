import { refresh } from "@/store/database-store";
import type { ProjectDocument } from "@/types";
import { api } from "./api";

export type DocumentInput = Omit<ProjectDocument, "id" | "uploadedBy">;

export const documentService = {
  async save({ file, ...input }: DocumentInput, id?: string): Promise<void> {
    const body = { ...input, fileId: file.id };
    await (id ? api.put(`/documents/${id}`, body) : api.post("/documents", body));
    await refresh("documents");
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
    await refresh("documents");
  },
};
