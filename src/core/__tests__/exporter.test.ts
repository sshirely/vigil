import { describe, it, expect } from "vitest";
import yaml from "js-yaml";
import { generateFixedMarkdown, generateReport, generateGitHubAction } from "../exporter";
import type { LinkRecord } from "../types";

function rec(p: Partial<LinkRecord> & { url: string }): LinkRecord {
  return { id: p.url, originalUrl: p.url, status: "Pending", ...p };
}

describe("generateFixedMarkdown", () => {
  it("substitutes Dead link that has an archive", () => {
    const md = "See [x](https://dead.example/a) now";
    const out = generateFixedMarkdown(md, [
      rec({ url: "https://dead.example/a", status: "Dead", archiveUrl: "https://web.archive.org/web/1/https://dead.example/a" }),
    ]);
    expect(out).toBe("See [x](https://web.archive.org/web/1/https://dead.example/a) now");
  });

  it("leaves Alive links unchanged", () => {
    const md = "[x](https://ok.example/a)";
    expect(generateFixedMarkdown(md, [rec({ url: "https://ok.example/a", status: "Alive" })])).toBe(md);
  });

  it("retains original when Dead with no archive", () => {
    const md = "[x](https://dead.example/a)";
    expect(generateFixedMarkdown(md, [rec({ url: "https://dead.example/a", status: "Dead" })])).toBe(md);
  });
});

describe("generateReport", () => {
  it("lists status labels with archive URL or fallback text", () => {
    const report = generateReport([
      rec({ url: "https://a.example", status: "Dead", archiveUrl: "https://web.archive.org/web/1/https://a.example" }),
      rec({ url: "https://b.example", status: "Dead" }),
      rec({ url: "https://c.example", status: "Unknown" }),
      rec({ url: "https://d.example", status: "Alive" }),
    ]);
    expect(report).toContain("https://a.example");
    expect(report).toContain("Dead");
    expect(report).toContain("Unknown");
    expect(report).toContain("https://web.archive.org/web/1/https://a.example");
    expect(report).toContain("No snapshot available");
    expect(report).not.toContain("https://d.example");
  });
});

describe("generateGitHubAction", () => {
  it("is valid YAML with a pull_request trigger and a link-check step", () => {
    const doc = yaml.load(generateGitHubAction()) as any;
    // YAML 1.1 parsers may read `on` as boolean true; js-yaml 4 keeps it a string.
    const on = doc.on ?? doc[true as any];
    expect(on).toHaveProperty("pull_request");
    const steps = Object.values(doc.jobs).flatMap((j: any) => j.steps);
    expect(steps.some((s: any) => /link/i.test(`${s.name ?? ""} ${s.uses ?? ""}`))).toBe(true);
  });
});
