import { t } from "@/i18n";
import type { Attachment } from "@/types";
import { randomId } from "@/lib/random-id";

/** Files at or under this size are kept with the record; larger ones last for the visit. */
const PERSIST_LIMIT = 350 * 1024;
const MAX_IMAGE_EDGE = 1200;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(t("The file could not be read.")));
    reader.readAsDataURL(blob);
  });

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

/** Prepares a chosen file for a record, shrinking photos so they fit in browser storage. */
export async function toAttachment(file: File): Promise<Attachment> {
  let blob: Blob = file;
  if (file.type.startsWith("image/") && file.type !== "image/svg+xml") {
    try {
      blob = await shrinkImage(file);
    } catch {
      blob = file;
    }
  }
  return {
    id: randomId(),
    name: file.name,
    mimeType: blob.type || file.type || "application/octet-stream",
    size: blob.size,
    url: blob.size <= PERSIST_LIMIT ? await readAsDataUrl(blob) : URL.createObjectURL(blob),
  };
}

/** Saves the real file when there is one, otherwise a text sheet describing the sample record. */
export async function downloadAttachment(file: Attachment, details: [string, string][] = []) {
  if (file.url) {
    try {
      saveBlob(await (await fetch(file.url)).blob(), file.name);
      return;
    } catch {
      // The session file is gone; fall through to the description.
    }
  }
  const lines = [`File: ${file.name}`, ...details.map(([label, value]) => `${label}: ${value}`), "", "Sample record. The original file is not stored in this demonstration."];
  saveBlob(new Blob([lines.join("\n")], { type: "text/plain" }), `${file.name.replace(/\.[^.]+$/, "")}.txt`);
}
