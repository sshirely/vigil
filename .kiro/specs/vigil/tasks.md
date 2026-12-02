# Implementation Plan: Vigil

## Overview

Build Vigil from the ground up: project scaffold â†’ Kiro automation hooks â†’ pure TypeScript core (types, SSRF guard, extractor, classifier, exporter) â†’ serverless API functions â†’ Zustand store â†’ non-3D UI (KeeperBanner, InputPanel, ListView, SummaryBar, ExportPanel, App wiring) â†’ 3D scene and animation â†’ Gravekeeper custom agent + MCP documentation â†’ integration tests â†’ deployment artefacts â†’ README. Each task produces working, integrated code that the next task builds on.

---

## Tasks

- [x] 1. Project scaffold
  - Initialise a Vite + React + TypeScript project at the workspace root with `npm create vite@latest`
  - Add and configure Tailwind CSS (`tailwind.config.ts`, `postcss.config.js`, `src/index.css` with directives and font imports for IM Fell English, Newsreader, and JetBrains Mono)
  - Create `vercel.json` with the build command, output directory, `/api/:path*` rewrite, and `nodejs20.x` / `maxDuration: 15` function config (Design: Deployment Configuration)
  - Create `.env.example` with the placeholder comment block (Design: `.env.example`)
  - Create `README.md` skeleton with section headings: Overview, Usage, How I used Kiro, Third-Party Libraries (content completed in task 29)
  - Add `.gitignore` entries for `node_modules`, `dist`, `.env` â€” but NOT `/.kiro`
  - Confirm `npm run build` exits 0 (empty app shell)
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

- [x] 2. Kiro automation hooks
  - Create `.kiro/hooks/run-tests-on-save.json`: `PostFileSave` hook with matcher for files under `/src/core` and `/api`; action runs `vitest --run --reporter=verbose` within 5 seconds of a save to those paths (Requirements 14.1)
  - Create `.kiro/hooks/ssrf-coverage-guard.json`: `PostFileSave` hook with matcher for files under `/api`; action runs `vitest --run --coverage` targeting `api/ssrf-guard.ts` and compares line coverage percentage against a stored baseline, displaying an error if coverage has decreased (Requirements 14.2)
  - _Requirements: 14.1, 14.2_

- [x] 3. TypeScript types and core data models
  - Create `src/core/types.ts` with all shared types: `LinkStatus`, `HttpErrorType`, `LinkRecord`, `ExtractionResult`, `SnapshotResult`, `CheckLinksRequest`, `CheckLinksResult` (Design: Data Models)
  - Create `src/store/types.ts` with `ScanPhase`, `KeeperState`, `ScanState` (Design: Data Models â†’ store types)
  - Ensure no React or three.js imports are present in either file
  - _Requirements: 2.1, 3.1, 7.3, 9.1_

