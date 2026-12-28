"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApp } from "@/hooks/use-app";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

/* Hues are fixed per measure, so a colour means the same thing on every screen. */
export const SERIES = {
  invested: { key: "invested", label: t("Invested"), color: "var(--chart-1)" },
  spent: { key: "spent", label: t("Spent"), color: "var(--chart-2)" },
  paid: { key: "paid", label: t("Paid"), color: "var(--chart-3)" },
  budget: { key: "budget", label: t("Budget"), color: "var(--chart-5)" },
} as const;

export interface Series {
  key: string;
  label: string;
  color: string;
}

type Datum = Record<string, string | number>;

const AXIS = { fontSize: 12, fill: "var(--muted-foreground)" };

function Legend({ series }: { series: readonly Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
      {series.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[2px]" style={{ backgroundColor: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

interface TipProps {
  active?: boolean;
  label?: string | number;
  payload?: readonly { payload?: Datum }[];
  series: readonly Series[];
  labelKey?: string;
}

function ChartTip({ active, label, payload, series, labelKey }: TipProps) {
  const { fmt } = useApp();
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-[0.8125rem] shadow-sm">
      <p className="font-medium">{labelKey ? row[labelKey] : label}</p>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
        {series.map((item) => (
          <div key={item.key} className="contents">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className="size-2 rounded-[2px]" style={{ backgroundColor: item.color }} />
              {item.label}
            </dt>
            <dd className="num text-right font-medium">{fmt.money(Number(row[item.key] ?? 0))}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ChartFrame({ label, height, series, children }: { label: string; height: number; series: readonly Series[]; children: React.ReactElement }) {
  return (
    <figure aria-label={label}>
      <Legend series={series} />
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height }}>
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

const NoData = ({ height }: { height: number }) => (
  <div className="flex items-center justify-center text-muted-foreground" style={{ height }}>
    {t("Nothing recorded here yet.")}
  </div>
);

export function TrendChart({ data, series, label, height = 220 }: { data: Datum[]; series: readonly Series[]; label: string; height?: number }) {
  const { fmt } = useApp();
  if (!data.length) return <NoData height={height} />;
  return (
    <ChartFrame label={label} height={height} series={series}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={16} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} tickFormatter={(value: number) => fmt.compact(value)} />
        <Tooltip content={<ChartTip series={series} />} cursor={{ stroke: "var(--ring)", strokeWidth: 1 }} />
        {series.map((item) => (
          <Line key={item.key} dataKey={item.key} stroke={item.color} strokeWidth={2} strokeLinecap="round" dot={data.length < 3 ? { r: 4, fill: item.color } : false} activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
        ))}
      </LineChart>
    </ChartFrame>
  );
}

export function ColumnChart({ data, series, label, height = 220 }: { data: Datum[]; series: readonly Series[]; label: string; height?: number }) {
  const { fmt } = useApp();
  if (!data.length) return <NoData height={height} />;
  return (
    <ChartFrame label={label} height={height} series={series}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={12} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} tickFormatter={(value: number) => fmt.compact(value)} />
        <Tooltip content={<ChartTip series={series} />} cursor={{ fill: "var(--muted)" }} />
        {series.map((item) => (
          <Bar key={item.key} dataKey={item.key} fill={item.color} maxBarSize={22} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ChartFrame>
  );
}

/** Grouped horizontal bars for comparing named things, such as projects. */
export function RowChart({ data, series, label }: { data: Datum[]; series: readonly Series[]; label: string }) {
  const { fmt } = useApp();
  if (!data.length) return <NoData height={160} />;
  const height = data.length * (series.length * 12 + 18) + 28;
  return (
    <ChartFrame label={label} height={height} series={series}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(value: number) => fmt.compact(value)} />
        <YAxis type="category" dataKey="label" tick={{ ...AXIS, fill: "var(--foreground)" }} tickLine={false} axisLine={{ stroke: "var(--input)" }} width={96} interval={0} />
        <Tooltip content={<ChartTip series={series} labelKey="name" />} cursor={{ fill: "var(--muted)" }} />
        {series.map((item) => (
          <Bar key={item.key} dataKey={item.key} fill={item.color} maxBarSize={12} radius={[0, 3, 3, 0]} isAnimationActive={false} />
        ))}
      </BarChart>
    </ChartFrame>
  );
}

export interface RankedItem {
  id: string;
  label: React.ReactNode;
  value: number;
  display: string;
  note?: string;
  icon?: React.ReactNode;
}

/** Ranked bars with the value printed beside each, so no legend or axis is needed. */
export function RankedBars({ items, render, className }: { items: RankedItem[]; render?: (item: RankedItem, content: React.ReactNode) => React.ReactNode; className?: string }) {
  const max = Math.max(...items.map((item) => item.value), 1);
  if (!items.length) return <NoData height={120} />;
  return (
    <ul className={cn("grid gap-0.5", className)}>
      {items.map((item) => {
        const content = (
          <span className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-1.5">
            <span className="flex min-w-0 items-center gap-2">
              {item.icon}
              <span className="truncate">{item.label}</span>
              {item.note && <span className="shrink-0 text-xs text-muted-foreground">{item.note}</span>}
            </span>
            <span className="num text-right font-medium">{item.display}</span>
            <span className="col-span-2 h-1.5" aria-hidden>
              <span className="block h-full rounded-r-[2px] bg-chart-1" style={{ width: `${Math.max(0.5, (item.value / max) * 100)}%` }} />
            </span>
          </span>
        );
        return <li key={item.id}>{render ? render(item, content) : content}</li>;
      })}
    </ul>
  );
}
