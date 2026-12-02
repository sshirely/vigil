# Requirements Document

## Introduction

Vigil is a browser-based tool that finds dead hyperlinks in a web page or Markdown document and revives them using Internet Archive (Wayback Machine) snapshots. Users paste a URL or Markdown text; Vigil extracts links, checks each one, and displays results as a 3D candle table — lit candles are live links, snuffed candles are dead links, ghost-blue flames mark resurrected links. Users can export fixed Markdown with archive URLs substituted for dead links and a dead-link report. No login, no paid API keys.

---

## Glossary

- **App**: The Vigil client-side React/TypeScript single-page application.
- **Link_Extractor**: The `/src/core` module that parses URLs and Markdown to extract hyperlinks.
- **Link_Checker**: The `/api/check-links` serverless function that performs HTTP HEAD/GET requests to test link liveness.
- **Snapshot_Fetcher**: The `/api/snapshot` serverless function that queries the Wayback Machine Availability API for the closest archived snapshot.
- **Page_Fetcher**: The `/api/extract` serverless function that fetches a remote URL server-side and returns its HTML content.
- **SSRF_Guard**: The network-layer validation logic that rejects unsafe IP ranges before any outbound HTTP request.
- **Candle**: A single 3D cylinder primitive in the scene representing one link.
- **Scene**: The react-three-fiber 3D canvas component that renders the candle table.
- **List_View**: The accessible HTML list that mirrors every Candle's state for keyboard and screen-reader users.
- **Keeper**: The narrating UI voice that guides the user and surfaces all messages, errors, and status updates.
- **Export_Module**: The `/src/core` module that produces fixed Markdown, a dead-link report, and an optional GitHub Action YAML.
- **Sample_Fixture**: A bundled static Markdown file with pre-cached link-check results used for the built-in demo.
- **Alive**: Link status — HTTP 2xx or 3xx resolved to a live destination.
- **Dead**: Link status — HTTP 404, 410, NXDOMAIN, or connection refused.
- **Unknown**: Link status — timeout, HTTP 429, 5xx, or 403 bot-block; never classified as Dead.
- **Resurrected**: Link status — Dead link that has been successfully matched to a Wayback Machine snapshot.
- **Wayback_API**: The Internet Archive Availability API at `https://archive.org/wayback/available`.
- **Reduced_Motion**: The OS/browser `prefers-reduced-motion: reduce` media query preference.

---

## Requirements

### Requirement 1: Input Acceptance

**User Story:** As a user, I want to provide a URL or paste Markdown text, so that Vigil can find and check the links in my content.

#### Acceptance Criteria

1. THE App SHALL render a single primary input area that accepts either a URL string beginning with `http://` or `https://` followed by a non-empty host, or raw Markdown text up to 100,000 characters.
2. WHEN a user submits input containing a string that begins with `http://` or `https://` followed by a non-empty host via button click or Enter key, THE App SHALL pass that URL to the Page_Fetcher for server-side HTML retrieval.
3. WHEN a user submits input that does not begin with `http://` or `https://` via button click or Enter key, THE App SHALL pass the text directly to the Link_Extractor without a network round-trip.
4. WHEN a user activates the built-in sample action, THE App SHALL load the Sample_Fixture into the input area without a network request.
5. WHEN the input field is empty and no scan is active, THE App SHALL display the Keeper's empty-state message: "Paste a page or some Markdown. I'll count the candles."
6. IF a submitted URL uses a scheme other than `http` or `https`, THEN THE App SHALL reject the input and display a Keeper error message stating the scheme is not supported.

---

### Requirement 2: Link Extraction

**User Story:** As a user, I want Vigil to extract all hyperlinks from my input, so that every link can be checked for liveness.

#### Acceptance Criteria

