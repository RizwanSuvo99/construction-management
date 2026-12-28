import { t } from "@/i18n";
import type {
  Designation,
  DocumentType,
  LandUnit,
  PayeeType,
  PaymentMethod,
  PermissionAction,
  ProjectStatus,
} from "@/types";

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "planning", label: t("Planning") },
  { value: "active", label: t("Active") },
  { value: "on-hold", label: t("On hold") },
  { value: "completed", label: t("Completed") },
];

export const LAND_UNITS: LandUnit[] = ["Decimal", "Katha", "Bigha", "Acre", "Square Feet"];

export const PAYMENT_METHODS: PaymentMethod[] = [
  "Bank transfer",
  "Cheque",
  "Cash",
  "bKash",
  "Nagad",
  "Pay order",
];

export const PAYEE_TYPES: { value: PayeeType; label: string; plural: string }[] = [
  { value: "supplier", label: t("Supplier"), plural: t("Suppliers") },
  { value: "laborer", label: t("Laborer"), plural: t("Laborers") },
  { value: "contractor", label: t("Contractor"), plural: t("Contractors") },
  { value: "other", label: t("Other"), plural: t("Other expenses") },
];

export const DESIGNATIONS: Designation[] = [
  "Project Manager",
  "Site Engineer",
  "Supervisor",
  "Mason",
  "Laborer",
  "Electrician",
  "Plumber",
  "Other Worker",
];

export const DOCUMENT_TYPES: DocumentType[] = [
  "Land Deed",
  "Ownership Document",
  "Construction Agreement",
  "Government Approval",
  "Purchase Voucher",
  "Supplier Bill",
  "Payment Receipt",
  "Project Drawing",
  "Other Document",
];

export const MATERIAL_CATEGORIES = [
  "Rod",
  "Cement",
  "Bricks",
  "Sand",
  "Stone",
  "Tiles",
  "Paint",
  "Electrical Materials",
  "Plumbing Materials",
];

export const PERMISSION_ACTIONS: PermissionAction[] = ["view", "create", "edit", "delete", "export"];

export const ACTION_LABELS: Record<PermissionAction, string> = { view: t("View"), create: t("Create"), edit: t("Edit"), delete: t("Delete"), export: t("Export") };

/** Construction sequence, with each stage's share of total physical progress. */
export const STAGES = [
  { name: "Land Acquisition", weight: 5 },
  { name: "Site Preparation", weight: 5 },
  { name: "Foundation", weight: 15 },
  { name: "Structural Work", weight: 30 },
  { name: "Brickwork", weight: 12 },
  { name: "Electrical Work", weight: 8 },
  { name: "Plumbing", weight: 7 },
  { name: "Finishing", weight: 13 },
  { name: "Final Inspection", weight: 3 },
  { name: "Completion", weight: 2 },
] as const;

/** Category ids the land figures and wage bills depend on. */
export const LAND_CATEGORY_IDS = ["cat-land-purchase", "cat-land-registration"];
export const WAGE_CATEGORY_ID = "cat-labor";
