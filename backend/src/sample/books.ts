import { STAGES } from "../common/words.js";
import type {
  AttendanceRecord,
  AttendanceStatus,
  Attachment,
  Database,
  Expense,
  InventoryTransaction,
  Investment,
  Payment,
  PaymentMethod,
  PayeeType,
  ProjectStage,
  Settings,
  StageStatus,
} from "./types.js";
import { roles, users } from "./access.js";
import { categories } from "./categories.js";
import { employees } from "./employees.js";
import { expenseRows, investmentRows } from "./expense-rows.js";
import { materials, usage } from "./materials.js";
import { projectRows, projects } from "./projects.js";
import { activityRows, adjustmentRows, documentRows, progressRows } from "./site-records.js";
import { suppliers } from "./suppliers.js";

const DAY = 86_400_000;
const shiftDate = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** The day the sample books were written. Every date moves forward with the calendar. */
const REFERENCE_DATE = "2026-12-28";
const LAKH = 100_000;

const pad = (value: number, length = 4) => String(value).padStart(length, "0");
const byDate = <T extends { date: string }>(a: T, b: T) => a.date.localeCompare(b.date);

const sampleFile = (id: string, name: string, sizeKb: number): Attachment => ({
  id,
  name,
  mimeType: "application/pdf",
  size: sizeKb * 1024,
});

function buildExpenses() {
  const materialByCategory = new Map(materials.map((item) => [item.expenseCategoryId, item]));
  const drafts = Object.entries(expenseRows)
    .flatMap(([projectId, rows]) => rows.map((row) => ({ projectId, row, date: row[6] })))
    .sort(byDate);

  const expenses: Expense[] = [];
  const payments: Omit<Payment, "id" | "number">[] = [];

  drafts.forEach(({ projectId, row }, index) => {
    const [categoryId, title, payee, quantity, unit, unitPrice, date, settled, dueDate] = row;
    const id = `exp-${pad(index + 1)}`;
    const amount = Math.round(quantity * unitPrice);
    const payeeType: PayeeType = payee.startsWith("sup-")
      ? "supplier"
      : payee.startsWith("emp-")
        ? "laborer"
        : payee.startsWith("c:")
          ? "contractor"
          : "other";
    // Only goods bought in the material's own unit enter stock; hire and labor never do.
    const material = materialByCategory.get(categoryId);
    const stocked = payeeType === "supplier" && material?.unit === unit ? material : undefined;

    expenses.push({
      id,
      number: `EXP-${pad(index + 1)}`,
      projectId,
      categoryId,
      title,
      description: "",
      payeeType,
      supplierId: payeeType === "supplier" ? payee : undefined,
      employeeId: payeeType === "laborer" ? payee : undefined,
      payeeName: payeeType === "contractor" || payeeType === "other" ? payee.slice(2) : undefined,
      materialId: stocked?.id,
      itemName: stocked?.name ?? "",
      quantity,
      unit,
      unitPrice,
      amount,
      date,
      dueDate,
      voucherNumber: `V-${date.slice(2, 4)}${date.slice(5, 7)}-${pad(index + 101, 3)}`,
      voucher:
        index % 13 === 12 ? undefined : sampleFile(`${id}-voucher`, `voucher-${pad(index + 101, 3)}.pdf`, 180 + ((index * 37) % 420)),
      images: [],
      notes: "",
    });

    settled
      .filter((share) => share > 0)
      .forEach((share, part) => {
        const small = amount < 50_000;
        const method: PaymentMethod = small ? "bKash" : amount > 5_000_000 ? "Pay order" : index % 3 === 0 ? "Cheque" : "Bank transfer";
        const paidOn = shiftDate(date, small ? 0 : 2 + part * 24 + (index % 4));
        payments.push({
          expenseId: id,
          amount: Math.round(amount * share),
          date: paidOn > REFERENCE_DATE ? REFERENCE_DATE : paidOn,
          method,
          reference: `${small ? "TRX" : method === "Cheque" ? "CHQ" : "TT"}-${480211 + index * 173 + part * 61}`,
          notes: "",
        });
      });
  });

  return {
    expenses,
    payments: payments
      .sort(byDate)
      .map((payment, index): Payment => ({ ...payment, id: `pay-${pad(index + 1)}`, number: `PAY-${pad(index + 1)}` })),
  };
}