- [x] 4. SSRF_Guard implementation and tests
  - Create `api/ssrf-guard.ts` implementing `assertSafe`, `normalizeIp`, and `isBlockedIp` with the CIDR lists from the design (loopback, RFC-1918, link-local, metadata, `::1`, `fe80::/10`, IPv6-mapped IPv4 unwrapping) using `ip-cidr`
  - Implement scheme check (reject non-http/https without DNS lookup), DNS resolution of both A and AAAA records, and `SsrfBlockedError` typed subclass; never leak resolved IPs in the thrown message
  - Create `api/__tests__/ssrf-guard.test.ts` with specific unit tests for each blocked IP (`127.0.0.1`, `192.168.1.1`, `10.0.0.1`, `172.16.0.1`, `169.254.169.254`, `::1`, `fe80::1`, `::ffff:192.168.1.1`) and public IPs (`8.8.8.8`, `1.1.1.1`, `93.184.216.34`) (Design: Testing Strategy â†’ SSRF_Guard)
  - [x] 4.1 Write property test â€” SSRF blocked-range rejection (Property 6)
    - **Property 6: SSRF blocked-range rejection** â€” generate IPs from each blocked CIDR including `::ffff:` variants; assert `isBlockedIp` returns `true` for all
    - **Validates: Requirements 4.1, 4.2, 4.5**
    - Tag: `// Feature: vigil, Property 6: SSRF blocked-range rejection`
  - [x] 4.2 Write property test â€” SSRF public-IP acceptance (Property 7)
    - **Property 7: SSRF public-IP acceptance** â€” generate `fc.ipV4()` filtered to exclude all blocked CIDRs; assert `isBlockedIp` returns `false`
    - **Validates: Requirements 4.2**
    - Tag: `// Feature: vigil, Property 7: SSRF public-IP acceptance`
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 5. Link_Extractor and tests
  - Create `src/core/extractor.ts` implementing `extractLinksFromHtml`, `extractLinksFromMarkdown`, `normalizeUrl`, and `isSchemeAllowed` using `unified` + `remark-parse` for Markdown and a lenient HTML parser for `<a href>` attributes
  - Deduplication: case-normalise scheme and host, preserve path case; resolve relative URLs against base when present, discard + count when no base; apply 60-link cap (retain first 60, track discardedCount); exclude `mailto:`, `tel:`, `javascript:`, `data:`, and fragment-only `#...` refs
  - Create `src/core/__tests__/extractor.test.ts` with specific-input unit tests: relative URLs with/without base, fragment-only hrefs, `mailto:` hrefs, malformed tags, 61-link input truncated to 60, CommonMark reference-style links (Design: Testing Strategy)
  - [x] 5.1 Write property test â€” URL round-trip parsing (Property 1)
    - **Property 1: URL round-trip parsing** â€” generate `fc.webUrl()` filtered to http/https; assert `normalizeUrl(normalizeUrl(url)) === normalizeUrl(url)`
    - **Validates: Requirements 2.1, 2.2**
    - Tag: `// Feature: vigil, Property 1: URL round-trip parsing`
  - [x] 5.2 Write property test â€” extraction count cap (Property 2)
    - **Property 2: Extraction count cap** â€” generate N > 60 unique http:// URLs in Markdown; assert `result.links.length === 60` and `result.discardedCount === N âˆ’ 60`
    - **Validates: Requirements 2.5**
    - Tag: `// Feature: vigil, Property 2: Extraction count cap`
  - [x] 5.3 Write property test â€” scheme exclusion (Property 3)
    - **Property 3: Scheme exclusion** â€” generate Markdown mixing valid http/https URLs with `mailto:`, `tel:`, `javascript:`, `data:`, `#fragment`; assert none of the excluded schemes appear in output
    - **Validates: Requirements 2.7**
    - Tag: `// Feature: vigil, Property 3: Scheme exclusion`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [x] 6. Status classifier and tests
  - Create `src/core/classifier.ts` implementing `classifyResponse(statusCode, errorType): LinkStatus` as a pure function covering: Alive (2xx, redirect chain â‰¤5 hops to 2xx), Dead (404, 410, NXDOMAIN, TCP_REFUSED), Unknown (timeout, 429, 5xx, 403, REDIRECT_LIMIT); Unknown is never reclassified as Dead
  - Create `src/core/__tests__/classifier.test.ts` with one test per status-code bucket and transition guard (Unknown input never yields Dead output) (Design: Testing Strategy)
  - [x] 6.1 Write property test â€” Unknown never reclassified as Dead (Property 4)
    - **Property 4: Unknown never reclassified as Dead** â€” generate `fc.constantFrom(null, 429, 500, 502, 503, 504, 403, 408)` and `fc.constantFrom("TIMEOUT", "REDIRECT_LIMIT")`; assert `classifyResponse(code, err) !== "Dead"`
    - **Validates: Requirements 3.9**
    - Tag: `// Feature: vigil, Property 4: Unknown never reclassified as Dead`
  - [x] 6.2 Write property test â€” status classification is total (Property 10)
    - **Property 10: Status classification is total** â€” generate `fc.integer({ min: 100, max: 599 })` and `fc.constantFrom(null, "NXDOMAIN", "TCP_REFUSED", "TIMEOUT", "SSRF_BLOCKED", "REDIRECT_LIMIT")` including `null` status code; assert result is one of `["Alive", "Dead", "Unknown"]`, never undefined/exception, and is stable (same inputs â†’ same output)
    - **Validates: Requirements 3.4, 3.5, 3.6, 3.7, 3.8, 3.9**
    - Tag: `// Feature: vigil, Property 10: Status classification is total`
  - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

