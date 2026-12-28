import { t } from "@/i18n";
import { cn } from "@/lib/utils";

const FLOORS: Record<string, number> = { Residential: 6, Apartment: 9, Commercial: 5, Hotel: 8, Hospital: 7 };
const WIDTH = 320;
const HEIGHT = 160;
const GROUND = 142;

const hash = (text: string) => [...text].reduce((total, char) => (total * 31 + char.charCodeAt(0)) % 997, 7);

/**
 * A front elevation drawn from the project's type and progress. Floors that are
 * built are solid; the rest stay as drawing lines.
 */
export function BuildingElevation({ id, type, progress, className }: { id: string; type: string; progress: number; className?: string }) {
  const seed = hash(id);
  const shed = type === "Industrial" || type === "Warehouse" || type === "Infrastructure";
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMax slice" role="img" aria-label={t("{0} elevation, {1}% built", t(type), Math.round(progress))} className={cn("block w-full bg-(--drawing-paper)", className)}>
      <g stroke="var(--drawing-grid)" strokeWidth="0.75">
        {Array.from({ length: 9 }, (_, index) => (
          <line key={index} x1={index * 40} x2={index * 40} y1="0" y2={GROUND} />
        ))}
        {Array.from({ length: 4 }, (_, index) => (
          <line key={index} x1="0" x2={WIDTH} y1={GROUND - 40 * (index + 1) + 18} y2={GROUND - 40 * (index + 1) + 18} />
        ))}
      </g>
      {shed ? <Shed progress={progress} bays={6 + (seed % 3)} /> : <Block progress={progress} floors={FLOORS[type] ?? 5} bays={4 + (seed % 3)} />}
      <rect x="0" y={GROUND} width={WIDTH} height={HEIGHT - GROUND} fill="var(--drawing-ground)" />
      <line x1="0" x2={WIDTH} y1={GROUND} y2={GROUND} stroke="var(--drawing-line)" strokeWidth="1.25" />
    </svg>
  );
}

function Block({ progress, floors, bays }: { progress: number; floors: number; bays: number }) {
  const floorHeight = Math.min(18, 118 / floors);
  const bayWidth = 24;
  const left = (WIDTH - bays * bayWidth) / 2;
  const built = Math.round((progress / 100) * floors);
  return (
    <g>
      {Array.from({ length: floors }, (_, floor) => {
        const y = GROUND - (floor + 1) * floorHeight;
        const solid = floor < built;
        return (
          <g key={floor}>
            <rect x={left} y={y} width={bays * bayWidth} height={floorHeight} fill={solid ? "var(--drawing-wall)" : "none"} stroke={solid ? "var(--drawing-seam)" : "var(--drawing-outline)"} strokeWidth="0.75" strokeDasharray={solid ? undefined : "3 2"} />
            {Array.from({ length: bays }, (_, bay) => (
              <rect
                key={bay}
                x={left + bay * bayWidth + 7}
                y={y + floorHeight * 0.28}
                width="10"
                height={floorHeight * (floor === 0 ? 0.72 : 0.46)}
                fill={solid ? "var(--drawing-window)" : "none"}
                stroke={solid ? "none" : "var(--drawing-sketch)"}
                strokeWidth="0.5"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

function Shed({ progress, bays }: { progress: number; bays: number }) {
  const bayWidth = 30;
  const left = (WIDTH - bays * bayWidth) / 2;
  const eave = GROUND - 46;
  const built = Math.round((progress / 100) * bays);
  return (
    <g>
      {Array.from({ length: bays }, (_, bay) => {
        const x = left + bay * bayWidth;
        const solid = bay < built;
        return (
          <g key={bay}>
            <path d={`M${x} ${GROUND}V${eave}L${x + bayWidth} ${eave - 20}V${GROUND}Z`} fill={solid ? "var(--drawing-wall)" : "none"} stroke={solid ? "var(--drawing-seam)" : "var(--drawing-outline)"} strokeWidth="0.75" strokeDasharray={solid ? undefined : "3 2"} />
            <rect x={x + 7} y={GROUND - 22} width="16" height="22" fill={solid ? "var(--drawing-window)" : "none"} stroke={solid ? "none" : "var(--drawing-sketch)"} strokeWidth="0.5" />
          </g>
        );
      })}
    </g>
  );
}
