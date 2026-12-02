# Design Document

## Overview

Vigil is a browser-based, single-page application that finds dead hyperlinks in a web page or Markdown document and revives them using Internet Archive (Wayback Machine) snapshots. Users paste a URL or Markdown text; Vigil extracts links, checks each one for liveness, and displays results as a 3D candle table — lit candles are live links, snuffed candles are dead links, ghost-blue flames are resurrected links. Users can export fixed Markdown and a dead-link report. No login, no paid API keys.

The system is composed of:
- A **React/TypeScript SPA** (Vite) served as static assets from Vercel
- **Three Vercel serverless functions** (`/api/extract`, `/api/check-links`, `/api/snapshot`) that perform all network I/O
- A **pure TypeScript core** (`/src/core`) for extraction, classification, and export logic
- A **react-three-fiber scene** (`/src/scene`) for the 3D candle rendering
- A **React UI layer** (`/src/ui`) for input, list view, summary, export, and the Keeper voice

All network-facing code — HTTP requests, DNS resolution, SSRF validation — lives exclusively in `/api`. The browser never makes outbound requests to third-party URLs directly.

---

## Architecture

### System Architecture

```mermaid
graph TD
    Browser["Browser (React SPA)"]

    subgraph Vercel_Edge["Vercel (Static + Serverless)"]
        Static["Static Assets\n(Vite build)"]
        API_Extract["/api/extract\nPage_Fetcher"]
        API_Check["/api/check-links\nLink_Checker"]
        API_Snapshot["/api/snapshot\nSnapshot_Fetcher"]
    end

    subgraph External["External Services"]
        TargetURL["Target Website"]
        WaybackAPI["Wayback Machine\nAvailability API"]
    end

    Browser -->|"GET /"| Static
    Browser -->|"POST /api/extract\n{ url }"| API_Extract
    Browser -->|"POST /api/check-links\n{ urls[] }"| API_Check
    Browser -->|"GET /api/snapshot?url="| API_Snapshot

    API_Extract -->|"HTTP GET (SSRF-guarded)"| TargetURL
    API_Check -->|"HTTP HEAD/GET (SSRF-guarded)"| TargetURL
    API_Snapshot -->|"GET availability"| WaybackAPI
```

### Component Map

```mermaid
graph LR
    subgraph src_core["/src/core"]
        extractor["extractor.ts\nLink_Extractor"]
        classifier["classifier.ts\nstatus classification"]
        exporter["exporter.ts\nExport_Module"]
        types["types.ts\nshared TS types"]
    end

    subgraph api["/api"]
        apiFetch["extract.ts\nPage_Fetcher"]
        apiCheck["check-links.ts\nLink_Checker"]
        apiSnap["snapshot.ts\nSnapshot_Fetcher"]
        ssrf["ssrf-guard.ts\nSSRF_Guard"]
    end

    subgraph src_scene["/src/scene"]
        Scene["Scene.tsx\ncanvas root"]
        CandleTable["CandleTable.tsx\nlayout"]
        Candle["Candle.tsx\nprimitive + flame"]
        useCandleAnim["useCandleAnimation.ts\nanimation hook"]
    end

    subgraph src_ui["/src/ui"]
        App["App.tsx\nroot"]
        InputPanel["InputPanel.tsx"]
        ListView["ListView.tsx\nList_View"]
        KeeperBanner["KeeperBanner.tsx"]
        SummaryBar["SummaryBar.tsx"]
        ExportPanel["ExportPanel.tsx"]
    end

    subgraph src_store["/src/store"]
        store["store.ts\nZustand"]
    end

    App --> InputPanel
    App --> Scene
    App --> ListView
    App --> KeeperBanner
    App --> SummaryBar
    App --> ExportPanel

    Scene --> CandleTable
    CandleTable --> Candle
    Candle --> useCandleAnim

    InputPanel -->|"calls"| apiFetch
    InputPanel -->|"calls"| apiCheck
    ListView -->|"calls"| apiSnap

    apiFetch --> ssrf
    apiCheck --> ssrf
    apiCheck --> classifier
    extractor --> types
    exporter --> types

    App --> store
    Scene --> store
    ListView --> store
```

### Data Flow: Scan

