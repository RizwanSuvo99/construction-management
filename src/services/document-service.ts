import { commit, getDb } from "@/store/database-store";
import type { ProjectDocument } from "@/types";
import { assertCan, findOrFail, logEntry, newId } from "./shared";

export type DocumentInput = Omit<ProjectDocument, "id" | "uploadedBy">;

export const documentService = {
  async save(input: DocumentInput, id?: string): Promise<void> {
    assertCan("documents", id ? "edit" : "create");
    const { documents, settings } = getDb();
    const existing = id ? findOrFail(documents, id, "document") : undefined;
    await commit([
      { type: "put", collection: "documents", record: { ...input, id: existing?.id ?? newId("doc"), uploadedBy: existing?.uploadedBy ?? settings.currentUserId } },
      logEntry({ action: existing ? "updated" : "uploaded", module: "documents", record: input.title, projectId: input.projectId, description: existing ? "Edited document details" : `Uploaded ${input.file.name}` }),
    ]);
  },

  async remove(id: string): Promise<void> {
    assertCan("documents", "delete");
    const record = findOrFail(getDb().documents, id, "document");
    await commit([
      { type: "delete", collection: "documents", id },
      logEntry({ action: "deleted", module: "documents", record: record.title, projectId: record.projectId, description: "Deleted a document" }),
    ]);
  },
};
