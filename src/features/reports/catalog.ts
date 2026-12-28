/** The reports on offer. Kept free of React so navigation can use it. */
export const REPORTS = [
  { slug: "project-expenses", title: "Project-wise expenses", description: "Bills, payments and dues for each project" },
  { slug: "category-expenses", title: "Category-wise expenses", description: "What the money was spent on" },
  { slug: "location-investment", title: "Location-wise investment", description: "Capital and cost by division and district" },
  { slug: "supplier-purchases", title: "Supplier-wise purchases", description: "Volume, payments and balance per supplier" },
  { slug: "monthly-expenses", title: "Monthly expenses", description: "Investment, cost and payments month by month" },
  { slug: "yearly-financials", title: "Yearly financials", description: "Year totals with closing cash" },
  { slug: "budget-vs-actual", title: "Budget vs actual", description: "Plan against cost, with variance" },
  { slug: "outstanding-payments", title: "Outstanding payments", description: "Every unpaid balance and how late it is" },
  { slug: "material-purchases", title: "Material purchases", description: "Quantities bought, average price and value" },
  { slug: "project-progress", title: "Project progress", description: "Physical progress against time and money" },
] as const;

export type ReportSlug = (typeof REPORTS)[number]["slug"];