```mermaid
sequenceDiagram
    participant U as User
    participant UI as InputPanel
    participant Store as Zustand Store
    participant FE as /api/extract
    participant EX as Link_Extractor (core)
    participant CK as /api/check-links
    participant SC as Scene / ListView

    U->>UI: Submit URL or Markdown
    alt URL input
        UI->>FE: POST /api/extract { url }
        FE-->>UI: { html }
    end
    UI->>EX: extractLinks(html | markdown)
    EX-->>UI: LinkRecord[] (≤60)
    UI->>Store: setScanLinks(links)
    SC->>Store: render pending candles

    loop batches of ≤10 URLs
        UI->>CK: POST /api/check-links { urls[] }
        CK-->>UI: LinkStatusResult[]
        UI->>Store: updateLinkStatuses(results)
        SC->>Store: animate each candle
    end
```

### Data Flow: Revive

```mermaid
sequenceDiagram
    participant U as User
    participant UI as ListView / Scene
    participant Store as Zustand Store
    participant SN as /api/snapshot

    U->>UI: Click Dead candle or revival button
    UI->>Store: setReviving(url)
    UI->>SN: GET /api/snapshot?url=...
    alt snapshot found
        SN-->>UI: { timestamp, archiveUrl }
        UI->>Store: setResurrected(url, archiveUrl)
    else no snapshot
        SN-->>UI: { archiveUrl: null }
        UI->>Store: setNoArchive(url)
    else network error
        SN-->>UI: HTTP 5xx / timeout
        UI->>Store: setRevivalError(url)
    end
```

### Data Flow: Export

```mermaid
sequenceDiagram
    participant U as User
    participant UI as ExportPanel
    participant EX as Export_Module (core)

    U->>UI: Click Export
    UI->>EX: generateFixedMarkdown(originalMd, links)
    EX-->>UI: fixedMarkdown string
    UI->>EX: generateReport(links)
    EX-->>UI: reportMarkdown string
    opt GitHub Action export opted-in
        UI->>EX: generateGitHubAction()
        EX-->>UI: yamlString
    end
    UI->>Browser: download(fixedMarkdown)
    UI->>Browser: download(reportMarkdown)
```

### Link Status State Machine

```mermaid
stateDiagram-v2
    [*] --> Pending : link extracted
    Pending --> Checking : batch sent to Link_Checker
    Checking --> Alive : HTTP 2xx (direct or ≤5 redirects)
    Checking --> Dead : HTTP 404/410 | NXDOMAIN | TCP refused
    Checking --> Unknown : timeout | 429 | 5xx | 403 | >5 redirects
    Dead --> Reviving : user triggers revival
    Reviving --> Resurrected : Wayback snapshot found
    Reviving --> Dead : no snapshot found
    Reviving --> Dead : revival network error
    Unknown --> [*] : terminal — never reclassified as Dead
```

---

## Components and Interfaces

### API Contracts

#### `POST /api/extract`

**Request:**
```json
{ "url": "https://example.com/page" }
```

**Response (200):**
```json
{ "html": "<html>...</html>" }
```

**Response (400):**
```json
{ "error": "INVALID_URL", "message": "Scheme not supported" }
```

**Response (403):**
```json
{ "error": "SSRF_BLOCKED", "message": "Request blocked" }
```

**Response (502):**
```json
{ "error": "FETCH_FAILED", "message": "Could not retrieve the page" }
```

Constraints: response body capped at 2 MB; SSRF_Guard applied before fetch; 6 s timeout.

---

#### `POST /api/check-links`

**Request:**
```json
{ "urls": ["https://example.com", "https://dead.example.org"] }
```

**Response (200):** Stream of newline-delimited JSON (NDJSON), one object per URL:
```json
{ "url": "https://example.com", "status": "Alive" }
{ "url": "https://dead.example.org", "status": "Dead" }
```

Constraints: max 10 URLs per request; concurrency 6; SSRF_Guard per URL and per redirect hop; 6 s timeout per URL; User-Agent header sent on every request.

---

#### `GET /api/snapshot?url=<encoded-url>`

**Response (200) — snapshot found:**
```json
{ "url": "https://example.com", "archiveUrl": "https://web.archive.org/web/20230101120000/https://example.com", "timestamp": "20230101120000" }
```

**Response (200) — no snapshot:**
```json
{ "url": "https://example.com", "archiveUrl": null, "timestamp": null }
```

**Response (504):**
```json
{ "error": "WAYBACK_TIMEOUT", "message": "Archive could not be reached" }
```

Constraints: Wayback_API query uses `closest=now`; 6 s timeout; successful responses cached in-process (Map keyed by URL) for session duration; minimum 1 s enforced between consecutive outbound Wayback requests in the browser via store throttling.

---

### Module: `/src/core/extractor.ts`