1. WHEN HTML content is returned by the Page_Fetcher, THE Link_Extractor SHALL parse all `<a href>` attributes from the HTML, treating malformed HTML leniently, and return the unique absolute URLs deduplicated by case-normalised scheme and host with path preserved case-sensitively.
2. WHEN Markdown text is provided, THE Link_Extractor SHALL parse all inline links `[text](url)` and CommonMark-compliant reference-style links and return the unique absolute URLs deduplicated by case-normalised scheme and host with path preserved case-sensitively.
3. WHEN the Link_Extractor resolves a relative URL and a valid base URL is available, THE Link_Extractor SHALL resolve the relative path against the base URL and include the resulting absolute URL in the output.
4. IF the Link_Extractor encounters a relative URL and no valid base URL is available, THEN THE Link_Extractor SHALL discard that URL and increment the discarded-link count.
5. WHEN the number of unique extracted URLs exceeds 60, THE Link_Extractor SHALL retain the first 60 URLs in order of discovery, discard the remainder, and return the final URL list accompanied by the count of discarded links.
6. IF no links are found in the input, THEN THE App SHALL display a Keeper message stating no links were found and prompt the user to try different content.
7. WHEN extracting URLs, THE Link_Extractor SHALL exclude any href or URL whose scheme is `mailto:`, `tel:`, `javascript:`, `data:`, or whose value is a fragment-only reference beginning with `#`.

**Property-based testing required:** The Link_Extractor's URL extraction and normalisation logic SHALL be verified with property-based tests (Vitest + fast-check) covering: round-trip URL parsing (parse → format → parse produces equivalent URL), extraction count never exceeds 60 after truncation, and no `mailto:`, `tel:`, `javascript:`, or `data:` schemes appear in output.

---

### Requirement 3: Link Status Checking

**User Story:** As a user, I want Vigil to test each extracted link, so that I know which links are alive, dead, or unreachable.

#### Acceptance Criteria

1. WHEN a scan begins, THE App SHALL send extracted URLs to the Link_Checker in batches of at most 10 URLs per batch.
2. THE Link_Checker SHALL attempt an HTTP HEAD request for each URL as the initial probe.
3. IF a HEAD request returns a 4xx or 5xx response, THEN THE Link_Checker SHALL retry that URL using an HTTP GET request and use the GET response code for classification.
4. WHEN a URL returns HTTP 2xx, or completes a redirect chain of 1–5 hops whose final response is HTTP 2xx, THE Link_Checker SHALL classify it as Alive.
5. WHEN a URL returns HTTP 404 or 410, or DNS resolution fails with NXDOMAIN, or the TCP connection is refused, THE Link_Checker SHALL classify it as Dead.
6. IF a URL times out after 6 seconds, THEN THE Link_Checker SHALL classify it as Unknown.
7. IF a URL returns HTTP 429, 5xx, or 403, THEN THE Link_Checker SHALL classify it as Unknown.
8. IF a URL's redirect chain exceeds 5 hops, THEN THE Link_Checker SHALL classify it as Unknown.
9. THE Link_Checker SHALL NEVER reclassify a URL from Unknown to Dead.
10. THE Link_Checker SHALL enforce a concurrent request limit of 6 simultaneous outbound connections.
11. THE Link_Checker SHALL send a `User-Agent` header on every request identifying the app as Vigil by name and version.
12. WHEN each individual URL result is returned from the Link_Checker, THE App SHALL immediately update that URL's Candle status without waiting for the remainder of the batch.

**Property-based testing required:** The status classification logic SHALL be verified with property-based tests confirming: Unknown is never reclassified as Dead, batch size never exceeds 10, and concurrency invariant is maintained across arbitrary input sets.

---

### Requirement 4: SSRF Protection

**User Story:** As an operator, I want all outbound requests to be validated against unsafe IP ranges, so that the serverless functions cannot be used as a proxy to reach internal infrastructure.

#### Acceptance Criteria

1. WHEN a URL is submitted to the SSRF_Guard, THE SSRF_Guard SHALL reject the URL if its scheme is not `http` or `https`, without making a network request.
2. WHEN a URL's hostname is resolved, THE SSRF_Guard SHALL check every returned IP address and SHALL reject the request if any resolved address falls within loopback (`127.0.0.0/8`, `::1`), private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local (`169.254.0.0/16`, `fe80::/10`), or cloud-metadata (`169.254.169.254`) ranges.
3. WHEN an HTTP redirect is followed, THE SSRF_Guard SHALL re-validate every resolved IP of the redirect destination against the same blocked ranges before proceeding.
4. WHILE following an HTTP redirect chain, THE SSRF_Guard SHALL enforce the blocked-range check on every hop, and IF the number of redirect hops reaches 5, THEN THE SSRF_Guard SHALL reject the request and stop following redirects.
5. WHEN a URL's IP address is an IPv6-mapped IPv4 address (e.g., `::ffff:x.x.x.x`) or any other IPv6 representation of a blocked IPv4 range, THE SSRF_Guard SHALL normalize the address to its IPv4 equivalent before performing the blocked-range check.
6. IF the SSRF_Guard rejects a URL, THEN the serverless function SHALL return an error response indicating the request was blocked, without making the outbound request and without including any resolved IP addresses or internal network details in the response.

