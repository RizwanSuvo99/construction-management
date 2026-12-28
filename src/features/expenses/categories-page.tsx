"use client";

import { ChevronRight, Pencil, Plus, Power, Trash2 } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/components/shared/category-icon";
import { confirm } from "@/components/shared/confirm";
import { PageHeader, Panel } from "@/components/shared/page";
import { RowActions } from "@/components/shared/row-actions";
import { Status } from "@/components/shared/status";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { useApp } from "@/hooks/use-app";
import { sum } from "@/lib/books";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { categoryService } from "@/services";
import { openModal } from "@/store/modal-store";
import type { ExpenseCategory } from "@/types";

/** Category list with totals. Also shown inside Settings. */
export function CategoryManager() {
  const { db } = useApp();
  const roots = db.categories.filter((item) => !item.parentId);
  return (
    <Panel flush>
      <ul className="divide-y">
        {roots.map((root) => (
          <li key={root.id}>
            <CategoryRow category={root} />
            {db.categories
              .filter((item) => item.parentId === root.id)
              .map((child) => (
                <CategoryRow key={child.id} category={child} nested />
              ))}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CategoryRow({ category, nested }: { category: ExpenseCategory; nested?: boolean }) {
  const { books, can, fmt } = useApp();
  const { run } = useAction();
  const bills = books.bills.filter((bill) => (nested ? bill.categoryId === category.id : bill.root.id === category.id));
  return (
    <div className={cn("flex items-center gap-3 px-4 py-2.5", nested && "border-t border-dashed py-2 pl-14", !category.active && "bg-muted/50")}>
      {!nested && <CategoryIcon icon={category.icon} color={category.color} className="size-8" />}
      <div className="min-w-0 flex-1">
        <Link href={`/expenses/categories/${category.id}`} className={cn("underline-offset-3 hover:underline", !nested && "font-medium")}>
          {category.name}
        </Link>
        {!category.active && <Status tone="neutral" className="ml-2">Disabled</Status>}
        <p className="truncate text-[0.8125rem] text-muted-foreground">{category.description}</p>
      </div>
      <div className="num shrink-0 text-right">
        <p className="font-medium">{fmt.compact(sum(bills, (bill) => bill.amount))}</p>
        <p className="text-xs text-muted-foreground">{plural(bills.length, "bill")}</p>
      </div>
      <RowActions
        label={category.name}
        actions={[
          { label: "View expenses", icon: ChevronRight, href: `/expenses/categories/${category.id}` },
          { label: "Add subcategory", icon: Plus, onSelect: () => openModal("category", { parentId: category.id }), hidden: nested || !can("expenses", "create") },
          { label: "Edit", icon: Pencil, onSelect: () => openModal("category", { category }), hidden: !can("expenses", "edit") },
          {
            label: category.active ? "Disable" : "Enable",
            icon: Power,
            onSelect: () => void run(() => categoryService.setActive(category.id, !category.active), category.active ? "Category disabled" : "Category enabled"),
            hidden: !can("expenses", "edit"),
          },
          {
            label: "Delete",
            icon: Trash2,
            destructive: true,
            hidden: !can("expenses", "delete"),
            onSelect: () =>
              confirm({ title: `Delete ${category.name}?`, description: "Only a category without bills can be deleted.", confirmLabel: "Delete category", success: "Category deleted", action: () => categoryService.remove(category.id) }),
          },
        ]}
      />
    </div>
  );
}

export function CategoriesPage() {
  const { can } = useApp();
  return (
    <>
      <PageHeader
        title="Expense categories"
        description="Open a category to see its bills across all projects. Disabled categories keep their history but no longer appear in forms."
        actions={
          can("expenses", "create") && (
            <Button onClick={() => openModal("category", {})}>
              <Plus /> Create category
            </Button>
          )
        }
      />
      <CategoryManager />
    </>
  );
}
