import { t } from "@/i18n";

/** The reports on offer. Kept free of React so navigation can use it. */
export const REPORTS = [
  { slug: "project-expenses", title: t("Project-wise expenses"), description: t("Bills, payments and dues for each project") },
  { slug: "category-expenses", title: t("Category-wise expenses"), description: t("What the money was spent on") },
  { slug: "location-investment", title: t("Location-wise investment"), description: t("Capital and cost by division and district") },
  { slug: "supplier-purchases", title: t("Supplier-wise purchases"), description: t("Volume, payments and balance per supplier") },
  { slug: "monthly-expenses", title: t("Monthly expenses"), description: t("Investment, cost and payments month by month") },
  { slug: "yearly-financials", title: t("Yearly financials"), description: t("Year totals with closing cash") },
  { slug: "budget-vs-actual", title: t("Budget vs actual"), description: t("Plan against cost, with variance") },
  { slug: "outstanding-payments", title: t("Outstanding payments"), description: t("Every unpaid balance and how late it is") },
  { slug: "material-purchases", title: t("Material purchases"), description: t("Quantities bought, average price and value") },
  { slug: "project-progress", title: t("Project progress"), description: t("Physical progress against time and money") },
] as const;

export type ReportSlug = (typeof REPORTS)[number]["slug"];
