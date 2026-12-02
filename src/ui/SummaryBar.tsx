import { useVigilStore } from "../store/store";
import type { LinkRecord } from "../core/types";

export interface Summary {
  lit: number;
  snuffed: number;
  relit: number;
}

export function summarize(links: Pick<LinkRecord, "status">[]): Summary {
  let lit = 0;
  let snuffed = 0;
  let relit = 0;
  for (const l of links) {
    if (l.status === "Alive") lit++;
    else if (l.status === "Dead") snuffed++;
    else if (l.status === "Resurrected") relit++;
  }
  return { lit, snuffed, relit };
}

export function formatSummary(s: Summary): string {
  return `${s.lit} lit, ${s.snuffed} snuffed, ${s.relit} relit`;
}

export function SummaryBar() {
  const phase = useVigilStore((s) => s.phase);
  const links = useVigilStore((s) => s.links);

  if (phase !== "done") return null;

  return (
    <div role="status" aria-live="polite" className="text-sm text-amber-200">
      {formatSummary(summarize(links))}
    </div>
  );
}

export default SummaryBar;