```typescript
/**
 * Extract unique absolute URLs from HTML or Markdown input.
 * Applies deduplication, scheme filtering, and the 60-link cap.
 */
export function extractLinksFromHtml(
  html: string,
  baseUrl?: string
): ExtractionResult;

export function extractLinksFromMarkdown(
  markdown: string,
  baseUrl?: string
): ExtractionResult;

/** Shared internal helpers (exported for testing) */
export function normalizeUrl(url: string, base?: string): string | null;
export function isSchemeAllowed(url: string): boolean;
```

---

### Module: `/src/core/classifier.ts`

```typescript
/**
 * Classify an HTTP response code and error type into a LinkStatus.
 * Pure function — no network I/O.
 */
export function classifyResponse(
  statusCode: number | null,
  errorType: HttpErrorType | null
): LinkStatus;
```

---

### Module: `/src/core/exporter.ts`

```typescript
/**
 * Substitute dead/resurrected links in original Markdown with archive URLs.
 * Alive link URLs are never modified.
 */
export function generateFixedMarkdown(
  originalMarkdown: string,
  links: LinkRecord[]
): string;

/**
 * Produce a dead-link report Markdown listing Dead and Unknown links.
 */
export function generateReport(links: LinkRecord[]): string;

/**
 * Produce a GitHub Actions YAML workflow that checks links in CI.
 */
export function generateGitHubAction(): string;
```

---

### Module: `/api/ssrf-guard.ts`

```typescript
/**
 * Validate a URL before making an outbound HTTP request.
 * Throws SsrfBlockedError if the URL or any resolved IP is in a blocked range.
 * Must be called before every request AND before every redirect hop.
 */
export async function assertSafe(url: string): Promise<void>;

/** Normalize an IPv6-mapped IPv4 address to its IPv4 string form. */
export function normalizeIp(ip: string): string;

/** Check whether an IPv4 or IPv6 address falls in any blocked CIDR. */
export function isBlockedIp(ip: string): boolean;
```

---

### React Components

#### `Scene.tsx`
Root canvas mounted with `<Canvas>` from `@react-three/fiber`. Sets background (`#0b0a14`), fog, and two point lights. Reads `links` array from Zustand store and renders `<CandleTable>`.

#### `CandleTable.tsx`
Arranges `<Candle>` meshes in a grid layout. Receives `links: LinkRecord[]` as prop.

#### `Candle.tsx`
Renders a wax cylinder (`CylinderGeometry`) and a flame mesh (`ConeGeometry` with emissive material). Props: `link: LinkRecord`. Uses `useCandleAnimation` for flame transition. Falls back to hidden flame mesh when status is Dead and animation completes.

#### `useCandleAnimation.ts`
React hook. Uses `useFrame` from `@react-three/fiber`. Drives flame emissive intensity and scale via a simple linear interpolator keyed on `LinkStatus`. Skips animation entirely when `prefers-reduced-motion` is active.

#### `ListView.tsx`
Renders a `<ul>` with one `<li>` per `LinkRecord`. Each row: URL, status badge, archive URL (if Resurrected), revival button (if Dead). Updates within 100 ms of store changes (React re-render on store update — synchronous). ARIA roles: `role="list"`, each row `role="listitem"`, status text as `aria-label`.

#### `KeeperBanner.tsx`
Displays the current Keeper message string from store. Always visible. Renders a retry button when `keeperState.retryAction` is set.

---

## Data Models

```typescript
// --- core types (src/core/types.ts) ---

export type LinkStatus =
  | "Pending"
  | "Checking"
  | "Alive"
  | "Dead"
  | "Unknown"
  | "Reviving"
  | "Resurrected";

export type HttpErrorType =
  | "NXDOMAIN"
  | "TCP_REFUSED"
  | "TIMEOUT"
  | "SSRF_BLOCKED"
  | "REDIRECT_LIMIT";

export interface LinkRecord {
  id: string;             // stable UUID assigned at extraction time
  url: string;            // absolute URL, normalised
  originalUrl: string;    // as it appeared in the source
  status: LinkStatus;
  httpStatus?: number;    // last observed HTTP status code
  archiveUrl?: string;    // populated when Resurrected
  archiveTimestamp?: string; // ISO-like "20230101120000"
  error?: HttpErrorType;
  revivedAt?: number;     // Date.now() when Resurrected
}

export interface ExtractionResult {
  links: LinkRecord[];
  discardedCount: number;  // links beyond 60 cap or unresolvable relative URLs
}

export interface SnapshotResult {
  url: string;
  archiveUrl: string | null;
  timestamp: string | null;
}

export interface CheckLinksRequest {
  urls: string[];          // max 10
}

export interface CheckLinksResult {
  url: string;
  status: "Alive" | "Dead" | "Unknown";
  httpStatus?: number;
  error?: HttpErrorType;
}

// --- store types (src/store/types.ts) ---

export type ScanPhase =
  | "idle"
  | "fetching_page"
  | "extracting"
  | "checking"
  | "done";

export interface KeeperState {
  message: string;
  retryAction?: () => void;
}

export interface ScanState {
  phase: ScanPhase;
  inputText: string;
  inputUrl: string | null;
  links: LinkRecord[];
  discardedCount: number;
  batchesTotal: number;
  batchesDone: number;
  relightProgress: { done: number; total: number } | null;
  keeper: KeeperState;
  listViewVisible: boolean;
  exportModalOpen: boolean;
}
```

