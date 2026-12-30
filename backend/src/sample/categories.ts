import type { ExpenseCategory } from "./types.js";

type Row = [id: string, name: string, icon: string, color: string, description: string, parent?: string];

const ROWS: Row[] = [
  ["cat-rod", "Rod", "rod", "#5d6b75", "Deformed bar, mild steel and binding wire"],
  ["cat-cement", "Cement", "cement", "#7b7f78", "Portland composite and ordinary Portland cement"],
  ["cat-bricks", "Bricks", "bricks", "#a5523b", "First-class bricks, picked jhama and concrete block"],
  ["cat-sand", "Sand", "sand", "#b08a3e", "Sylhet coarse sand and local filling sand"],
  ["cat-stone", "Stone", "stone", "#67727a", "Crushed stone chips and boulders"],
  ["cat-labor", "Labor", "labor", "#8a5a2b", "Daily wages, salaries and labor contracts"],
  ["cat-labor-wage", "Site wages", "labor", "#8a5a2b", "Wages paid directly to workers", "cat-labor"],
  ["cat-labor-contract", "Labor contract", "contract", "#8a5a2b", "Gang and sardar contracts", "cat-labor"],
  ["cat-mason", "Mason", "mason", "#9a6a4a", "Brickwork, plaster and casting contracts"],
  ["cat-electrical", "Electrical", "electrical", "#b3861f", "Cable, conduit, boards and electrician contracts"],
  ["cat-plumbing", "Plumbing", "plumbing", "#3b7893", "Pipe, fittings, pumps and sanitary ware"],
  ["cat-transport", "Transportation", "transport", "#5b6f4e", "Truck hire, trawler hire and unloading"],
  ["cat-land-purchase", "Land Purchase", "land", "#3f6b4d", "Purchase price paid to land owners"],
  ["cat-land-registration", "Land Registration", "registration", "#5a7f5c", "Stamp duty, registration fee and mutation"],
  ["cat-equipment", "Equipment", "equipment", "#8c4f35", "Mixer, vibrator, hoist and shuttering hire"],
  ["cat-tiles", "Tiles", "tiles", "#7a6a8a", "Floor and wall tiles, marble and granite"],
  ["cat-paint", "Paint", "paint", "#9b5470", "Putty, primer and finishing paint"],
  ["cat-consultancy", "Design & Approvals", "design", "#456a78", "Architect, structural design, soil test and plan approval"],
  ["cat-utilities", "Site Utilities", "utilities", "#7c7440", "Temporary power, water and site office"],
  ["cat-other", "Other Expenses", "other", "#77736a", "Costs that fit no other category"],
];

export const categories: ExpenseCategory[] = ROWS.map(
  ([id, name, icon, color, description, parentId]) => ({
    id,
    name,
    icon,
    color,
    description,
    parentId,
    active: true,
  }),
);