**Property-based testing required:** The SSRF_Guard classification logic SHALL be verified with property-based tests (Vitest + fast-check) covering: all addresses in the blocked CIDR ranges are rejected, valid public IPs are accepted, and no blocked IP escapes through IPv6 representation variants (e.g., `::ffff:192.168.1.1`).

---

### Requirement 5: 3D Candle Scene

**User Story:** As a user, I want to see my links displayed as a table of candles, so that I can understand link health at a glance through visual metaphor.

#### Acceptance Criteria

1. THE Scene SHALL render one Candle per extracted link as a cylinder primitive with an emissive flame mesh on the HTML canvas, up to a maximum of 60 Candles.
2. WHEN a link's status is Alive, THE Scene SHALL display the Candle with an amber flame (`#f2a93b`) at full emissive intensity, defined as the baseline emissive level for the Alive state.
3. WHEN a link's status changes to Dead, THE Scene SHALL animate the Candle flame extinguishing over no more than 1500 milliseconds, after which the flame mesh SHALL be hidden and the Candle SHALL remain in a static unlit state.
4. WHEN a link's status is Resurrected, THE Scene SHALL display the Candle flame in ghost-blue (`#7fd6ff`) at full emissive intensity.
5. WHEN a link's status is Unknown, THE Scene SHALL display the Candle with an amber flame (`#f2a93b`) at 50% of the Alive state's emissive intensity to indicate uncertainty.
6. THE Scene SHALL use at most 2 real lights and rely on emissive materials for flame glow.
7. THE Scene SHALL apply fog to the scene background to create atmospheric depth.
8. WHILE the `prefers-reduced-motion` media query is active, THE Scene SHALL disable all transition animations and display static candle states only.
9. IF the browser returns null when creating a WebGL rendering context, THEN THE Scene SHALL hide the 3D canvas and display only the List_View.
10. THE Scene SHALL use the ink-violet background colour (`#0b0a14`) for the scene background.

---

### Requirement 6: Accessible List View

**User Story:** As a keyboard or screen-reader user, I want a list view that mirrors the 3D scene, so that I can access all link information and actions without relying on the 3D canvas.

#### Acceptance Criteria

1. THE List_View SHALL render one row per extracted link containing the link URL, its current status (Alive/Dead/Unknown/Resurrected), and a revival action button for Dead links.
2. WHEN the 3D Scene updates a Candle's status, THE List_View SHALL update the corresponding row within 100 milliseconds of the Scene state change.
3. THE List_View SHALL be keyboard navigable using Tab and Shift+Tab to move between interactive elements, with a visible focus indicator on each focused element.
4. THE App SHALL provide a toggle control, with an accessible label readable by screen readers, to show or hide the List_View independently of the Scene.
5. WHEN the Scene is hidden due to GPU degradation, THE List_View SHALL be visible and enabled by default.
6. THE List_View SHALL use ARIA roles and labels so screen readers announce each link's URL and status.
7. WHEN the App first renders after a scan completes, THE List_View SHALL be visible by default.

---

### Requirement 7: Snapshot Revival

**User Story:** As a user, I want to revive a dead link by fetching its closest Internet Archive snapshot, so that I can still access the original content.

#### Acceptance Criteria

