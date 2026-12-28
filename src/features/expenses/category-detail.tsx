"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { RankedBars } from "@/components/charts/charts";
import { CategoryIcon } from "@/components/shared/category-icon";
import { NotFound } from "@/components/shared/not-found";
import { FigureStrip, PageHeader, Panel } from "@/components/shared/page";
import { useApp } from "@/hooks/use-app";
import { type Bill, groupBy, inCategory, sum } from "@/lib/books";
import { plural } from "@/lib/format";
import type { ExpenseCategory } from "@/types";
import { AddExpenseButton, ExpenseTable } from "./expense-table";

/** Totals for one category, with the average rate when all bills share a unit. */
export function CategoryFigures({ bills, budget }: { bills: Bill[]; budget?: number }) {
  const { fmt } = useApp();
  const amount = sum(bills, (bill) => bill.amount);
  const units = new Set(bills.map((bill) => bill.unit));
  const quantity = sum(bills, (bill) => bill.quantity);
  const unit = [...units][0]?.toLowerCase();
  return (
    <FigureStrip
      className="mb-4"
      items={[
        { label: "Total spent", value: fmt.money(amount), note: budget ? `${((amount / budget) * 100).toFixed(1)}% of project budget` : plural(bills.length, "bill") },
        { label: "Paid", value: fmt.money(sum(bills, (bill) => bill.paid)) },
        { label: "Due", value: fmt.money(sum(bills, (bill) => bill.due)) },
        units.size === 1
          ? { label: "Quantity bought", value: `${fmt.number(quantity)} ${unit}`, note: `Average ${fmt.money(amount / quantity)} per ${unit}` }
          : { label: "Bills", value: bills.length, note: bills.length ? "In mixed units" : undefined },
      ]}
    />
  );
}

export const CategoryTitle = ({ category, children }: { category: ExpenseCategory; children: React.ReactNode }) => (
  <span className="flex items-center gap-3">
    <CategoryIcon icon={category.icon} color={category.color} className="size-8" />
    {children}
  </span>
);

export function CategoryDetail() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const { books, fmt } = useApp();
  const category = books.categories.get(categoryId);
  if (!category) return <NotFound what="category" href="/expenses/categories" back="All categories" />;
  const bills = books.bills.filter((bill) => inCategory(bill, category.id));
  const byProject = [...groupBy(bills, (bill) => bill.projectId).values()]
    .map((group) => ({ id: group[0].projectId, label: group[0].project.name, value: sum(group, (bill) => bill.amount), note: plural(group.length, "bill") }))
    .sort((a, b) => b.value - a.value);

  return (
    <>
      <PageHeader title={<CategoryTitle category={category}>{category.name} expenses</CategoryTitle>} description={category.description} actions={<AddExpenseButton categoryId={category.id} label={`Add ${category.name.toLowerCase()} expense`} />} />
      <CategoryFigures bills={bills} />
      {byProject.length > 0 && (
        <Panel title="By project" description="Open a project to see only its bills in this category." className="mb-4">
          <RankedBars
            className="lg:grid-cols-2 lg:gap-x-10"
            items={byProject.map((item) => ({ ...item, display: fmt.money(item.value) }))}
            render={(item, content) => (
              <Link href={`/projects/${item.id}/expenses/${category.id}`} className="block rounded-sm hover:bg-accent/45 focus-visible:ring-2 focus-visible:ring-ring">
                {content}
              </Link>
            )}
          />
        </Panel>
      )}
      <ExpenseTable bills={bills} hide={["category"]} detailed exportName={`${category.name.toLowerCase()}-expenses`} addProps={{ categoryId: category.id }} />
    </>
  );
}