### Zustand Store Shape

```typescript
// src/store/store.ts
interface VigilStore extends ScanState {
  // Input actions
  setInputText: (text: string) => void;
  submitInput: () => Promise<void>;
  loadSample: () => void;

  // Scan lifecycle
  setScanLinks: (result: ExtractionResult) => void;
  updateLinkStatus: (result: CheckLinksResult) => void;

  // Revival actions
  reviveLink: (url: string) => Promise<void>;
  relightAll: () => Promise<void>;

  // UI actions
  toggleListView: () => void;
  openExportModal: () => void;
  closeExportModal: () => void;
}
```

### Sample_Fixture Format

```typescript
// src/fixtures/sample.ts
export interface SampleFixture {
  markdown: string;
  cachedResults: CheckLinksResult[];  // pre-baked status for each link
  cachedSnapshots: Record<string, SnapshotResult>; // keyed by URL
}
```

The bundled fixture is a static TypeScript module (not a network asset) so it is always available offline. It must contain ≥1 Alive, ≥1 Dead, and ≥1 Resurrected link with pre-baked snapshot data.

### Wayback API Response Shape

```typescript
// Raw response from https://archive.org/wayback/available?url=<url>&timestamp=<now>
interface WaybackAvailabilityResponse {
  url: string;
  archived_snapshots: {
    closest?: {
      status: string;      // "200"
      available: boolean;
      url: string;         // "https://web.archive.org/web/20230101120000/https://..."
      timestamp: string;   // "20230101120000"
    };
  };
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: URL round-trip parsing

*For any* absolute URL that the Link_Extractor accepts as valid, normalising it (parse → format → parse) SHALL produce a URL structurally equivalent to the first normalisation output — the scheme and host are case-folded identically and the path is preserved.

**Validates: Requirements 2.1, 2.2**

---

### Property 2: Extraction count cap

*For any* HTML or Markdown input that contains N unique extractable URLs (N > 60), the Link_Extractor SHALL return exactly 60 links and a `discardedCount` of N − 60.

**Validates: Requirements 2.5**

---

### Property 3: Scheme exclusion

*For any* input containing one or more URLs whose scheme is `mailto:`, `tel:`, `javascript:`, `data:`, or whose value is a fragment-only reference (`#...`), none of those URLs SHALL appear in the extraction output.

**Validates: Requirements 2.7**

---

### Property 4: Unknown is never reclassified as Dead

*For any* sequence of HTTP responses that would cause the Link_Checker to assign a URL the status Unknown, no subsequent response code or error SHALL allow `classifyResponse` to return `Dead` for that URL.

**Validates: Requirements 3.9**

---

### Property 5: Batch size invariant

*For any* list of N URLs submitted to the Link_Checker, the URLs SHALL be partitioned into batches of size ≤ 10, and every URL SHALL appear in exactly one batch.

**Validates: Requirements 3.1**

---

### Property 6: SSRF blocked-range rejection

*For any* IP address that falls within the loopback, private, link-local, or cloud-metadata CIDR ranges (including their IPv6-mapped representations), `isBlockedIp` SHALL return `true` and the SSRF_Guard SHALL reject the request.

**Validates: Requirements 4.1, 4.2, 4.5**

---

### Property 7: SSRF public-IP acceptance

*For any* IP address that does not fall within any blocked CIDR range, `isBlockedIp` SHALL return `false` and the SSRF_Guard SHALL allow the request to proceed.

**Validates: Requirements 4.2**

---

### Property 8: Export round-trip — archive URL substitution

*For any* Markdown string with between 1 and 60 links where every Dead link has an available archive URL, parsing the fixed Markdown produced by `generateFixedMarkdown` and re-extracting links SHALL yield, for every originally Dead link, a URL that matches the pattern `https://web.archive.org/web/[0-9]{14}/https?://.+`.

**Validates: Requirements 9.6, 9.7**

---

