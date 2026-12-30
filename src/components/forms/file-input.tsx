"use client";

import { FileText, Upload, X } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { MAX_UPLOAD_BYTES, toAttachment } from "@/lib/files";
import { fileSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { ServiceError } from "@/services/api";
import type { Attachment } from "@/types";

interface FileInputProps {
  value: Attachment[];
  onChange: (files: Attachment[]) => void;
  accept: string;
  multiple?: boolean;
  prompt: string;
  invalid?: boolean;
}

const accepts = (accept: string, file: File) =>
  accept.split(",").some((rule) => {
    const type = rule.trim();
    return type.endsWith("/*") ? file.type.startsWith(type.slice(0, -1)) : file.type === type;
  });

/** Drop zone. Files are uploaded as soon as they are chosen and belong to the record once it is saved. */
export function FileInput({ value, onChange, accept, multiple, prompt, invalid }: FileInputProps) {
  const id = useId();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const add = async (list: FileList | null) => {
    const chosen = [...(list ?? [])].slice(0, multiple ? undefined : 1);
    const usable = chosen.filter((file) => {
      if (!accepts(accept, file)) toast.error(t("{0} is not a supported file type.", file.name));
      else if (file.size > MAX_UPLOAD_BYTES) toast.error(t("{0} is larger than 15 MB.", file.name));
      else return true;
      return false;
    });
    if (!usable.length) return;
    setBusy(true);
    const results = await Promise.allSettled(usable.map(toAttachment));
    const files = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    results.forEach((result, index) => {
      if (result.status === "rejected") toast.error(`${usable[index].name}: ${result.reason instanceof ServiceError ? result.reason.message : t("The file could not be read. Try another one.")}`);
    });
    if (files.length) onChange(multiple ? [...value, ...files] : files);
    setBusy(false);
  };

  return (
    <div className="grid gap-2">
      {value.map((file) => (
        <div key={file.id} className="flex items-center gap-3 rounded-md border bg-card p-2">
          {file.url && file.mimeType.startsWith("image/") ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
            <img src={file.url} alt="" className="size-10 rounded-sm object-cover" />
          ) : (
            <span className="flex size-10 items-center justify-center rounded-sm bg-muted">
              <FileText className="size-4 text-muted-foreground" aria-hidden />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate">{file.name}</span>
            <span className="block text-xs text-muted-foreground">
              {fileSize(file.size)}
            </span>
          </span>
          <button type="button" disabled={busy} aria-label={t("Remove {0}", file.name)} onClick={() => onChange(value.filter((item) => item.id !== file.id))} className="rounded-sm p-1.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-4" />
          </button>
        </div>
      ))}
      {(multiple || !value.length) && (
        <label
          htmlFor={id}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            if (!busy) void add(event.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer items-center gap-2.5 rounded-md border border-dashed border-input px-3 py-3 text-muted-foreground hover:border-ring hover:text-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/40",
            over && "border-ring bg-accent",
            invalid && "border-destructive",
          )}
        >
          <Upload className="size-4 shrink-0" aria-hidden />
          <span>{busy ? t("Uploading") : prompt}</span>
          <input
            id={id}
            type="file"
            accept={accept}
            disabled={busy}
            multiple={multiple}
            className="sr-only"
            onChange={(event) => {
              void add(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
