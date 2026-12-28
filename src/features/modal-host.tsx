"use client";

import { useOpenModal } from "@/store/modal-store";
import { DocumentForm } from "./documents/document-form";
import { CategoryForm } from "./expenses/category-form";
import { ExpenseForm } from "./expenses/expense-form";
import { InvestmentForm } from "./finance/investment-form";
import { PaymentForm } from "./finance/payment-form";
import { MaterialForm, StockForm } from "./materials/material-forms";
import { ProgressForm, StageForm } from "./projects/progress-forms";
import { SupplierForm } from "./suppliers/supplier-form";
import { RoleForm, UserForm } from "./users/user-forms";
import { EmployeeForm, WageForm } from "./workforce/workforce-forms";

/** One place renders whichever form is open. A new key gives each opening a clean form. */
export function ModalHost() {
  const modal = useOpenModal();
  if (!modal) return null;
  switch (modal.name) {
    case "expense":
      return <ExpenseForm key={modal.key} {...modal.props} />;
    case "payment":
      return <PaymentForm key={modal.key} {...modal.props} />;
    case "investment":
      return <InvestmentForm key={modal.key} {...modal.props} />;
    case "category":
      return <CategoryForm key={modal.key} {...modal.props} />;
    case "supplier":
      return <SupplierForm key={modal.key} {...modal.props} />;
    case "material":
      return <MaterialForm key={modal.key} {...modal.props} />;
    case "stock":
      return <StockForm key={modal.key} {...modal.props} />;
    case "employee":
      return <EmployeeForm key={modal.key} {...modal.props} />;
    case "wage":
      return <WageForm key={modal.key} {...modal.props} />;
    case "document":
      return <DocumentForm key={modal.key} {...modal.props} />;
    case "progress":
      return <ProgressForm key={modal.key} {...modal.props} />;
    case "stage":
      return <StageForm key={modal.key} {...modal.props} />;
    case "user":
      return <UserForm key={modal.key} {...modal.props} />;
    case "role":
      return <RoleForm key={modal.key} {...modal.props} />;
  }
}