### Property 9: Alive links are not altered in export

*For any* Markdown string and set of `LinkRecord`s where at least one link is Alive, `generateFixedMarkdown` SHALL leave every Alive link's URL unchanged.

**Validates: Requirements 9.7**

---

### Property 10: Status classification is total

*For any* combination of HTTP status code (any integer 100–599, or null for connection-level errors) and error type (any value of `HttpErrorType` or null), `classifyResponse` SHALL return exactly one of `"Alive"`, `"Dead"`, or `"Unknown"` — never `undefined`, never an exception, and never any other value.

Additionally, for any HTTP status code or error type, the returned status SHALL be stable: calling `classifyResponse` twice with the same inputs SHALL return the same value.

**Validates: Requirements 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**

---

## Error Handling

### Serverless Function Errors

All `/api` functions return structured JSON errors — never raw stack traces, IP addresses, or internal paths.

| Scenario | HTTP Status | Error Code | Keeper Message Strategy |
|---|---|---|---|
| Invalid URL scheme submitted | 400 | `INVALID_URL` | "That scheme isn't one I know. Try http or https." |
| SSRF_Guard blocks a request | 403 | `SSRF_BLOCKED` | "I can't follow that path. It leads somewhere I shouldn't go." |
| Page_Fetcher cannot reach the target | 502 | `FETCH_FAILED` | "The page didn't answer. Paste the Markdown directly and I'll work with that." + textarea |
| Link_Checker request times out | 200 (Unknown) | — | Per-link status update; no Keeper message unless entire batch fails |
| Snapshot_Fetcher Wayback timeout | 504 | `WAYBACK_TIMEOUT` | "The archive didn't respond. Try again?" + retry button |
| No snapshot found | 200 | — | "No candle in the archive for that one. It's truly dark." |

### Client-Side Errors

- **WebGL unavailable**: Scene canvas hidden; List_View shown and enabled by default. Keeper message: "Your browser can't light candles in 3D. Here's the list instead."
- **Empty input submission**: Keeper message: "Paste a page or some Markdown. I'll count the candles."
- **No links found**: Keeper message: "I found no links in there. Try a different page?"
- **Network error during batch check**: Keeper message with retry button for the failed batch.

### SSRF_Guard Error Propagation

The SSRF_Guard throws a `SsrfBlockedError` (a typed subclass of `Error`) internally. The serverless function catches it and returns `{ error: "SSRF_BLOCKED" }` — no IP or hostname detail is forwarded to the client.

---

## Testing Strategy

### Unit Tests (Vitest)

Targeted at `/src/core` modules and `/api/ssrf-guard.ts`. Each module has a co-located `.test.ts` file.

**Link_Extractor** (`extractor.test.ts`):
- Specific HTML and Markdown inputs with known expected URL lists
- Edge cases: relative URLs with/without base, fragment-only hrefs, `mailto:` hrefs, malformed tags, 61-link input truncated to 60, CommonMark reference-style links

**Classifier** (`classifier.test.ts`):
- One test per status code bucket (200, 301→200, 404, 410, 500, 429, 403, timeout, NXDOMAIN, TCP refused)
- Transition guard: Unknown input never yields Dead output

**Exporter** (`exporter.test.ts`):
- Fixed Markdown: Dead link with archive URL → archive URL substituted
- Fixed Markdown: Alive link → URL unchanged
- Fixed Markdown: Dead link with no archive → original URL retained
- Report: contains correct status labels for each link
- GitHub Action YAML: `js-yaml.load` does not throw

**SSRF_Guard** (`ssrf-guard.test.ts`):
- Specific blocked IPs: `127.0.0.1`, `192.168.1.1`, `10.0.0.1`, `172.16.0.1`, `169.254.169.254`, `::1`, `fe80::1`, `::ffff:192.168.1.1`
- Specific public IPs: `8.8.8.8`, `1.1.1.1`, `93.184.216.34`

### Property-Based Tests (Vitest + fast-check)

One property test per design property. Minimum 100 iterations each. Each test is tagged with a comment:
`// Feature: vigil, Property N: <property text>`

**Property 1 — URL round-trip parsing** (`extractor.property.test.ts`):
Generator: `fc.webUrl()` filtered to http/https. Assert: `normalizeUrl(normalizeUrl(url)) === normalizeUrl(url)`.

**Property 2 — Extraction count cap** (`extractor.property.test.ts`):
Generator: produce N > 60 unique `http://` URLs embedded in Markdown. Assert: `result.links.length === 60` and `result.discardedCount === N - 60`.

