"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { NotFound } from "@/components/shared/not-found";
import { Panel } from "@/components/shared/page";
import { CategoryFigures, CategoryTitle } from "@/features/expenses/category-detail";
import { AddExpenseButton, ExpenseTable } from "@/features/expenses/expense-table";
import { useApp } from "@/hooks/use-app";
import { inCategory } from "@/lib/books";
import { CategoryBreakdown } from "./overview-tab";
import { t } from "@/i18n";
import { useProject, useProjectBills } from "./workspace";

export function ProjectExpenses() {
  const { project } = useProject();
  const bills = useProjectBills();
  return (
    <div className="grid grid-cols-1 gap-4">
      {bills.length > 0 && (
        <Panel title={t("By category")} description={t("Open a category for its bills, vouchers and dues.")}>
          <CategoryBreakdown />
        </Panel>
      )}
      <ExpenseTable bills={bills} hide={["project"]} exportName={`${project.code}-expenses`} addProps={{ projectId: project.id }} />
    </div>
  );
}

/** Every bill of one category in one project, e.g. all rod purchases for a building. */
export function ProjectCategoryExpenses() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const { books } = useApp();
  const { project, budget } = useProject();
  const all = useProjectBills();
  const category = books.categories.get(categoryId);
  if (!category) return <NotFound what={t("category")} href={`/projects/${project.id}/expenses`} back={t("Project expenses")} />;
  const bills = all.filter((bill) => inCategory(bill, category.id));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/projects/${project.id}/expenses`} className="mb-2 inline-flex items-center gap-1 text-[0.8125rem] text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden />{" "}{t("All project expenses")}
          </Link>
          <h2 className="text-lg font-semibold">
            <CategoryTitle category={category}>{t("{0} expenses", category.name)}</CategoryTitle>
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/expenses/categories/${category.id}`} className="text-[0.8125rem] font-medium text-primary underline-offset-3 hover:underline">
            {t("{0} in all projects", category.name)}
          </Link>
          {!project.archived && <AddExpenseButton projectId={project.id} categoryId={category.id} label={t("Add {0} expense", category.name.toLowerCase())} />}
        </div>
      </div>
      <CategoryFigures bills={bills} budget={budget} />
      <ExpenseTable bills={bills} hide={["project", "category"]} detailed exportName={`${project.code}-${category.name.toLowerCase()}`} addProps={{ projectId: project.id, categoryId: category.id }} />
    </>
  );
}
