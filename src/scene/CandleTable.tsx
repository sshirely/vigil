import type { LinkRecord } from "../core/types";
import { Candle } from "./Candle";

export const MAX_CANDLES = 60;
/** Candles per arc row (60 candles => 5 rows). */
export const ROW_CAPACITY = 12;
/** Radius of the front arc, and the radial gap between successive arcs. */
export const FRONT_RADIUS = 4;
export const ROW_GAP = 1.2;
/** Half-angle (radians) of every arc, measured from straight ahead. */
export const ARC_HALF_ANGLE = 0.95;
/** Z of the arcs' centre of curvature (towards the camera), so arcs bow away from it. */
export const ARC_CENTER_Z = 6;
/** Y of the table surface (candle bases sit on it). */
export const TABLE_Y = -0.9;
const TABLE_MARGIN = 0.7;
const TABLE_COLOR = "#2b2118";

export function rowCount(count: number): number {
  return Math.ceil(Math.max(count, 0) / ROW_CAPACITY);
}

/** Position of the i-th candle on concentric arcs facing the camera (x/z plane). */
export function candlePosition(index: number, count: number): [number, number, number] {
  const row = Math.floor(index / ROW_CAPACITY);
  const col = index % ROW_CAPACITY;
  const inRow = Math.min(ROW_CAPACITY, Math.max(count - row * ROW_CAPACITY, 1));
  const radius = FRONT_RADIUS + row * ROW_GAP;
  const t = inRow === 1 ? 0 : (col / (inRow - 1)) * 2 - 1; // -1..1 across the arc
  const angle = t * ARC_HALF_ANGLE;
  return [radius * Math.sin(angle), 0, ARC_CENTER_Z - radius * Math.cos(angle)];
}

/** Curved table surface: an annular sector under all candle arcs. */
function TableSurface({ rows }: { rows: number }) {
  const inner = FRONT_RADIUS - TABLE_MARGIN;
  const outer = FRONT_RADIUS + Math.max(rows - 1, 0) * ROW_GAP + TABLE_MARGIN;
  const half = ARC_HALF_ANGLE + 0.12;
  return (
    <mesh position={[0, TABLE_Y, ARC_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[inner, outer, 64, 1, Math.PI / 2 - half, half * 2]} />
      <meshStandardMaterial color={TABLE_COLOR} roughness={0.85} side={2} />
    </mesh>
  );
}

export function CandleTable({ links }: { links: LinkRecord[] }) {
  const shown = links.slice(0, MAX_CANDLES);
  return (
    <group>
      <TableSurface rows={Math.max(rowCount(shown.length), 1)} />
      {shown.map((link, i) => (
        <Candle key={link.id} link={link} position={candlePosition(i, shown.length)} />
      ))}
    </group>
  );
}