function buildInvestments(): Investment[] {
  return Object.entries(investmentRows)
    .flatMap(([projectId, rows]) => rows.map((row) => ({ projectId, row, date: row[3] })))
    .sort(byDate)
    .map(({ projectId, row: [purpose, source, lakh, date, method] }, index) => ({
      id: `inv-${pad(index + 1)}`,
      number: `INV-${pad(index + 1)}`,
      projectId,
      purpose,
      source,
      amount: lakh * LAKH,
      date,
      method,
      reference: `${method === "Cheque" ? "CHQ" : "BT"}-${730118 + index * 219}`,
      notes: "",
    }));
}

function buildInventory(expenses: Expense[]): InventoryTransaction[] {
  const rows: Omit<InventoryTransaction, "id">[] = [];

  for (const expense of expenses) {
    if (!expense.materialId) continue;
    rows.push({
      materialId: expense.materialId,
      projectId: expense.projectId,
      type: "purchase",
      quantity: expense.quantity,
      unitPrice: expense.unitPrice,
      expenseId: expense.id,
      date: expense.date,
      note: expense.title,
    });
  }

  const purchases = [...rows];
  for (const [projectId, shares] of Object.entries(usage)) {
    for (const [materialId, share] of Object.entries(shares)) {
      const bought = purchases.filter((row) => row.projectId === projectId && row.materialId === materialId);
      // Each delivery is drawn down two weeks later; the last one keeps what is left over.
      const total = bought.reduce((sum, row) => sum + row.quantity, 0);
      const whole = materialId !== "mat-rod";
      let toUse = whole ? Math.round(total * share) : Math.round(total * share * 10) / 10;
      for (const row of bought) {
        const quantity = Math.min(row.quantity, toUse);
        if (quantity <= 0) break;
        const usedOn = shiftDate(row.date, 14);
        rows.push({
          materialId,
          projectId,
          type: "usage",
          quantity: -Math.round(quantity * 10) / 10,
          date: usedOn > REFERENCE_DATE ? REFERENCE_DATE : usedOn,
          note: `Issued to site for ${row.note.split(", ")[1] ?? "general work"}`,
        });
        toUse = Math.round((toUse - quantity) * 10) / 10;
      }
    }
  }

  for (const [projectId, materialId, quantity, date, note] of adjustmentRows) {
    rows.push({ projectId, materialId, type: "adjustment", quantity, date, note });
  }

  return rows.sort(byDate).map((row, index) => ({ ...row, id: `stk-${pad(index + 1)}` }));
}

function buildStages(): ProjectStage[] {
  return projectRows.flatMap((project) => {
    const [start, expected, actual] = project.dates;
    const span = daysBetween(start, expected);
    const total = STAGES.reduce((sum, stage) => sum + stage.weight, 0);
    let elapsed = 0;
    return STAGES.map((stage, index): ProjectStage => {
      const percent = project.stages[index];
      const stageStart = shiftDate(start, Math.round((elapsed / total) * span));
      elapsed += stage.weight;
      const stageEnd = shiftDate(start, Math.round((elapsed / total) * span));
      const status: StageStatus =
        percent === 100 ? "completed" : percent === 0 ? "not-started" : stageEnd < REFERENCE_DATE ? "delayed" : "in-progress";
      const finished = actual && index === STAGES.length - 1 ? actual : stageEnd;
      return {
        id: `${project.id}-stage-${index + 1}`,
        projectId: project.id,
        name: stage.name,
        order: index + 1,
        startDate: stageStart,
        expectedEndDate: stageEnd,
        actualEndDate: percent === 100 ? (finished > REFERENCE_DATE ? REFERENCE_DATE : finished) : undefined,
        percent,
        status,
        description: "",
      };
    });
  });
}