- [x] 7. Checkpoint â€” core logic complete
  - Ensure all tests pass (`vitest --run`), ask the user if questions arise.

- [x] 8. Export module and tests
  - Create `src/core/exporter.ts` implementing `generateFixedMarkdown`, `generateReport`, and `generateGitHubAction`
  - `generateFixedMarkdown`: replace Dead/Resurrected link URLs with their archive URL when available; leave Alive links unchanged; leave Dead links with no archive URL unchanged
  - `generateReport`: list each Dead and Unknown link with original URL, status, archive URL or "No snapshot available"
  - `generateGitHubAction`: return valid YAML with `pull_request` trigger and a link-check step
  - Create `src/core/__tests__/exporter.test.ts` covering: Dead link with archive â†’ substituted, Alive link â†’ unchanged, Dead link with no archive â†’ original retained, report format, GitHub Action YAML validates via `js-yaml.load` (Design: Testing Strategy)
  - [x] 8.1 Write property test â€” export round-trip archive URL substitution (Property 8)
    - **Property 8: Export round-trip** â€” generate 1â€“60 unique URLs in Markdown each Resurrected with valid archive URL; re-extract fixed Markdown and assert each URL matches `^https://web\.archive\.org/web/\d{14}/https?://`
    - **Validates: Requirements 9.6, 9.7**
    - Tag: `// Feature: vigil, Property 8: Export round-trip archive URL substitution`
  - [x] 8.2 Write property test â€” Alive links unchanged in export (Property 9)
    - **Property 9: Alive links unchanged in export** â€” generate Markdown with 1â€“60 Alive links; assert every URL in fixed Markdown output equals the original URL
    - **Validates: Requirements 9.7**
    - Tag: `// Feature: vigil, Property 9: Alive links unchanged in export`
  - _Requirements: 9.2, 9.3, 9.4, 9.6, 9.7_

- [x] 9. Sample_Fixture static module
  - Create `src/fixtures/sample.ts` exporting a `SampleFixture` object conforming to the interface in the design: `markdown` string with â‰¥5 links, `cachedResults` with â‰¥1 Alive, â‰¥1 Dead, â‰¥1 Resurrected, `cachedSnapshots` keyed by URL with pre-baked archive data for each Resurrected link
  - Use only original sample content â€” no third-party logos or trademarks
  - _Requirements: 11.1, 11.2, 11.3, 11.4_

- [x] 10. Serverless function: /api/extract (Page_Fetcher)
  - Create `api/extract.ts` as a Vercel serverless function: validate URL scheme, call `assertSafe`, fetch with `AbortSignal.timeout(6000)`, cap response body at 2 MB, return `{ html }` on success, return structured error JSON for SSRF_BLOCKED (403), INVALID_URL (400), FETCH_FAILED (502) â€” no stack traces or IP details
  - Send `User-Agent: Vigil/1.0 (link revival tool)` header
  - Create `api/__tests__/extract.integration.test.ts` with msw mocking the target URL returning HTML (Design: Integration Tests)
  - _Requirements: 1.2, 4.1, 4.2, 4.6, 10.2, 10.5_

- [x] 11. Serverless function: /api/check-links (Link_Checker)
  - Create `api/check-links.ts` as a Vercel serverless function: accept `{ urls: string[] }` (max 10), use `p-limit(6)` for concurrency, issue HEAD first then GET fallback on 4xx/5xx, call `assertSafe` before initial request and before every redirect hop, abort after 5 redirect hops, enforce 6 s timeout via `AbortSignal.timeout(6000)`, stream results as NDJSON, send `User-Agent` header on every request
  - Use `classifyResponse` from `src/core/classifier.ts` for status classification
  - Create `api/__tests__/check-links.integration.test.ts` with msw mocking various status codes and asserting NDJSON stream contains correct classifications (Design: Integration Tests)
  - [x] 11.1 Write property test â€” batch size invariant (Property 5)
    - **Property 5: Batch size invariant** â€” generate `fc.array(fc.webUrl(), { minLength: 1, maxLength: 100 })`; assert the client-side batching helper produces batches of â‰¤10 and all URLs appear in exactly one batch
    - **Validates: Requirements 3.1**
    - Tag: `// Feature: vigil, Property 5: Batch size invariant`
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 4.3, 4.4_

