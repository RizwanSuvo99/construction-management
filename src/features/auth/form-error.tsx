import { t } from "@/i18n";
import { ServiceError } from "@/services";

export function messageOf(error: unknown): string {
  if (error instanceof ServiceError) return error.message;
  console.error(error);
  return t("Something went wrong. Try again.");
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-danger/40 px-3 py-2 text-[0.8125rem] text-danger">
      {message}
    </p>
  );
}