**Property 3 — Scheme exclusion** (`extractor.property.test.ts`):
Generator: Markdown mixing valid http/https URLs with `mailto:`, `tel:`, `javascript:`, `data:`, `#fragment` entries. Assert: no excluded scheme in output.

**Property 4 — Unknown never reclassified as Dead** (`classifier.property.test.ts`):
Generator: `fc.constantFrom(null, 429, 500, 502, 503, 504, 403, 408)` plus `fc.constantFrom("TIMEOUT", "REDIRECT_LIMIT")`. Assert: `classifyResponse(code, err) !== "Dead"`.

**Property 5 — Batch size invariant** (integration helper tested in `check-links.property.test.ts`):
Generator: `fc.array(fc.webUrl(), { minLength: 1, maxLength: 100 })`. Assert: all produced batches have length ≤ 10 and total URL count equals input count.

**Property 6 — SSRF blocked-range rejection** (`ssrf-guard.property.test.ts`):
Generator: IP addresses generated from each blocked CIDR (loopback, RFC-1918, link-local, metadata), plus IPv6 representations (`::ffff:` prefix). Assert: `isBlockedIp(ip) === true`.

**Property 7 — SSRF public-IP acceptance** (`ssrf-guard.property.test.ts`):
Generator: `fc.ipV4()` filtered to exclude all blocked CIDRs. Assert: `isBlockedIp(ip) === false`.

**Property 8 — Export round-trip** (`exporter.property.test.ts`):
Generator: 1–60 unique URLs in Markdown, each assigned a Resurrected status with a valid archive URL. Assert: re-extracting fixed Markdown yields archive URLs matching `^https://web\.archive\.org/web/\d{14}/https?://`.

**Property 9 — Alive links unchanged in export** (`exporter.property.test.ts`):
Generator: Markdown with 1–60 links; all statuses set to Alive. Assert: every URL in fixed Markdown output equals the original URL.

**Property 10 — Status classification is total** (`classifier.property.test.ts`):
Generator: `fc.tuple(fc.integer({ min: 100, max: 599 }).chain(n => fc.constant(n)), fc.constantFrom(null, "NXDOMAIN", "TCP_REFUSED", "TIMEOUT", "SSRF_BLOCKED", "REDIRECT_LIMIT"))` plus a separate generator that passes `null` as the status code (simulating connection-level errors). Assert: `classifyResponse(code, err)` is one of `["Alive", "Dead", "Unknown"]` and calling it twice with the same arguments returns the same value.

### Integration Tests

Located in `/api/__tests__/`. Use `vitest` with `msw` (Mock Service Worker / Node adapter) to intercept outbound HTTP calls.

- `extract.integration.test.ts`: mock target URL returning HTML; assert `/api/extract` returns HTML body
- `check-links.integration.test.ts`: mock URLs returning various status codes; assert NDJSON stream contains correct classifications
- `snapshot.integration.test.ts`: mock Wayback_API returning a snapshot and an empty response; assert both paths

### Visual / Accessibility Tests

Manual checklist (no automated runner configured for 3D canvas):
- Candle flame colours match design tokens at each status
- `prefers-reduced-motion: reduce` disables all frame-based animation
- WebGL fallback shows only List_View
- List_View keyboard navigation: Tab order, visible focus ring
- Screen reader: status badge and URL announced on focus
- Mobile 320 px viewport: no horizontal scroll, tap targets ≥ 44 × 44 px

---

## SSRF_Guard Algorithm

```typescript
// Pseudocode — see /api/ssrf-guard.ts for implementation

const BLOCKED_CIDRS_V4 = [
  "127.0.0.0/8",      // loopback
  "10.0.0.0/8",       // private
  "172.16.0.0/12",    // private
  "192.168.0.0/16",   // private
  "169.254.0.0/16",   // link-local / cloud metadata
];

const BLOCKED_SINGLES_V6 = ["::1"];
const BLOCKED_PREFIX_V6 = ["fe80::/10"];

export async function assertSafe(url: string): Promise<void> {
  const parsed = new URL(url);  // throws on invalid URL

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new SsrfBlockedError("INVALID_SCHEME");
  }

  const addresses = await dns.resolve(parsed.hostname, "ANY"); // both A + AAAA

  for (const addr of addresses) {
    const normalised = normalizeIp(addr);  // unwrap ::ffff: mapped addresses
    if (isBlockedIp(normalised)) {
      throw new SsrfBlockedError("BLOCKED_IP");
    }
  }
}

export function normalizeIp(ip: string): string {
  // If IPv6-mapped IPv4 (::ffff:x.x.x.x), extract and return the IPv4 part
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  return ip;
}

export function isBlockedIp(ip: string): boolean {
  // For each blocked CIDR, check if ip falls within range using bitwise arithmetic
  // Uses the `ip-cidr` or `netmask` npm package for CIDR checks
  // Returns true if any blocked range matches
}
```

