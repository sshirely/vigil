import { useEffect, useId, useRef, useState } from "react";
import { generateFixedMarkdown, generateGitHubAction, generateReport } from "../core/exporter";
import type { LinkRecord } from "../core/types";
import { useVigilStore } from "../store/store";

export interface ExportFile {
  filename: string;
  content: string;
  mime: string;
}

export const FIXED_FILENAME = "vigil-fixed.md";
export const REPORT_FILENAME = "vigil-report.md";
export const ACTION_FILENAME = "vigil-link-check.yml";

/** Pure: decide which files an export produces. */
export function buildExportFiles(
  originalMarkdown: string,
  links: LinkRecord[],
  includeGitHubAction: boolean,
): ExportFile[] {
  const files: ExportFile[] = [
    {
      filename: FIXED_FILENAME,
      content: generateFixedMarkdown(originalMarkdown, links),
      mime: "text/markdown;charset=utf-8",
    },
    {
      filename: REPORT_FILENAME,
      content: generateReport(links),
      mime: "text/markdown;charset=utf-8",
    },
  ];
  if (includeGitHubAction) {
    files.push({
      filename: ACTION_FILENAME,
      content: generateGitHubAction(),
      mime: "text/yaml;charset=utf-8",
    });
  }
  return files;
}

/** Trigger browser downloads for all files at once (Blob + temporary anchor). */
export function downloadFiles(files: ExportFile[], doc: Document = document): void {
  for (const f of files) {
    const url = URL.createObjectURL(new Blob([f.content], { type: f.mime }));
    const a = doc.createElement("a");
    a.href = url;
    a.download = f.filename;
    a.style.display = "none";
    doc.body.appendChild(a);
    a.click();
    doc.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

const FOCUSABLE = 'button, input, [href], [tabindex]:not([tabindex="-1"])';

export function ExportPanel() {
  const open = useVigilStore((s) => s.exportModalOpen);
  const close = useVigilStore((s) => s.closeExportModal);
  const [withAction, setWithAction] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open, close]);

  if (!open) return null;

  const onExport = () => {
    const { inputText, links } = useVigilStore.getState();
    downloadFiles(buildExportFiles(inputText, links, withAction));
    close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md rounded border border-white/10 bg-[#0b0a14] p-6 text-stone-200 shadow-xl"
      >
        <h2 id={titleId} className="font-display text-2xl text-amber-200">
          Export
        </h2>
        <p id={descId} className="mt-2 font-body text-base">
          You'll get your Markdown with archive links swapped in, and a report of what's gone dark.
        </p>
        <label className="mt-4 flex min-h-[44px] cursor-pointer items-center gap-3 font-body text-base">
          <input
            type="checkbox"
            checked={withAction}
            onChange={(e) => setWithAction(e.target.checked)}
            className="h-6 w-6 accent-amber-200"
          />
          Also download a GitHub Action that checks links on pull requests
        </label>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={close}
            className="min-h-[44px] min-w-[44px] rounded border border-white/20 px-4 font-display text-stone-200 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onExport}
            className="min-h-[44px] min-w-[44px] rounded border border-amber-200 bg-amber-200/10 px-4 font-display text-amber-200 hover:bg-amber-200/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            Export
          </button>
        </div>
      </div>
    </div>
  );
}

export default ExportPanel;
