import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">There is no page at this address</h1>
      <Button asChild>
        <Link href="/">Go to dashboard</Link>
      </Button>
    </main>
  );
}
