"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/page";
import { Button } from "@/components/ui/button";
import { CategoryManager } from "@/features/expenses/categories-page";
import { useApp } from "@/hooks/use-app";
import { cn } from "@/lib/utils";
import { openModal } from "@/store/modal-store";
import { AppearanceSection } from "./appearance-section";
import { CompanySection } from "./company-section";
import { FormatSection } from "./format-section";
import { DataSection, LocationSection, NotificationSection, ProjectTypeSection } from "./list-sections";
import { t } from "@/i18n";
import { ProfileForm } from "./profile";

function CategorySection() {
  const { can } = useApp();
  return (
    <>
      {can("expenses", "create") && (
        <Button className="mb-3" onClick={() => openModal("category", {})}>
          <Plus />{" "}{t("Create category")}
        </Button>
      )}
      <CategoryManager />
    </>
  );
}

const SECTIONS: { key: string; label: string; view: React.ComponentType }[] = [
  { key: "company", label: t("Company profile"), view: CompanySection },
  { key: "appearance", label: t("Language and theme"), view: AppearanceSection },
  { key: "formats", label: t("Currency, dates and units"), view: FormatSection },
  { key: "categories", label: t("Expense categories"), view: CategorySection },
  { key: "project-types", label: t("Project types"), view: ProjectTypeSection },
  { key: "locations", label: t("Locations"), view: LocationSection },
  { key: "notifications", label: t("Notifications"), view: NotificationSection },
  { key: "profile", label: t("Your profile"), view: ProfileForm },
  { key: "data", label: t("Sample data"), view: DataSection },
];

export function SettingsPage() {
  const params = useSearchParams();
  const current = SECTIONS.find((section) => section.key === params.get("section")) ?? SECTIONS[0];
  return (
    <>
      <PageHeader title={t("Settings")} />
      <div className="grid items-start gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label={t("Settings sections")} className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex min-w-max gap-1 lg:min-w-0 lg:flex-col">
            {SECTIONS.map((section) => (
              <li key={section.key}>
                <Link
                  href={`/settings?section=${section.key}`}
                  scroll={false}
                  aria-current={section === current ? "page" : undefined}
                  className={cn("block rounded-md px-3 py-1.5 whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", section === current && "bg-secondary font-medium text-foreground")}
                >
                  {section.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-4xl min-w-0">
          <current.view />
        </div>
      </div>
    </>
  );
}
