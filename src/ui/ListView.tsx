import type { LinkRecord, LinkStatus } from "../core/types";
import { useVigilStore } from "../store/store";

const STATUS_COLOUR: Partial<Record<LinkStatus, string>> = {
  Alive: "#f2a93b",
  Resurrected: "#7fd6ff",
  Dead: "#5b5870",
};
const NEUTRAL_COLOUR = "#9a97ab";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#7fd6ff] focus-visible:ring-offset-[#0b0a12]";

export function formatArchiveDate(ts?: string): string | null {
  if (!ts) return null;
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(ts);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? ts : d.toISOString().slice(0, 10);
}

function Row({ link }: { link: LinkRecord }) {
  const reviveLink = useVigilStore((s) => s.reviveLink);
  const colour = STATUS_COLOUR[link.status] ?? NEUTRAL_COLOUR;
  const date = formatArchiveDate(link.archiveTimestamp);

  return (
    <li
      role="listitem"
      className="flex flex-wrap items-center gap-3 border-b border-[#2a2838] py-2"
    >
      <span className="min-w-0 flex-1 break-all font-mono text-sm">{link.url}</span>
      <span
        aria-label={`${link.url}: ${link.status}`}
        className="inline-flex min-h-[44px] items-center rounded px-3 text-sm"
        style={{ color: colour, border: `1px solid ${colour}` }}
      >
        {link.status}
      </span>
      {link.status === "Resurrected" && link.archiveUrl && (
        <span className="flex items-center gap-2 text-sm">
          <a
            href={link.archiveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-[44px] items-center break-all font-mono underline ${FOCUS_RING}`}
            style={{ color: STATUS_COLOUR.Resurrected }}
          >
            {link.archiveUrl}
          </a>
          {date && <time dateTime={date}>{date}</time>}
        </span>
      )}
      {link.status === "Dead" && (
        <button
          type="button"
          onClick={() => void reviveLink(link.url)}
          aria-label={`Revive ${link.url}`}
          className={`min-h-[44px] min-w-[44px] rounded border border-current px-3 text-sm ${FOCUS_RING}`}
        >
          Revive
        </button>
      )}
    </li>
  );
}

export function ListView() {
  const visible = useVigilStore((s) => s.listViewVisible);
  const links = useVigilStore((s) => s.links);
  const progress = useVigilStore((s) => s.relightProgress);
  const relightAll = useVigilStore((s) => s.relightAll);

  if (!visible) return null;

  const deadCount = links.filter((l) => l.status === "Dead").length;
  const inProgress = progress !== null;

  return (
    <section aria-label="Link list">
      {(deadCount > 0 || inProgress) && (
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void relightAll()}
            disabled={inProgress}
            className={`min-h-[44px] min-w-[44px] rounded border border-current px-4 disabled:opacity-50 ${FOCUS_RING}`}
          >
            Relight all
          </button>
          {progress && (
            <span role="status" aria-live="polite" className="text-sm">
              {progress.done} of {progress.total} links processed
            </span>
          )}
        </div>
      )}
      <ul role="list" className="m-0 list-none p-0">
        {links.map((link) => (
          <Row key={link.id} link={link} />
        ))}
      </ul>
    </section>
  );
}

export default ListView;
