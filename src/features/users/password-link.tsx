"use client";

import { Check, Copy } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/hooks/use-app";
import { t } from "@/i18n";
import { closeModal, type ModalProps } from "@/store/modal-store";

/** Shown once: the server keeps only a fingerprint of the link, so it cannot be looked up again. */
export function PasswordLinkDialog({ name, link }: ModalProps["password-link"]) {
  const { fmt } = useApp();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    input.current?.select();
    try {
      await navigator.clipboard.writeText(input.current?.value ?? "");
      setCopied(true);
    } catch {
      // Browsers only allow this on secure addresses. The older way still works on a local network.
      setCopied(document.execCommand("copy"));
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && closeModal()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader className="pr-8">
          <DialogTitle>{t("Password link for {0}", name)}</DialogTitle>
          <DialogDescription>{t("Send this to {0} yourself. It lets them choose a password, works once, and stops working on {1}. It is not shown again.", name, fmt.dateTime(link.expiresAt))}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor={id}>{t("Link")}</Label>
          <div className="flex gap-2">
            <Input ref={input} id={id} readOnly value={`${window.location.origin}/set-password#${link.token}`} onFocus={(event) => event.target.select()} />
            <Button type="button" onClick={() => void copy()}>
              {copied ? <Check /> : <Copy />}
              {copied ? t("Copied") : t("Copy")}
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={closeModal}>
            {t("Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
