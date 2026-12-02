import { promises as dns } from "node:dns";
import { isIP } from "node:net";
import IPCIDR from "ip-cidr";

export type SsrfBlockReason = "INVALID_SCHEME" | "BLOCKED_IP";

/** Thrown when a URL or any of its resolved addresses must not be fetched. */
export class SsrfBlockedError extends Error {
  readonly reason: SsrfBlockReason;
  constructor(reason: SsrfBlockReason) {
    // Message carries only the reason code: never IPs or hostnames.
    super(reason);
    this.name = "SsrfBlockedError";
    this.reason = reason;
  }
}

const BLOCKED_CIDRS_V4 = [
  "127.0.0.0/8", // loopback
  "10.0.0.0/8", // private
  "172.16.0.0/12", // private
  "192.168.0.0/16", // private
  "169.254.0.0/16", // link-local / cloud metadata
];

const BLOCKED_CIDRS_V6 = [
  "::1/128", // loopback
  "fe80::/10", // link-local
];

const v4Ranges = BLOCKED_CIDRS_V4.map((c) => new IPCIDR(c));
const v6Ranges = BLOCKED_CIDRS_V6.map((c) => new IPCIDR(c));

/** Normalize an IPv6-mapped IPv4 address to its IPv4 string form. */
export function normalizeIp(ip: string): string {
  const trimmed = ip.trim().replace(/^\[|\]$/g, "");
  const dotted = /^(?:0{0,4}:){0,5}:?ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(trimmed);
  if (dotted) return dotted[1];
  // Hex form, e.g. ::ffff:c0a8:0101
  const hex = /^(?:0{0,4}:){0,5}:?ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(trimmed);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return trimmed;
}

/** Check whether an IPv4 or IPv6 address falls in any blocked CIDR. */
export function isBlockedIp(ip: string): boolean {
  const addr = normalizeIp(ip);
  const family = isIP(addr);
  if (family === 4) return v4Ranges.some((r) => r.contains(addr));
  if (family === 6) return v6Ranges.some((r) => r.contains(addr));
  // Not a valid IP literal: fail closed.
  return true;
}

/**
 * Validate a URL before making an outbound HTTP request.
 * Throws SsrfBlockedError if the URL or any resolved IP is in a blocked range.
 * Must be called before every request AND before every redirect hop.
 */
export async function assertSafe(url: string): Promise<void> {
  const parsed = new URL(url); // throws on invalid URL

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfBlockedError("INVALID_SCHEME");
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    const [v4, v6] = await Promise.all([
      dns.resolve4(host).catch(() => [] as string[]),
      dns.resolve6(host).catch(() => [] as string[]),
    ]);
    addresses = [...v4, ...v6];
  }

  for (const addr of addresses) {
    if (isBlockedIp(addr)) {
      throw new SsrfBlockedError("BLOCKED_IP");
    }
  }
}