1. WHEN a user clicks a Dead Candle or its List_View row action button, THE App SHALL call the Snapshot_Fetcher with the link's URL.
2. THE Snapshot_Fetcher SHALL query the Wayback_API for the closest available snapshot to the current date, with a timeout of 6 seconds per request.
3. WHEN the Wayback_API returns a snapshot, THE Snapshot_Fetcher SHALL return the snapshot timestamp and archive URL to the App.
4. WHEN a snapshot is successfully returned, THE App SHALL update the link's status to Resurrected and THE Scene SHALL animate the Candle relighting with a ghost-blue flame.
5. WHEN a snapshot is successfully returned, THE App SHALL display the snapshot date and the archive URL in the List_View row.
6. IF the Wayback_API returns no snapshot for a URL, THEN THE App SHALL keep the Candle extinguished and THE Keeper SHALL display a message in the Keeper's voice indicating no archive was found for that link.
7. IF the Wayback_API request fails due to a network error or timeout, THEN THE App SHALL keep the Candle extinguished and THE Keeper SHALL display a message in the Keeper's voice indicating the archive could not be reached, with a retry option.
8. THE Snapshot_Fetcher SHALL cache successful Wayback_API responses for the duration of the session to avoid duplicate requests.
9. THE App SHALL enforce a minimum interval of 1 second between consecutive Snapshot_Fetcher requests to respect Internet Archive rate limits.

---

### Requirement 8: Relight All

**User Story:** As a user, I want to revive all dead links in one action, so that I can fix an entire document without clicking each link individually.

#### Acceptance Criteria

1. THE App SHALL display a "Relight all" button when at least one Dead link exists in the current scan results.
2. WHEN the user activates "Relight all", THE App SHALL call the Snapshot_Fetcher for each Dead link in sequence with a minimum delay of 1 second between consecutive requests.
3. WHEN "Relight all" is in progress, THE Scene SHALL animate each Candle relighting individually as its snapshot result arrives.
4. WHILE "Relight all" is in progress, THE App SHALL disable the "Relight all" button and THE Keeper SHALL display a progress message in the form "X of Y links processed".
5. WHEN "Relight all" completes, THE App SHALL display via the Keeper a final summary stating the count of Resurrected links, the count of links with no archive found, and the count of links that failed due to network errors.

---

### Requirement 9: Summary and Export

**User Story:** As a user, I want a summary of scan results and the ability to export fixed content, so that I can repair my document and share findings.

#### Acceptance Criteria

1. WHEN a scan completes, THE App SHALL display a summary in the format "N lit, M snuffed, K relit" where N is the count of Alive links, M is the count of Dead links, and K is the count of Resurrected links.
2. WHEN the user triggers an export, THE Export_Module SHALL produce a fixed Markdown document in which every Dead or Resurrected link whose archive URL is available has its original URL replaced with its `https://web.archive.org/web/...` archive URL, and every Dead link with no available archive URL retains its original URL unchanged.
3. WHEN the user triggers an export, THE Export_Module SHALL produce a dead-link report Markdown file listing each Dead and Unknown link with its original URL, its status classification, and its archive URL if one was found or the text "No snapshot available" if none was found.
4. WHERE the user opts in to the GitHub Action export, THE Export_Module SHALL produce a GitHub Actions YAML workflow file that is syntactically valid YAML, declares a `pull_request` trigger, and includes a step that checks links in the repository.
5. WHEN the user triggers an export, THE App SHALL offer both the fixed Markdown file and the dead-link report file as simultaneous browser file downloads.
6. THE Export_Module's Markdown generation logic SHALL be verified with a round-trip property test: parse input Markdown → extract links → export fixed Markdown → re-parse fixed Markdown links and confirm every Dead link that had an available archive URL now resolves to that archive URL.
7. THE Export_Module SHALL be verified with property-based tests confirming: no Alive link URL is altered in the fixed Markdown output, every Resurrected link URL in the fixed output matches the pattern `https://web.archive.org/web/[0-9]{14}/https?://.+`, and exported Markdown parses without errors for arbitrary valid Markdown input containing between 1 and 60 links.

---

### Requirement 10: Keeper Voice and Error Handling

**User Story:** As a user, I want all messages and errors presented in the Keeper's voice, so that guidance is consistent and human even when things go wrong.

#### Acceptance Criteria