function buildAttendance(): AttendanceRecord[] {
  const present = employees.filter((person) => person.projectId && person.status !== "inactive");
  const days = Array.from({ length: 28 }, (_, index) => shiftDate(REFERENCE_DATE, -index)).filter(
    (day) => new Date(day).getUTCDay() !== 5, // Friday is the weekly holiday
  );
  return days.flatMap((date, dayIndex) =>
    present.map((person, index): AttendanceRecord => {
      const roll = (index * 7 + dayIndex * 11) % 29;
      const status: AttendanceStatus =
        person.status === "on-leave" ? "leave" : roll === 0 ? "absent" : roll === 5 ? "leave" : roll === 9 ? "half-day" : "present";
      return { id: `att-${date}-${person.id}`, employeeId: person.id, projectId: person.projectId ?? "", date, status };
    }),
  );
}

export const defaultSettings: Settings = {
  company: {
    name: "Nirman Ledger",
    tagline: "Construction & development",
    phone: "02-55034182",
    email: "office@nirmanledger.example",
    address: "Level 6, 48 Kemal Ataturk Avenue, Banani, Dhaka 1213",
    registration: "C-148820/2018",
  },
  currency: { code: "BDT", symbol: "৳", grouping: "lakh", decimals: 0 },
  dateFormat: "d MMM yyyy",
  landUnit: "Decimal",
  units: ["Ton", "Kg", "Bag", "Piece", "Cft", "Sq ft", "Liter", "Coil", "Meter", "Point", "Set", "Day", "Month", "Trip", "Floor", "Lot", "Decimal", "Katha", "Bigha", "Acre"],
  projectTypes: ["Residential", "Apartment", "Commercial", "Industrial", "Warehouse", "Hotel", "Hospital", "Infrastructure"],
  divisions: ["Barishal", "Chattogram", "Dhaka", "Khulna", "Mymensingh", "Rajshahi", "Rangpur", "Sylhet"],
  customUpazilas: {},
  notifications: {
    enabled: { "payment-due": true, "payment-overdue": true, budget: true, "low-stock": true, deadline: true, progress: true },
    budgetThreshold: 85,
    dueWithinDays: 14,
    deadlineWithinDays: 45,
  },
};

/** Moves every ISO date in the sample books by the same number of days. */
function shiftDates<T>(value: T, days: number): T {
  if (days === 0) return value;
  if (typeof value === "string") {
    const match = /^(\d{4}-\d{2}-\d{2})(T.*)?$/.exec(value);
    return (match ? `${shiftDate(match[1], days)}${match[2] ?? ""}` : value) as T;
  }
  if (Array.isArray(value)) return value.map((item) => shiftDates(item, days)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shiftDates(item, days)])) as T;
  }
  return value;
}

/** The sample books, dated as if they were written on the given day. */
export function createSampleBooks(today: string): Database {
  const { expenses, payments } = buildExpenses();
  const database: Database = {
    projects,
    categories,
    expenses,
    investments: buildInvestments(),
    payments,
    materials,
    inventory: buildInventory(expenses),
    suppliers,
    employees,
    attendance: buildAttendance(),
    documents: documentRows.map(([title, type, projectId, file, sizeKb, uploadedAt, uploadedBy, notes = ""], index) => ({
      id: `doc-${pad(index + 1)}`,
      title,
      type,
      projectId,
      file: sampleFile(`doc-${pad(index + 1)}-file`, file, sizeKb),
      uploadedAt,
      uploadedBy,
      notes,
    })),
    stages: buildStages(),
    progress: progressRows.map(([projectId, stage, percent, date, notes, authorId], index) => ({
      id: `prg-${pad(index + 1)}`,
      projectId,
      stageId: `${projectId}-stage-${stage}`,
      percent,
      date,
      notes,
      photos: [],
      authorId,
    })),
    users,
    roles,
    activity: activityRows.map(([userId, action, module, record, projectId, at, description], index) => ({
      id: `act-${pad(index + 1)}`,
      userId,
      action,
      module,
      record,
      projectId: projectId ?? undefined,
      description,
      at,
    })),
    settings: defaultSettings,
  };
  return shiftDates(database, daysBetween(REFERENCE_DATE, today));
}