- [x] 12. Serverless function: /api/snapshot (Snapshot_Fetcher)
  - Create `api/snapshot.ts` as a Vercel serverless function: query `https://archive.org/wayback/available?url=<encoded>&timestamp=<now>`, 6 s timeout, in-process `Map<string, SnapshotResult>` cache keyed by URL, return snapshot or `{ archiveUrl: null }`, return `WAYBACK_TIMEOUT` (504) on timeout
  - Send honest `User-Agent` header; no IP or internal details in error responses
  - Create `api/__tests__/snapshot.integration.test.ts` with msw mocking Wayback API responses for found, not-found, and timeout cases (Design: Integration Tests)
  - _Requirements: 7.2, 7.3, 7.6, 7.7, 7.8_

- [x] 13. Checkpoint â€” API layer complete
  - Ensure all tests pass (`vitest --run`), ask the user if questions arise.

- [x] 14. Zustand store
  - Create `src/store/store.ts` implementing `VigilStore` with the full state shape and all actions: `setInputText`, `submitInput` (URL vs Markdown detection), `loadSample`, `setScanLinks`, `updateLinkStatus`, `reviveLink` (1 s rate-limit via `lastRevivalAt`), `relightAll` (sequential with `await delay(1000)`, progress tracking), `toggleListView`, `openExportModal`, `closeExportModal`
  - `submitInput` calls `/api/extract` for URL inputs, calls `extractLinksFromHtml`/`extractLinksFromMarkdown` from `src/core/extractor.ts`, then batches URLs to `/api/check-links` in groups of â‰¤10, updating store state after each batch result
  - `loadSample` loads `Sample_Fixture` without network requests and applies `cachedResults` and `cachedSnapshots` within 500 ms
  - Keeper messages wired for each state transition: scan started, each batch checked, scan finished, revival success, revival failure (Requirements 10.1)
  - `listViewVisible` defaults to `true` after scan completes (Requirement 6.7)
  - _Requirements: 1.3, 1.4, 3.1, 3.12, 7.1, 7.9, 8.1, 8.2, 8.4, 8.5, 10.1, 10.3, 11.2, 11.4_

- [x] 15. KeeperBanner component
  - Create `src/ui/KeeperBanner.tsx`: display `keeper.message` from store; render a visible retry button that calls `keeper.retryAction` when set; always visible; messages must never expose stack traces, IPs, or internal details
  - _Requirements: 10.1, 10.2, 10.3, 10.5_

- [x] 16. InputPanel component
  - Create `src/ui/InputPanel.tsx`: single textarea accepting URL or Markdown up to 100,000 characters; submit on button click and Enter key; detect URL input (begins with `http://` or `https://` with non-empty host) vs Markdown and dispatch the appropriate store action; show Keeper empty-state message "Paste a page or some Markdown. I'll count the candles." when input is empty and no scan is active; "Load sample" button calls `store.loadSample()`; reject non-http/https scheme and display Keeper error message
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 10.3_

- [x] 17. ListView component
  - Create `src/ui/ListView.tsx`: `<ul role="list">` with one `<li role="listitem">` per `LinkRecord`; each row shows URL, status badge (`aria-label` with URL and status), archive URL and date if Resurrected, revival button for Dead links (calls `store.reviveLink`); update within 100 ms of store state change (synchronous React re-render on Zustand subscribe); keyboard navigable with Tab/Shift+Tab; visible focus indicator on each interactive element; "Relight all" button visible when â‰¥1 Dead link (calls `store.relightAll`); disable "Relight all" and show progress message "X of Y links processed" while in progress
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 7.1, 7.5, 8.1, 8.4_

- [x] 18. SummaryBar component
  - Create `src/ui/SummaryBar.tsx`: display summary in the format "N lit, M snuffed, K relit" once scan phase is `done`, reading counts from Zustand store
  - _Requirements: 9.1_

- [x] 19. ExportPanel component
  - Create `src/ui/ExportPanel.tsx`: modal opened by `store.openExportModal`; on export trigger, call `generateFixedMarkdown` and `generateReport` from `src/core/exporter.ts`, initiate simultaneous browser file downloads for both; include opt-in checkbox for GitHub Action YAML export (calls `generateGitHubAction` and downloads when checked)
  - _Requirements: 9.2, 9.3, 9.4, 9.5_

