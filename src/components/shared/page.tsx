import { digits } from "@/i18n";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, children }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl leading-tight font-semibold">{title}</h1>
          {description && <p className="mt-1 max-w-[70ch] text-muted-foreground">{description}</p>}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2" data-print="hide">
            {actions}
          </div>
        )}
      </div>
      {children}
    </header>
  );
}

/** A titled region. `flush` lets tables and lists run to the edges. */
export function Panel({
  title,
  description,
  action,
  flush,
  className,
  children,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  flush?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-md border bg-card", className)}>
      {title && (
        <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 pt-3.5", flush ? "border-b pb-3" : "pb-3")}>
          <div className="min-w-0">
            <h2 className="text-[0.9375rem] leading-snug font-semibold">{title}</h2>
            {description && <p className="mt-0.5 max-w-[70ch] text-[0.8125rem] text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={flush ? undefined : cn("px-4 pb-4", !title && "pt-4")}>{children}</div>
    </section>
  );
}

export interface Fact {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  tone?: "danger" | "positive";
}

/** A row of related figures sharing one frame, divided by hairlines. */
export function FigureStrip({ items, className }: { items: Fact[]; className?: string }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border md:grid-cols-3",
        { 2: "md:grid-cols-2", 3: "lg:grid-cols-3", 4: "md:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" }[items.length],
        className,
      )}
    >
      {items.map((item, index) => (
        <div key={item.label} className={cn("bg-card px-4 py-3", items.length % 2 === 1 && index === items.length - 1 && "col-span-2 md:col-span-1")}>
          <dt className="text-[0.8125rem] text-muted-foreground">{item.label}</dt>
          <dd className={cn("mt-0.5 text-lg leading-tight font-semibold", item.tone === "danger" && "text-danger", item.tone === "positive" && "text-positive")}>
            {typeof item.value === "number" ? digits(item.value) : item.value}
          </dd>
          {item.note && <dd className="mt-0.5 text-xs text-muted-foreground">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Label and value pairs for record details. */
export function DetailList({ items, columns = 1 }: { items: Fact[]; columns?: 1 | 2 | 3 }) {
  return (
    <dl className={cn("grid gap-x-8 gap-y-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-2 xl:grid-cols-3")}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-0.5 break-words">{typeof item.value === "number" ? digits(item.value) : item.value}</dd>
          {item.note && <dd className="text-xs text-muted-foreground">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function EmptyState({ title, description, action, heading: Heading = "p" }: { title: string; description?: string; action?: React.ReactNode; heading?: "p" | "h1" }) {
  return (
    <div className="px-6 py-10 text-center">
      <Heading className="font-medium">{title}</Heading>
      {description && <p className="mx-auto mt-1 max-w-[48ch] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
