"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/use-translation";

export default function NotFoundPage() {
  const t = useTranslation();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">{t("There is no page at this address")}</h1>
      <Button asChild>
        <Link href="/">{t("Go to dashboard")}</Link>
      </Button>
    </main>
  );
}
