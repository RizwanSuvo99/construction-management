import { useSyncExternalStore } from "react";
import type { PasswordLink } from "@/services/people-service";
import type { Employee, Expense, ExpenseCategory, Investment, Material, ProjectDocument, ProjectStage, Role, Supplier, User } from "@/types";

/** Every form that can be opened from anywhere, with what it accepts as a starting point. */
export interface ModalProps {
  expense: { expense?: Expense; projectId?: string; categoryId?: string; materialId?: string; supplierId?: string };
  payment: { billId?: string };
  investment: { investment?: Investment; projectId?: string };
  category: { category?: ExpenseCategory; parentId?: string };
  supplier: { supplier?: Supplier };
  material: { material?: Material };
  stock: { type: "usage" | "adjustment"; materialId?: string; projectId?: string };
  employee: { employee?: Employee; projectId?: string };
  wage: { employeeId?: string; projectId?: string };
  document: { document?: ProjectDocument; projectId?: string };
  progress: { projectId: string; stageId?: string };
  stage: { stage: ProjectStage };
  user: { user?: User };
  role: { role?: Role };
  "password-link": { name: string; link: PasswordLink };
}

export type ModalName = keyof ModalProps;
export type OpenModal = { [K in ModalName]: { name: K; props: ModalProps[K]; key: number } }[ModalName];

let current: OpenModal | null = null;
let opened = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function openModal<K extends ModalName>(name: K, props: ModalProps[K]) {
  opened += 1;
  current = { name, props, key: opened } as OpenModal;
  emit();
}

export function closeModal() {
  current = null;
  emit();
}

export const useOpenModal = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
