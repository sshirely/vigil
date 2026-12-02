import { unified } from "unified";
import remarkParse from "remark-parse";
import type { ExtractionResult, LinkRecord } from "./types";

export const MAX_LINKS = 60;

const EXCLUDED_SCHEMES = ["mailto", "tel", "javascript", "data"];
const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;

/**
 * Returns false for fragment-only refs, excluded schemes (mailto, tel,
 * javascript, data) and any other non-http(s) absolute scheme.
 * Scheme-less (relative) refs are allowed.
 */
export function isSchemeAllowed(raw: string): boolean {
  const s = raw.trim();
  if (s === "" || s.startsWith("#")) return false;
  const m = SCHEME_RE.exec(s);
  if (!m) return true;
  const scheme = m[1].toLowerCase();
  if (EXCLUDED_SCHEMES.includes(scheme)) return false;
  return scheme === "http" || scheme === "https";
}

/**
 * Normalise a URL: scheme and host are case-folded, path case is preserved.
 * Relative URLs are resolved against baseUrl. Returns null when the URL
 * cannot be resolved to an absolute http(s) URL.
 */
export function normalizeUrl(raw: string, baseUrl?: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  try {
    const u = baseUrl ? new URL(s, baseUrl) : new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.href;
  } catch {
    return null;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function safeChar(code: number): string {
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

/** Lenient scan for <a ... href=...> attributes; tolerates malformed markup. */
function collectHtmlHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const tagRe = /<a(?=[\s/>])([^>]*)>?/gi;
  const attrRe = /(?:^|[\s/"'])href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html)) !== null) {
    const a = attrRe.exec(m[1]);
    if (!a) continue;
    const value = a[1] ?? a[2] ?? a[3];
    if (value !== undefined) hrefs.push(decodeEntities(value));
  }
  return hrefs;
}

interface MdNode {
  type: string;
  url?: string;
  identifier?: string;
  children?: MdNode[];
}

function collectMarkdownHrefs(markdown: string): string[] {
  const tree = unified().use(remarkParse).parse(markdown) as unknown as MdNode;
  const definitions = new Map<string, string>();
  const ordered: Array<{ url?: string; ref?: string }> = [];

  const walk = (node: MdNode): void => {
    if (node.type === "definition" && node.identifier && node.url !== undefined) {
      if (!definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    } else if (node.type === "link" && node.url !== undefined) {
      ordered.push({ url: node.url });
    } else if (node.type === "linkReference" && node.identifier) {
      ordered.push({ ref: node.identifier });
    }
    node.children?.forEach(walk);
  };
  walk(tree);

  const hrefs: string[] = [];
  for (const item of ordered) {
    const url = item.url ?? (item.ref !== undefined ? definitions.get(item.ref) : undefined);
    if (url !== undefined) hrefs.push(url);
  }
  return hrefs;
}

function buildResult(hrefs: string[], baseUrl?: string): ExtractionResult {
  const seen = new Set<string>();
  const links: LinkRecord[] = [];
  let discardedCount = 0;

  for (const href of hrefs) {
    if (!isSchemeAllowed(href)) continue;
    const url = normalizeUrl(href, baseUrl);
    if (url === null) {
      discardedCount++;
      continue;
    }
    if (seen.has(url)) continue;
    seen.add(url);
    if (links.length >= MAX_LINKS) {
      discardedCount++;
      continue;
    }
    links.push({
      id: crypto.randomUUID(),
      url,
      originalUrl: href.trim(),
      status: "Pending",
    });
  }
  return { links, discardedCount };
}

export function extractLinksFromHtml(html: string, baseUrl?: string): ExtractionResult {
  return buildResult(collectHtmlHrefs(html), baseUrl);
}

export function extractLinksFromMarkdown(markdown: string, baseUrl?: string): ExtractionResult {
  return buildResult(collectMarkdownHrefs(markdown), baseUrl);
}