The guard is called:
1. Before the initial HTTP request
2. Before every redirect hop (re-resolve the redirect target hostname)
3. The function aborts if redirect hops exceed 5

---

## Candle Geometry and Animation

### Geometry

Each `<Candle>` renders two `<mesh>` elements:

```tsx
// Wax body
<mesh position={[x, 0, z]}>
  <cylinderGeometry args={[0.15, 0.17, 1.2, 12]} />
  <meshStandardMaterial color="#e9dcc3" />
</mesh>

// Flame
<mesh ref={flameRef} position={[x, 0.75, z]}>
  <coneGeometry args={[0.07, 0.25, 8]} />
  <meshStandardMaterial
    color={flameColor}
    emissive={flameColor}
    emissiveIntensity={emissiveIntensity}
    transparent
    opacity={flameOpacity}
  />
</mesh>
```

### Flame States

| Status | Color | emissiveIntensity | opacity |
|---|---|---|---|
| Pending / Checking | `#f2a93b` | 0.3 | 0.6 |
| Alive | `#f2a93b` | 1.0 | 1.0 |
| Unknown | `#f2a93b` | 0.5 | 0.8 |
| Dead (animating out) | `#f2a93b` → 0 | 1.0 → 0 | 1.0 → 0 |
| Dead (settled) | — | 0 | 0 (hidden) |
| Reviving | `#7fd6ff` | 0.3 (pulsing) | 0.7 |
| Resurrected | `#7fd6ff` | 1.0 | 1.0 |

### Animation

```typescript
// useCandleAnimation.ts
useFrame((_, delta) => {
  if (prefersReducedMotion) return; // skip entirely
  flameRef.current.material.emissiveIntensity = lerp(
    current.emissiveIntensity,
    target.emissiveIntensity,
    Math.min(delta * (1000 / TRANSITION_MS), 1)
  );
});
```

`TRANSITION_MS = 1500` (Dead extinguish). Relight uses `TRANSITION_MS = 800`.

Scene-level: two `<pointLight>` fixtures above the table; fog via `<fog attach="fog" color="#0b0a14" near={8} far={25} />`.

---

## Concurrency Control (Link_Checker)

