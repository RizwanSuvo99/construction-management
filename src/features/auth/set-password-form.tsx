"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { t } from "@/i18n";
import { newPassword, passwordsDiffer } from "@/lib/validation";
import { authService } from "@/services";
import { FormError, messageOf } from "./form-error";

const schema = z.object({ password: newPassword, repeat: z.string() }).refine((value) => value.password === value.repeat, passwordsDiffer);
type Values = z.infer<typeof schema>;

/** Opened from the one-time link a Super Admin passes on. The secret follows a #, which browsers never send with a page request. */
export function SetPasswordForm() {
  const router = useRouter();
  const [token] = useState(() => window.location.hash.slice(1));
  const [person, setPerson] = useState<{ name: string; email: string } | null>(null);
  const [error, setError] = useState(token ? "" : t("This link is incomplete. Copy all of it, or ask for a new one."));
  const { control, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", repeat: "" } });

  useEffect(() => {
    document.title = `${t("Choose a password")} | Nirman Ledger`;
    if (!token) return;
    // Out of the address bar and the browser's history.
    window.history.replaceState(null, "", window.location.pathname);
    let current = true;
    authService.describeLink(token).then(
      (found) => current && setPerson(found),
      (reason: unknown) => current && setError(messageOf(reason)),
    );
    return () => {
      current = false;
    };
  }, [token]);

  const submit = handleSubmit(async ({ password }) => {
    setError("");
    try {
      await authService.setPassword(token, password);
      router.replace("/");
    } catch (reason) {
      setError(messageOf(reason));
    }
  });
  const busy = formState.isSubmitting || (formState.isSubmitSuccessful && !error);

  if (!person) {
    return (
      <div className="grid gap-4">
        <h1 className="text-lg font-semibold">{t("Choose a password")}</h1>
        {error ? <FormError message={error} /> : <Skeleton className="h-24" />}
        {error && (
          <Button asChild variant="outline">
            <Link href="/login">{t("Go to sign in")}</Link>
          </Button>
        )}
      </div>
    );
  }
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div>
        <h1 className="text-lg font-semibold">{t("Choose a password")}</h1>
        <p className="mt-1 text-[0.8125rem] break-words text-muted-foreground">{t("For {0}, who signs in with {1}.", person.name, person.email)}</p>
      </div>
      <input type="email" name="email" autoComplete="username" value={person.email} readOnly hidden />
      <TextField control={control} name="password" label={t("New password")} type="password" autoComplete="new-password" hint={t("At least 10 characters.")} />
      <TextField control={control} name="repeat" label={t("Repeat the new password")} type="password" autoComplete="new-password" />
      <FormError message={error} />
      <Button type="submit" disabled={busy}>
        {busy ? t("Saving") : t("Save password and sign in")}
      </Button>
    </form>
  );
}
