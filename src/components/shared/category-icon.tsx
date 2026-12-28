import {
  Banknote,
  BrickWall,
  CircleEllipsis,
  Construction,
  DraftingCompass,
  FileSignature,
  Grid3x3,
  Hammer,
  HardHat,
  Landmark,
  LandPlot,
  type LucideIcon,
  Mountain,
  Package,
  PaintRoller,
  Pickaxe,
  PlugZap,
  RulerDimensionLine,
  Shovel,
  Trees,
  Truck,
  UtilityPole,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  rod: RulerDimensionLine,
  cement: Package,
  bricks: BrickWall,
  sand: Shovel,
  stone: Mountain,
  labor: HardHat,
  contract: FileSignature,
  mason: Hammer,
  electrical: PlugZap,
  plumbing: Wrench,
  transport: Truck,
  land: LandPlot,
  registration: Landmark,
  equipment: Construction,
  tiles: Grid3x3,
  paint: PaintRoller,
  design: DraftingCompass,
  utilities: UtilityPole,
  excavation: Pickaxe,
  garden: Trees,
  finance: Banknote,
  other: CircleEllipsis,
};

export const CATEGORY_COLORS = ["#5d6b75", "#7b7f78", "#a5523b", "#b08a3e", "#8a5a2b", "#3b7893", "#5b6f4e", "#3f6b4d", "#8c4f35", "#7a6a8a", "#9b5470", "#456a78"];

export function CategoryIcon({ icon, color, className }: { icon: string; color: string; className?: string }) {
  const Icon = CATEGORY_ICONS[icon] ?? CircleEllipsis;
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-sm", className)}
      style={{ color: `color-mix(in oklab, ${color} var(--swatch-strength), white)`, backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)` }}
    >
      <Icon className="size-[58%]" strokeWidth={2} />
    </span>
  );
}
