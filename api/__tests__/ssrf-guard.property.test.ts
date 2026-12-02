import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { isBlockedIp, normalizeIp } from "../ssrf-guard";

// Feature: vigil, Property 6: SSRF blocked-range rejection
// **Validates: Requirements 4.1, 4.2, 4.5**

const octet = fc.integer({ min: 0, max: 255 });
const group = fc.integer({ min: 0, max: 0xffff });
const hex = (n: number) => n.toString(16);

const blockedV4 = fc.oneof(
  fc.tuple(octet, octet, octet).map(([b, c, d]) => [127, b, c, d]), // 127.0.0.0/8
  fc.tuple(octet, octet, octet).map(([b, c, d]) => [10, b, c, d]), // 10.0.0.0/8
  fc.tuple(fc.integer({ min: 16, max: 31 }), octet, octet).map(([b, c, d]) => [172, b, c, d]), // 172.16.0.0/12
  fc.tuple(octet, octet).map(([c, d]) => [192, 168, c, d]), // 192.168.0.0/16
  fc.tuple(octet, octet).map(([c, d]) => [169, 254, c, d]), // 169.254.0.0/16
);

// fe80::/10 covers first group 0xfe80..0xfebf
const linkLocalV6 = fc
  .tuple(fc.integer({ min: 0xfe80, max: 0xfebf }), group, group, group, group, group, group, group)
  .map(([a, ...rest]) => [a, ...rest].map(hex).join(":"));

const loopbackV6 = fc.constantFrom("::1", "0:0:0:0:0:0:0:1", "[::1]");

const mappedDotted = blockedV4.map((o) => `::ffff:${o.join(".")}`);
const mappedHex = blockedV4.map(([a, b, c, d]) => `::ffff:${hex(a * 256 + b)}:${hex(c * 256 + d)}`);

const runs = { numRuns: 200 };

describe("Property 6: SSRF blocked-range rejection", () => {
  it("blocks every IPv4 address in a blocked CIDR", () => {
    fc.assert(fc.property(blockedV4, (o) => isBlockedIp(o.join("."))), runs);
  });

  it("blocks IPv6 loopback and fe80::/10 link-local addresses", () => {
    fc.assert(fc.property(fc.oneof(loopbackV6, linkLocalV6), (ip) => isBlockedIp(ip)), runs);
  });

  it("blocks ::ffff: IPv4-mapped variants (dotted and hex) of blocked IPv4 addresses", () => {
    fc.assert(
      fc.property(fc.oneof(mappedDotted, mappedHex), (ip) => {
        expect(normalizeIp(ip)).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
        return isBlockedIp(ip);
      }),
      runs,
    );
  });
});

// Feature: vigil, Property 7: SSRF public-IP acceptance
// **Validates: Requirements 4.2**

const inBlockedV4 = (ip: string): boolean => {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 127 ||
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
};

describe("Property 7: SSRF public-IP acceptance", () => {
  it("allows every IPv4 address outside the blocked CIDRs", () => {
    fc.assert(
      fc.property(fc.ipV4().filter((ip) => !inBlockedV4(ip)), (ip) => isBlockedIp(ip) === false),
      runs,
    );
  });
});