- [x] 20. App.tsx root wiring
  - Create `src/ui/App.tsx`: compose `InputPanel`, `KeeperBanner`, `SummaryBar`, toggle control for List_View with accessible label (screen-reader readable), `ListView`, `ExportPanel` modal; ensure exactly one primary action button is visible at all times based on `ScanPhase`; apply ink-violet background `#0b0a14` and design token fonts; Scene and 3D canvas are not yet wired â€” leave a placeholder comment where Scene will be inserted
  - _Requirements: 1.5, 6.4, 6.5, 6.7, 10.3, 12.1, 12.2, 12.3, 12.4, 12.5_

- [x] 21. Checkpoint â€” non-3D product complete
  - Ensure all tests pass (`vitest --run`) and the app renders input, list view, Keeper messages, summary, and export without a 3D canvas, ask the user if questions arise.

- [x] 22. 3D Scene components
  - Create `src/scene/Scene.tsx`: mount `<Canvas>`, set background `#0b0a14`, add `<fog attach="fog" color="#0b0a14" near={8} far={25} />`, two `<pointLight>` fixtures above the table, render `<CandleTable>` reading `links` from Zustand store; detect WebGL unavailability (null context) and dispatch store action to hide canvas
  - Create `src/scene/CandleTable.tsx`: arrange `<Candle>` meshes in a grid for up to 60 entries; receive `links: LinkRecord[]` as prop
  - Create `src/scene/Candle.tsx`: wax cylinder (`CylinderGeometry args=[0.15, 0.17, 1.2, 12]`), flame cone (`ConeGeometry args=[0.07, 0.25, 8]`) with emissive material; wire flame colour, emissiveIntensity, and opacity to `LinkStatus` using the flame state table from the design; use `useCandleAnimation` for transitions; hide flame mesh when Dead and animation settled
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10_

- [x] 23. useCandleAnimation hook
  - Create `src/scene/useCandleAnimation.ts` using `useFrame` to linearly interpolate `emissiveIntensity` and `opacity` toward target values keyed on `LinkStatus`; use `TRANSITION_MS = 1500` for Dead extinguish, `TRANSITION_MS = 800` for relight; check `window.matchMedia('(prefers-reduced-motion: reduce)')` and skip all frame updates when active, jumping directly to static target state
  - _Requirements: 5.3, 5.4, 5.8_

- [x] 24. Checkpoint â€” full UI wired end-to-end
  - Wire `Scene` into `App.tsx` (replace the placeholder comment); apply `prefers-reduced-motion` check for scene-level animation gate (passed to `useCandleAnimation` via context or prop); confirm `ListView` is visible by default after scan completes and Scene is hidden correctly on WebGL fallback; ensure all tests pass (`vitest --run`), ask the user if questions arise.
  - _Requirements: 5.9, 6.5, 6.7_

- [x] 25. Gravekeeper custom agent
  - Create a Kiro custom agent definition at `.kiro/agents/gravekeeper.json` that accepts a URL string as input, calls `/api/check-links` with that single URL, and returns the classification result as one of Alive, Dead, or Unknown
  - The agent definition must include: name "Gravekeeper", description "Check whether a URL is alive, dead, or unknown", input schema with a required `url` string field, and the tool invocation to POST `/api/check-links`
  - Verify the agent can be invoked from the Kiro chat panel and returns the correct status for a known-alive URL and a known-dead URL
  - _Requirements: 14.3_

- [x] 26. MCP usage documentation
  - Document in `README.md` (under a new "MCP and Agent Integration" section) how the Gravekeeper agent uses the Model Context Protocol to call the `/api/check-links` serverless function as a tool, with an example invocation and expected output
  - Add a `.kiro/steering/mcp-usage.md` steering file describing: the MCP tool name, input/output schema, how to invoke it from the agent, and any rate-limit or SSRF considerations the agent caller should know
  - _Requirements: 14.3, 13.5_

