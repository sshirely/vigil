import { describe, it, expect, vi, beforeEach } from "vitest";

const resolve4 = vi.fn();
const resolve6 = vi.fn();
vi.mock("node:dns", () => ({ promises: { resolve4: (h: string) => resolve4(h), resolve6: (h: string) => resolve6(h) } }));

import { assertSafe, isBlockedIp, normalizeIp, SsrfBlockedError } from "../ssrf-guard";

describe("isBlockedIp", () => {
  it.each(["127.0.0.1", "192.168.1.1", "10.0.0.1", "172.16.0.1", "169.254.169.254", "::1", "fe80::1", "::ffff:192.168.1.1"])(
    "blocks %s",
    (ip) => expect(isBlockedIp(ip)).toBe(true),
  );

  it.each(["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.32.0.1"])("allows %s", (ip) =>
    expect(isBlockedIp(ip)).toBe(false),
  );

  it("blocks hex-form mapped addresses", () => {
    expect(isBlockedIp("::ffff:c0a8:0101")).toBe(true);
  });
});

describe("normalizeIp", () => {
  it("unwraps IPv6-mapped IPv4", () => {
    expect(normalizeIp("::ffff:192.168.1.1")).toBe("192.168.1.1");
  });
  it("leaves other addresses unchanged", () => {
    expect(normalizeIp("8.8.8.8")).toBe("8.8.8.8");
    expect(normalizeIp("fe80::1")).toBe("fe80::1");
  });
});

describe("assertSafe", () => {
  beforeEach(() => {
    resolve4.mockReset();
    resolve6.mockReset();
    resolve4.mockResolvedValue([]);
    resolve6.mockResolvedValue([]);
  });

  it("rejects non-http schemes without DNS lookup", async () => {
    await expect(assertSafe("ftp://example.com/x")).rejects.toBeInstanceOf(SsrfBlockedError);
    await expect(assertSafe("file:///etc/passwd")).rejects.toBeInstanceOf(SsrfBlockedError);
    expect(resolve4).not.toHaveBeenCalled();
    expect(resolve6).not.toHaveBeenCalled();
  });

  it("allows hosts resolving to public IPs", async () => {
    resolve4.mockResolvedValue(["93.184.216.34"]);
    await expect(assertSafe("https://example.com")).resolves.toBeUndefined();
  });

  it("blocks when an A record is private", async () => {
    resolve4.mockResolvedValue(["8.8.8.8", "10.0.0.1"]);
    await expect(assertSafe("https://evil.test")).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it("blocks when only the AAAA record is blocked", async () => {
    resolve4.mockResolvedValue(["8.8.8.8"]);
    resolve6.mockResolvedValue(["::ffff:127.0.0.1"]);
    await expect(assertSafe("https://evil.test")).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it("blocks IP-literal URLs", async () => {
    await expect(assertSafe("http://169.254.169.254/latest/meta-data")).rejects.toBeInstanceOf(SsrfBlockedError);
    await expect(assertSafe("http://[::1]/")).rejects.toBeInstanceOf(SsrfBlockedError);
  });

  it("does not leak IPs or hostnames in the error message", async () => {
    resolve4.mockResolvedValue(["10.1.2.3"]);
    const err = await assertSafe("https://secret-host.internal").catch((e) => e);
    expect(err).toBeInstanceOf(SsrfBlockedError);
    expect(err.message).not.toContain("10.1.2.3");
    expect(err.message).not.toContain("secret-host");
  });
});