The Link_Checker uses [`p-limit`](https://github.com/sindresorhus/p-limit) (ESM, Node 18+) to cap concurrent outbound connections at 6:

```typescript
import pLimit from "p-limit";
import { assertSafe } from "./ssrf-guard.js";

const limit = pLimit(6);

export async function checkLinks(
  urls: string[]
): Promise<CheckLinksResult[]> {
  return Promise.all(
    urls.map((url) =>
      limit(async () => {
        await assertSafe(url);
        return fetchWithClassification(url);
      })
    )
  );
}
```

Each `fetchWithClassification` call issues a HEAD request first; on 4xx/5xx it retries with GET. `AbortSignal.timeout(6000)` enforces the 6 s per-request limit. On redirect, the redirect destination is re-validated with `assertSafe` before following.

---

## Wayback API Caching Strategy

The Snapshot_Fetcher maintains an in-process `Map<string, SnapshotResult>` cache. Vercel serverless functions are stateless across cold starts, so this is a warm-instance cache only. For this application's scale (≤60 links, session-scoped use), that is sufficient.

```typescript
const cache = new Map<string, SnapshotResult>();

export async function fetchSnapshot(url: string): Promise<SnapshotResult> {
  if (cache.has(url)) return cache.get(url)!;

  const apiUrl = `https://archive.org/wayback/available?url=${encodeURIComponent(url)}`;
  const res = await fetch(apiUrl, {
    signal: AbortSignal.timeout(6000),
    headers: { "User-Agent": "Vigil/1.0 (link revival tool)" },
  });

  const data: WaybackAvailabilityResponse = await res.json();
  const closest = data.archived_snapshots?.closest;
  const result: SnapshotResult = {
    url,
    archiveUrl: closest?.url ?? null,
    timestamp: closest?.timestamp ?? null,
  };

  cache.set(url, result);
  return result;
}
```

The 1-second minimum interval between consecutive Snapshot_Fetcher calls is enforced client-side in the Zustand store's `reviveLink` and `relightAll` actions using a `lastRevivalAt` timestamp. `relightAll` processes Dead links sequentially with `await delay(1000)` between each call.

---

## Directory and File Tree

```
vigil/
├── .env.example
├── .gitignore
├── LICENSE                    (MIT)
├── README.md
├── vercel.json
├── vite.config.ts
├── tsconfig.json
├── tsconfig.node.json
├── package.json
├── tailwind.config.ts
├── postcss.config.js
│
├── public/
│   └── favicon.svg
│
├── api/
│   ├── extract.ts             (Page_Fetcher serverless function)
│   ├── check-links.ts         (Link_Checker serverless function)
│   ├── snapshot.ts            (Snapshot_Fetcher serverless function)
│   ├── ssrf-guard.ts          (SSRF_Guard shared module)
│   └── __tests__/
│       ├── extract.integration.test.ts
│       ├── check-links.integration.test.ts
│       └── snapshot.integration.test.ts
│
├── src/
│   ├── main.tsx               (React entry point)
│   ├── index.css              (Tailwind directives + font imports)
│   │
│   ├── core/
│   │   ├── types.ts
│   │   ├── extractor.ts
│   │   ├── classifier.ts
│   │   ├── exporter.ts
│   │   └── __tests__/
│   │       ├── extractor.test.ts
│   │       ├── extractor.property.test.ts
│   │       ├── classifier.test.ts
│   │       ├── classifier.property.test.ts
│   │       ├── exporter.test.ts
│   │       └── exporter.property.test.ts
│   │
│   ├── store/
│   │   ├── store.ts           (Zustand store)
│   │   └── types.ts
│   │
│   ├── fixtures/
│   │   └── sample.ts          (Sample_Fixture — static bundled data)
│   │
│   ├── scene/
│   │   ├── Scene.tsx
│   │   ├── CandleTable.tsx
│   │   ├── Candle.tsx
│   │   └── useCandleAnimation.ts
│   │
│   └── ui/
│       ├── App.tsx
│       ├── InputPanel.tsx
│       ├── ListView.tsx
│       ├── KeeperBanner.tsx
│       ├── SummaryBar.tsx
│       └── ExportPanel.tsx
│
└── .kiro/
    ├── hooks/
    │   ├── run-tests-on-save.json
    │   └── ssrf-coverage-guard.json
    └── specs/
        └── vigil/
            ├── requirements.md
            ├── design.md
            └── tasks.md
```

---

## Third-Party Libraries

| Library | Version (approx.) | Justification |
|---|---|---|
| `react` + `react-dom` | 18.x | SPA framework |
| `typescript` | 5.x | Type safety across all layers |
| `vite` | 5.x | Fast dev server and optimised production build |
| `tailwindcss` | 3.x | Utility-first CSS; design tokens applied via config |
| `three` | 0.165.x | 3D rendering primitives |
| `@react-three/fiber` | 8.x | React reconciler for three.js; `useFrame` animation loop |
| `@react-three/drei` | 9.x | Helpers: `<OrbitControls>`, `<PerspectiveCamera>`, `<Html>` |
| `zustand` | 4.x | Lightweight global state; avoids prop drilling between Scene and UI |
| `p-limit` | 5.x (ESM) | Concurrency cap of 6 for Link_Checker |
| `vitest` | 1.x | Test runner; native ESM, Vite-integrated |
| `fast-check` | 3.x | Property-based testing; `fc.webUrl()`, `fc.ipV4()`, arbitrary generators |
| `msw` | 2.x | Mock Service Worker for integration tests in Node |
| `unified` + `remark-parse` | 11.x | CommonMark-compliant Markdown parsing for Link_Extractor |
| `ip-cidr` | 3.x | CIDR range checks in SSRF_Guard |
| `js-yaml` | 4.x | Validate generated GitHub Action YAML in exporter tests |

---

## Deployment Configuration

### `vercel.json`

```json
{
  "buildCommand": "vite build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/api/:path*", "destination": "/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "functions": {
    "api/**/*.ts": {
      "runtime": "nodejs20.x",
      "maxDuration": 15
    }
  }
}
```

### `.env.example`

```
# No API keys are required for Vigil.
# If you add optional services in future, list their env vars here.

# Example (not used in current release):
# SOME_API_KEY=your-key-here
```

### Environment Variables

Vigil requires no API keys. The only runtime configuration is implicit: Vercel injects `VERCEL_URL` automatically for canonical URL construction if needed. The `.env.example` is committed as a placeholder per the project's deployment requirement.

### Deployment Steps

1. `npm install`
2. `vercel --prod` (requires Vercel CLI authenticated)

No build-time secrets, no manual Vercel project configuration beyond the defaults detected from `vercel.json`.
