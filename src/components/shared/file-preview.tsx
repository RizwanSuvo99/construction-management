"use client";

import { Download, FileText, Paperclip } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAction } from "@/hooks/use-action";
import { downloadAttachment } from "@/lib/files";
import { fileSize } from "@/lib/format";
import { t } from "@/i18n";
import type { Attachment } from "@/types";

interface FilePreviewProps {
  file: Attachment;
  title: string;
  details: [string, string][];
  /** Drawn when the sample record has no real file behind it. */
  sheet?: React.ReactNode;
}

/** The file itself, or a stand-in sheet built from the record. */
export function FileSurface({ file, title, details, sheet }: FilePreviewProps) {
  if (file.url && file.mimeType.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
    return <img src={file.url} alt={title} className="mx-auto max-h-[65vh] rounded-sm border" />;
  }
  if (file.url && file.mimeType === "application/pdf") {
    return <iframe src={file.url} title={title} className="h-[65vh] w-full rounded-sm border bg-muted" />;
  }
  return (
    <div className="rounded-sm paper border bg-white p-5 text-foreground sm:p-7">
      {sheet ?? (
        <>
          <FileText className="size-6 text-muted-foreground" aria-hidden />
          <p className="mt-3 text-base font-semibold">{title}</p>
          <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className="mt-6 border-t pt-3 text-xs text-muted-foreground">
        {file.url ? t("This file type cannot be shown here. Download it to open it.") : t("Preview built from the record. No scanned file is attached to this entry.")}
      </p>
    </div>
  );
}

export function FilePreviewDialog({ open, onOpenChange, ...props }: FilePreviewProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { file, title, details } = props;
  const { pending, run } = useAction();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-all">
            {file.name} ({fileSize(file.size)})
          </DialogDescription>
        </DialogHeader>
        <FileSurface {...props} />
        <Button variant="outline" className="justify-self-start" disabled={pending} onClick={() => void run(() => downloadAttachment(file, details))}>
          <Download />{" "}{t("Download")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** A link that opens the preview. */
export function FileLink({ compact, ...props }: FilePreviewProps & { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t("Open {0}", props.file.name)} className="inline-flex max-w-full items-center gap-1.5 rounded-sm text-left text-primary underline-offset-3 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        <Paperclip className="size-3.5 shrink-0" aria-hidden />
        {!compact && <span className="truncate">{props.file.name}</span>}
      </button>
      {open && <FilePreviewDialog {...props} open onOpenChange={setOpen} />}
    </>
  );
}
