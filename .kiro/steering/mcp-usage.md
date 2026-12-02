MCP and tool usage: the Link_Checker as an agent tool.

Status: Vigil does not ship a running MCP server. The Gravekeeper agent
(.kiro/agents/gravekeeper.json) uses the `shell` tool to run curl against the
`/api/check-links` serverless function. The function plays the role of an MCP
tool (named, schema-typed input and output); the transport is plain HTTP, not
the MCP protocol.

## Tool

- Name: `check-links` (HTTP: `POST {VIGIL_BASE_URL}/api/check-links`)
- Base URL: env var `VIGIL_BASE_URL`, default `http://localhost:3000`; use the
  deployed Vercel URL in production. The agent must call no other host.

## Input schema

Header `Content-Type: application/json`. Body:

    { "urls": string[] }   // 1 to 10 strings, each an http(s) URL

The Gravekeeper agent sends exactly one URL per call: `{ "urls": ["<url>"] }`.
Invalid JSON returns 400 `{ "error": "INVALID_JSON" }`. A missing, empty, non-string
or longer-than-10 `urls` array returns 400 `{ "error": "INVALID_URLS" }`.

## Output schema

200, `Content-Type: application/x-ndjson`, one JSON object per line, emitted as
each URL finishes (order is not guaranteed):

    { "url": string,
      "status": "Alive" | "Dead" | "Unknown",
      "httpStatus"?: number,
      "error"?: "SSRF_BLOCKED" | "REDIRECT_LIMIT" | "TIMEOUT" | "NXDOMAIN" | "TCP_REFUSED" }

Match the line whose `url` equals the input. If the request fails (non-200 or
unreachable), the agent reports `Unknown`.

## Invoking from the agent

    curl -s -X POST "$VIGIL_BASE_URL/api/check-links" -H "Content-Type: application/json" -d '{"urls":["https://example.com"]}'

On Windows PowerShell use `curl.exe`, `$env:VIGIL_BASE_URL`, and escape the JSON
quotes. The agent's shell permission allows only `curl *` and `curl.exe *`.

## Limits

- Max 10 URLs per request (the client batches larger scans).
- Concurrency 6 simultaneous outbound checks per request.
- 6 second timeout per URL; a timeout yields `Unknown` with `error: "TIMEOUT"`.
- HEAD first, GET retry on 4xx/5xx. Up to 5 redirect hops; more yields `Unknown`
  with `error: "REDIRECT_LIMIT"`.
- Honest `User-Agent` (`Vigil/1.0 (link revival tool)`) on every request.
- Unknown is never reclassified as Dead.

## SSRF considerations

- Only http/https. Every hostname is resolved and every address checked, on the
  first request and on each redirect hop.
- Loopback, private, link-local and cloud-metadata targets (including IPv6-mapped
  IPv4 forms) are blocked. The result is `status: "Unknown"` with
  `error: "SSRF_BLOCKED"`. The response never contains resolved IPs or internal
  network details; do not add any when reporting to the user.
- Malformed URLs are also reported as `SSRF_BLOCKED`.
- Do not use this tool to probe internal hosts. A blocked result is expected, not a bug.

## Exposing as a real MCP server (optional, not implemented)

A small stdio MCP server could register one tool `check_links` with the input
schema above, forward the call to `POST /api/check-links`, and return the parsed
NDJSON lines as the tool result. The SSRF guard and limits stay in the serverless
function, so the server needs no extra network logic. It would be registered in
`.kiro/settings/mcp.json`.