1. THE Keeper SHALL narrate each of the following state transitions with a distinct message: scan started, each batch of links checked, scan finished, individual revival success, and individual revival failure.
2. WHEN any serverless function returns an error response, THE App SHALL display a Keeper-voiced error message that identifies which operation failed and renders a visible retry button that re-invokes the same operation.
3. THE App SHALL display exactly one primary action button at all times, determined by the current application state, so the user always knows the next step.
4. WHEN a network error prevents the Page_Fetcher from retrieving a URL, THE App SHALL display a Keeper error message and render a text input area where the user can paste the page's Markdown content directly to continue the scan.
5. THE Keeper's error messages SHALL NEVER expose raw stack traces, internal IP addresses, or server-side implementation details to the user.

---

### Requirement 11: Sample Fixture and Offline Demo

**User Story:** As a user, I want the built-in sample to work without a live network connection, so that I can explore Vigil's features in any environment.

#### Acceptance Criteria

1. THE App SHALL include a Sample_Fixture as a bundled static file containing Markdown with at least 5 links and a mix of Alive, Dead, and Resurrected statuses.
2. WHEN the user activates the built-in sample, THE App SHALL load the Sample_Fixture and use pre-cached link-check results bundled with the static file rather than making live network requests, completing the display of results within 500 ms of activation.
3. THE Sample_Fixture's pre-cached results SHALL include at least one Alive link, one Dead link, and one Resurrected link to demonstrate the full status range.
4. WHEN the Sample_Fixture is active, THE App SHALL allow the user to trigger snapshot revival for a Dead link and receive a Resurrected result sourced from the cached fixture data without making a network request.

---

### Requirement 12: Typography and Design Tokens

**User Story:** As a user, I want Vigil's visual design to reinforce the resurrection metaphor, so that the experience feels thematic and intentional.

#### Acceptance Criteria

1. THE App SHALL apply the ink-violet background colour (`#0b0a14`) to the page background.
2. THE App SHALL use IM Fell English for all headings, Newsreader for body text, and JetBrains Mono for code and URL display.
3. THE App SHALL apply amber (`#f2a93b`) only to Alive candle flames and glow effects, ghost-blue (`#7fd6ff`) only to Resurrected candle flames and glow effects, and smoke grey (`#5b5870`) only to Dead candle smoke effects.
4. THE App SHALL tie emissive glow intensity directly to link health status and SHALL NOT use glow as a purely decorative effect.
5. THE App SHALL be mobile-responsive such that on viewports 320 px wide all primary content is readable without horizontal scrolling, all interactive controls have a tap target of at least 44 × 44 px, and no content is clipped or hidden behind overflow.

---

### Requirement 13: Deployment and Project Configuration

**User Story:** As a developer, I want Vigil to deploy to Vercel with a single command, so that I can publish and iterate quickly.

#### Acceptance Criteria

1. THE App SHALL include a `vercel.json` configuration that routes `/api/*` requests to the serverless functions and all other requests to the Vite-built static assets.
2. THE App SHALL be deployable to Vercel by running `vercel --prod` on a machine where the Vercel CLI is installed and authenticated, with no additional manual steps required beyond setting the environment variables listed in `.env.example`.
3. THE App SHALL include a `.env.example` file committed to the repository listing all environment variable names with placeholder values and descriptions.
4. THE App SHALL be published under the MIT license with a `LICENSE` file at the repository root.
5. THE App SHALL include a `README.md` with a "How I used Kiro" section and a list of every third-party library and API used.
6. THE App SHALL NEVER add `/.kiro` to `.gitignore`.

---

### Requirement 14: Hooks and Automation

**User Story:** As a developer, I want Kiro hooks to enforce code quality automatically, so that spec compliance and test coverage are maintained without manual checks.

#### Acceptance Criteria

1. THE App's repository SHALL include a Kiro hook that automatically runs `vitest --run` targeting the `/src/core` and `/api` directories within 5 seconds of any file save to those paths.
2. THE App's repository SHALL include a Kiro hook that, when any file under `/api` is saved, checks that the line coverage percentage for SSRF_Guard tests is equal to or greater than its value prior to the save and displays an error message if coverage has decreased.
3. WHERE a Kiro agent is configured, THE agent SHALL accept a URL string as input, perform a link-status check against that URL, and return the classification result as one of the values: Alive, Dead, or Unknown.
