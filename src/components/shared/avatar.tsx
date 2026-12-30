import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Attachment } from "@/types";

export function PersonAvatar({ name, photo, className }: { name: string; photo?: Attachment; className?: string }) {
  if (photo?.url) {
    // eslint-disable-next-line @next/next/no-img-element -- signed-in users only, so it cannot be optimised
    return <img src={photo.url} alt="" className={cn("size-8 shrink-0 rounded-md object-cover", className)} />;
  }
  return (
    <span aria-hidden className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-semibold text-muted-foreground", className)}>
      {initials(name)}
    </span>
  );
}