- [x] 27. Integration tests (api/__tests__/)
  - Ensure `api/__tests__/extract.integration.test.ts`, `check-links.integration.test.ts`, and `snapshot.integration.test.ts` are complete and passing using msw Node adapter to intercept all outbound HTTP calls
  - Verify: Page_Fetcher returns HTML body, Link_Checker produces correct NDJSON classifications across status code variants, Snapshot_Fetcher handles found/not-found/timeout paths
  - _Requirements: 3.3, 7.2, 7.6, 7.7, 9.6_

- [x] 28. Deployment verification
  - Confirm `vercel.json` routes match the design spec (api rewrite, SPA fallback, function runtime)
  - Confirm `npm run build` exits 0 and `dist/` contains the Vite output
  - Confirm `.env.example` is committed and `.env` is in `.gitignore`
  - Confirm `/.kiro` is NOT in `.gitignore`
  - _Requirements: 13.1, 13.2, 13.3, 13.6_

- [x] 29. README completion and MIT licence
  - Populate `README.md` with: Overview, Usage, How I used Kiro section, MCP and Agent Integration section (from task 26), and the full third-party library list from the design (react, typescript, vite, tailwindcss, three, @react-three/fiber, @react-three/drei, zustand, p-limit, vitest, fast-check, msw, unified + remark-parse, ip-cidr, js-yaml)
  - Confirm `LICENSE` file at repository root contains the MIT licence text
  - _Requirements: 13.4, 13.5_

- [x] 30. UX polish pass
  - [x] 30.1 Move primary action under the title
    - Place the main action button (Scan / Try the sample) directly under the title and above the canvas in App.tsx and InputPanel.tsx so it is visible without scrolling at 1366x768; keep exactly one primary action per ScanPhase
    - _Requirements: 1.5, 10.3, 12.1_
  - [x] 30.2 Larger, glowing candles on a curved table
    - In src/scene move the camera closer, arrange candles on a curved table to fill the canvas, add visible warm flame glow (emissive plus point light) on lit candles, dim grey smoke on snuffed, ghost-blue flame on resurrected; glow must still map to link health via flameTarget; update tests
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10_
  - [x] 30.3 Limit canvas height to about 45vh
    - Set the canvas container to about 45vh so input and results are visible below it; no horizontal scroll at 320px
    - _Requirements: 6.5, 6.7, 12.1_
  - [x] 30.4 Preserve existing behaviour
    - Keep List view, reduced-motion behaviour, WebGL fallback and Keeper voice; vitest --run, tsc and vite build must pass
    - _Requirements: 5.8, 5.9, 6.1, 10.1_

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP, but each maps to a named correctness property in the design document.
- Each property test file must carry the tag comment `// Feature: vigil, Property N: <text>` and run a minimum of 100 iterations.
- All network I/O lives exclusively in `/api`; `/src/core` and `/src/scene` must never import from `/api` or make outbound requests.
- The SSRF_Guard (`api/ssrf-guard.ts`) is a security-critical module â€” its property tests (4.1, 4.2) are the highest-priority optional tasks.
- Checkpoints (tasks 7, 13, 21, 24) are gates; do not proceed past a checkpoint until `vitest --run` exits 0.
- Use `vitest --run` for single-pass execution; never start the dev server (`vite dev`) as part of a task.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4.1", "4.2"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "6.1", "6.2"] },
    { "id": 5, "tasks": ["7"] },
    { "id": 6, "tasks": ["8.1", "8.2", "9"] },
    { "id": 7, "tasks": ["10", "11.1", "12"] },
    { "id": 8, "tasks": ["13"] },
    { "id": 9, "tasks": ["14"] },
    { "id": 10, "tasks": ["15", "16", "17", "18", "19"] },
    { "id": 11, "tasks": ["20"] },
    { "id": 12, "tasks": ["21"] },
    { "id": 13, "tasks": ["22"] },
    { "id": 14, "tasks": ["23"] },
    { "id": 15, "tasks": ["24"] },
    { "id": 16, "tasks": ["25"] },
    { "id": 17, "tasks": ["26"] },
    { "id": 18, "tasks": ["27", "28"] },
    { "id": 19, "tasks": ["29"] },
    { "id": 20, "tasks": ["30.1", "30.2", "30.3", "30.4"] }
  ]
}
```
