SSRF protection is mandatory: only http/https; resolve DNS and reject loopback,
private, link-local and metadata IP ranges, also on every redirect (max 5).
Timeout 6s per request, concurrency max 6, max 60 links per scan, response size cap.
Send an honest User-Agent. Cache Wayback results. Respect Internet Archive's terms
and rate limits. No API keys needed; if any are ever added: env vars only, .env in
.gitignore, .env.example committed. NEVER add /.kiro to .gitignore.
Use only original sample content. No third-party logos/trademarks in UI or video.
List every third-party library and API in README.