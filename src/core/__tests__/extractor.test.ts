import { describe, it, expect } from "vitest";
import {
  extractLinksFromHtml,
  extractLinksFromMarkdown,
  normalizeUrl,
  isSchemeAllowed,
} from "../extractor";

const urls = (r: { links: { url: string }[] }) => r.links.map((l) => l.url);

describe("normalizeUrl / isSchemeAllowed", () => {
  it("lowercases scheme and host, preserves path case", () => {
    expect(normalizeUrl("HTTP://Example.COM/Path/CaSe")).toBe("http://example.com/Path/CaSe");
  });
  it("rejects excluded schemes and fragments", () => {
    for (const s of ["mailto:a@b.c", "tel:123", "javascript:void(0)", "data:text/plain,x", "#top"]) {
      expect(isSchemeAllowed(s)).toBe(false);
    }
    expect(isSchemeAllowed("https://a.com")).toBe(true);
    expect(isSchemeAllowed("/rel")).toBe(true);
  });
});

describe("extractLinksFromHtml", () => {
  it("extracts absolute links and dedupes by normalised URL", () => {
    const r = extractLinksFromHtml(
      '<a href="HTTP://Example.com/A">x</a><a href="http://example.com/A">y</a><a href="http://example.com/a">z</a>'
    );
    expect(urls(r)).toEqual(["http://example.com/A", "http://example.com/a"]);
    expect(r.links[0].status).toBe("Pending");
    expect(r.links[0].originalUrl).toBe("HTTP://Example.com/A");
  });

  it("resolves relative URLs against base", () => {
    const r = extractLinksFromHtml('<a href="/x">x</a><a href="y">y</a>', "https://site.com/dir/page");
    expect(urls(r)).toEqual(["https://site.com/x", "https://site.com/dir/y"]);
    expect(r.discardedCount).toBe(0);
  });

  it("discards and counts relative URLs without base", () => {
    const r = extractLinksFromHtml('<a href="/x">x</a><a href="http://a.com">a</a>');
    expect(urls(r)).toEqual(["http://a.com/"]);
    expect(r.discardedCount).toBe(1);
  });

  it("ignores fragment-only and mailto/tel/javascript/data hrefs", () => {
    const r = extractLinksFromHtml(
      '<a href="#top">1</a><a href="mailto:a@b.c">2</a><a href="tel:1">3</a><a href="javascript:x()">4</a><a href="data:text/html,hi">5</a><a href="http://ok.com">ok</a>',
      "http://base.com"
    );
    expect(urls(r)).toEqual(["http://ok.com/"]);
    expect(r.discardedCount).toBe(0);
  });

  it("tolerates malformed tags", () => {
    const r = extractLinksFromHtml(
      "<a href='http://one.com'>unclosed <a href=http://two.com/x><div <a href=\"http://three.com\"  <a>no href</a><a href=\"http://four.com"
    );
    expect(urls(r)).toEqual(
      expect.arrayContaining(["http://one.com/", "http://two.com/x", "http://three.com/"])
    );
  });

  it("decodes HTML entities in hrefs", () => {
    const r = extractLinksFromHtml('<a href="http://a.com/?x=1&amp;y=2">a</a>');
    expect(urls(r)).toEqual(["http://a.com/?x=1&y=2"]);
  });
});

describe("extractLinksFromMarkdown", () => {
  it("extracts inline links and autolinks", () => {
    const r = extractLinksFromMarkdown("[a](http://a.com) and <http://b.com/Q>");
    expect(urls(r)).toEqual(["http://a.com/", "http://b.com/Q"]);
  });

  it("resolves CommonMark reference-style links", () => {
    const md = "See [one][1], [two] and [three][x].\n\n[1]: http://one.com/p\n[two]: http://two.com\n[unused]: http://unused.com\n";
    const r = extractLinksFromMarkdown(md);
    expect(urls(r)).toEqual(["http://one.com/p", "http://two.com/"]);
  });

  it("excludes mailto and fragment links, resolves relative with base", () => {
    const md = "[m](mailto:a@b.c) [f](#sec) [r](/doc) [h](https://h.com)";
    const r = extractLinksFromMarkdown(md, "https://base.com");
    expect(urls(r)).toEqual(["https://base.com/doc", "https://h.com/"]);
  });

  it("discards relative links without base", () => {
    const r = extractLinksFromMarkdown("[r](/doc)");
    expect(r.links).toHaveLength(0);
    expect(r.discardedCount).toBe(1);
  });

  it("truncates 61 links to 60 and counts 1 discarded", () => {
    const md = Array.from({ length: 61 }, (_, i) => `[l${i}](http://example.com/${i})`).join("\n\n");
    const r = extractLinksFromMarkdown(md);
    expect(r.links).toHaveLength(60);
    expect(r.discardedCount).toBe(1);
    expect(r.links[0].url).toBe("http://example.com/0");
    expect(r.links[59].url).toBe("http://example.com/59");
  });
});
