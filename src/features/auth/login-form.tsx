"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { TextField } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { authService } from "@/services";
import { FormError, messageOf } from "./form-error";

const schema = z.object({ email: z.email(t("Enter a valid email address")), password: z.string().min(1, t("Enter your password")) });
type Values = z.infer<typeof schema>;

/** Only addresses inside the app, so a crafted link cannot send someone elsewhere after signing in. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  const url = new URL(next, window.location.origin);
  // The cleaned path is what gets used, and it can start with // even when `next` did not.
  return url.origin === window.location.origin && /^\/(?![/\\])/.test(next) && /^\/(?![/\\])/.test(url.pathname) ? url.pathname + url.search : "/";
}

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const { control, handleSubmit, setValue, setFocus, formState } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });
  useEffect(() => {
    document.title = `${t("Sign in")} | Nirman Ledger`;
  }, []);
  const submit = handleSubmit(async ({ email, password }) => {
    setError("");
    try {
      await authService.login(email, password);
      router.replace(destination());
    } catch (reason) {
      setError(messageOf(reason));
      setValue("password", "");
      setFocus("password");
    }
  });
  const busy = formState.isSubmitting || (formState.isSubmitSuccessful && !error);
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <h1 className="text-lg font-semibold">{t("Sign in to Nirman Ledger")}</h1>
      <TextField control={control} name="email" label={t("Email")} type="email" autoComplete="username" />
      <TextField control={control} name="password" label={t("Password")} type="password" autoComplete="current-password" />
      <FormError message={error} />
      <Button type="submit" disabled={busy}>
        {busy ? t("Signing in") : t("Sign in")}
      </Button>
      <p className="text-[0.8125rem] text-muted-foreground">{t("New here, or forgot your password? A Super Admin can send you a link to choose one.")}</p>
    </form>
  );
}
