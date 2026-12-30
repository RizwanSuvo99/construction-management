import { useSyncExternalStore } from "react";
import { api } from "@/services/api";
import type { Attachment } from "@/types";

let uploads = 0;
const watchers = new Set<() => void>();
const count = (change: number) => {
  uploads += change;
  watchers.forEach((watcher) => watcher());
};

/** True while any chosen file is still on its way, so a form is not saved without it. */
export const useUploading = () =>
  useSyncExternalStore(
    (watcher) => {
      watchers.add(watcher);
      return () => {
        watchers.delete(watcher);
      };
    },
    () => uploads > 0,
    () => false,
  );

const MAX_IMAGE_EDGE = 1600;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? file), "image/jpeg", 0.78));
}

/** Uploads a chosen file, shrinking photos first. The record it belongs to is saved with the id that comes back. */
export async function toAttachment(file: File): Promise<Attachment> {
  count(1);
  try {
    const { blob, name } = await prepare(file);
    return await api.upload<Attachment>("/files", blob, name);
  } finally {
    count(-1);
  }
}

async function prepare(file: File): Promise<{ blob: Blob; name: string }> {
  if (file.type.startsWith("image/")) {
    try {
      const smaller = await shrinkImage(file);
      if (smaller.size < file.size) return { blob: smaller, name: file.name.replace(/\.[^.]+$|$/, ".jpg") };
    } catch {
      // Not every browser can redraw every format; the original is fine too.
    }
  }
  return { blob: file, name: file.name };
}

/** Saves the real file when there is one, otherwise a text sheet describing the sample record. */
export async function downloadAttachment(file: Attachment, details: [string, string][] = []) {
  if (file.url) {
    saveBlob(await api.blob(file.url), file.name);
    return;
  }
  const lines = [`File: ${file.name}`, ...details.map(([label, value]) => `${label}: ${value}`), "", "Sample record. No file was ever attached to it."];
  saveBlob(new Blob([lines.join("\n")], { type: "text/plain" }), `${file.name.replace(/\.[^.]+$/, "")}.txt`);
}
