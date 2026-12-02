import type { LinkRecord } from "./types";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

/**
 * Substitute Dead/Resurrected links in the original Markdown with their
 * archive URL. Alive links and Dead links without an archive URL are
 * left unchanged.
 */
export function generateFixedMarkdown(originalMarkdown: string, links: LinkRecord[]): string {
  const map = new Map<string, string>();
  for (const l of links) {
    if ((l.status !== "Dead" && l.status !== "Resurrected") || !l.archiveUrl) continue;
    for (const key of [l.originalUrl, l.url]) {
      if (key && !map.has(key)) map.set(key, l.archiveUrl);
    }
  }
  if (map.size === 0) return originalMarkdown;

  // Longest first so a URL that prefixes another cannot shadow it.
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  const re = new RegExp(`(?<=^|[\\s(<\\["':])(?:${keys.join("|")})(?=$|[\\s)>\\]"'<])`, "g");
  return originalMarkdown.replace(re, (m) => map.get(m) ?? m);
}

/** Markdown report listing Dead and Unknown links. */
export function generateReport(links: LinkRecord[]): string {
  const rows = links.filter(
    (l) =>
      l.status === "Dead" ||
      l.status === "Unknown" ||
      (l.status === "Resurrected" && l.archiveUrl),
  );
  const lines: string[] = ["# Vigil Dead Link Report", ""];
  if (rows.length === 0) {
    lines.push("No dead or unknown links found.", "");
    return lines.join("\n");
  }
  for (const l of rows) {
    lines.push(`- **URL:** ${l.originalUrl || l.url}`);
    lines.push(`  - **Status:** ${l.status}`);
    lines.push(`  - **Archive:** ${l.archiveUrl ?? "No snapshot available"}`);
  }
  lines.push("");
  return lines.join("\n");
}

/** GitHub Actions workflow that checks links on pull requests. */
export function generateGitHubAction(): string {
  return `name: Link Check

on:
  pull_request:
    paths:
      - "**/*.md"

jobs:
  link-check:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Check links
        uses: lycheeverse/lychee-action@v2
        with:
          args: --no-progress "**/*.md"
          fail: true
`;
}
