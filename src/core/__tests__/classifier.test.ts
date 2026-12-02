import { describe, it, expect } from "vitest";
import { classifyResponse } from "../classifier";

describe("classifyResponse", () => {
  it("2xx is Alive", () => expect(classifyResponse(200, null)).toBe("Alive"));
  it("404 is Dead", () => expect(classifyResponse(404, null)).toBe("Dead"));
  it("410 is Dead", () => expect(classifyResponse(410, null)).toBe("Dead"));
  it("NXDOMAIN is Dead", () => expect(classifyResponse(null, "NXDOMAIN")).toBe("Dead"));
  it("TCP_REFUSED is Dead", () => expect(classifyResponse(null, "TCP_REFUSED")).toBe("Dead"));
  it("TIMEOUT is Unknown", () => expect(classifyResponse(null, "TIMEOUT")).toBe("Unknown"));
  it("429 is Unknown", () => expect(classifyResponse(429, null)).toBe("Unknown"));
  it("503 is Unknown", () => expect(classifyResponse(503, null)).toBe("Unknown"));
  it("403 is Unknown", () => expect(classifyResponse(403, null)).toBe("Unknown"));
  it("REDIRECT_LIMIT is Unknown", () => expect(classifyResponse(null, "REDIRECT_LIMIT")).toBe("Unknown"));
  it("SSRF_BLOCKED is Unknown", () => expect(classifyResponse(null, "SSRF_BLOCKED")).toBe("Unknown"));
});
