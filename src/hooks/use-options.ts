import { useMemo } from "react";
import type { Option } from "@/components/shared/combobox";
import { shortLocation } from "@/lib/format";
import { useApp } from "./use-app";

/** Choices shared by forms and filters. */
export function useOptions() {
  const { db } = useApp();
  return useMemo(() => {
    const roots = db.categories.filter((item) => !item.parentId);
    const categoryTree = (activeOnly: boolean): Option[] =>
      roots.flatMap((root) => {
        if (activeOnly && !root.active) return [];
        const children = db.categories.filter((item) => item.parentId === root.id && (!activeOnly || item.active));
        return [{ value: root.id, label: root.name }, ...children.map((child) => ({ value: child.id, label: `${root.name}: ${child.name}` }))];
      });
    const projects = db.projects.map((item) => ({ value: item.id, label: item.name, hint: `${item.code}, ${shortLocation(item.location)}` }));
    const archived = new Set(db.projects.filter((item) => item.archived).map((item) => item.id));
    return {
      projects,
      openProjects: projects.filter((item) => !archived.has(item.value)),
      categories: categoryTree(false),
      activeCategories: categoryTree(true),
      rootCategories: roots.map((item) => ({ value: item.id, label: item.name })),
      suppliers: db.suppliers.map((item) => ({ value: item.id, label: item.company, hint: item.businessType })),
      materials: db.materials.map((item) => ({ value: item.id, label: item.name, hint: item.unit })),
      employees: db.employees.map((item) => ({ value: item.id, label: item.name, hint: item.designation })),
    };
  }, [db]);
}
