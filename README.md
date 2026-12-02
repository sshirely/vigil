# Vigil

## Overview

Vigil finds dead links and brings them back. Paste a URL or a block of Markdown, and Vigil extracts every `http(s)` link, checks each one through a serverless function, and shows the results as a graveyard scene (React Three Fiber). Alive links glow and dead ones become headstones. You can "revive" a dead link by looking up its most recent Wayback Machine snapshot. You can then export a Markdown file with dead links replaced by archive URLs, plus a short report.

No account or API key is needed.

## Usage

**Quick start**

```sh
npm install
npm run dev
```

Open the printed local URL. Paste a URL or Markdown into the input, then press Enter (Shift+Enter inserts a new line) or use the scan button. To try it without your own content, choose **Load sample**, which fills in a built-in Markdown document with a mix of live and dead links.

**Environment variables.** None are required (see `.env.example`). The Gravekeeper agent reads `VIGIL_BASE_URL` (default `http://localhost:3000`); see the MCP section below.

**Deploy to Vercel.** Vercel detects the Vite app and the functions in `api/`, and `vercel.json` holds the project config.

```sh
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

You can also import the repository in the Vercel dashboard. No environment variables need to be set. To run the `api/` functions locally together with the app, use `vercel dev`.

**Run the tests.** Tests use Vitest, with fast-check for property tests and msw for HTTP mocking.

```sh
npm test        # vitest --run, single pass
npx vitest      # watch mode
```

**Build.** `npm run build` type-checks with `tsc -b` and builds with Vite.

## How I used Kiro

- **Specs.** The app was planned and built from a spec in `.kiro/specs/vigil/` (requirements, design, and a task list). Property-based tests are tied to numbered requirements.
- **Steering files.** `.kiro/steering/` holds project context for Kiro: `product.md`, `architecture.md`, `security.md` (SSRF rules), `voice-and-ux.md` (tone and accessibility), and `mcp-usage.md` (how to call the link-check tool).
- **Hooks.** `.kiro/hooks/` holds automation: `run-tests-on-save.json` runs the tests on save, and `ssrf-coverage-guard.json` (with `ssrf-coverage-check.mjs` and a baseline file) guards test coverage of the SSRF guard.
- **Gravekeeper agent.** `.kiro/agents/gravekeeper.json` is a custom agent that checks one URL through `/api/check-links` and answers `Alive`, `Dead`, or `Unknown`.
- **Spec-driven task execution.** Work proceeded one task at a time from `.kiro/specs/vigil/tasks.md`, each checked against its requirements.

## Third-Party Libraries

| Library | Use |
| --- | --- |
| [React](https://react.dev) | UI |
| [TypeScript](https://www.typescriptlang.org) | Language and type checking |
| [Vite](https://vitejs.dev) | Dev server and build |
| [Tailwind CSS](https://tailwindcss.com) | Styling |
| [three](https://threejs.org) | 3D rendering |
| [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) | React renderer for three |
| [@react-three/drei](https://github.com/pmndrs/drei) | Helpers for react-three-fiber |
| [zustand](https://github.com/pmndrs/zustand) | State management |
| [p-limit](https://github.com/sindresorhus/p-limit) | Concurrency limit for link checks |
| [unified](https://unifiedjs.com) + [remark-parse](https://github.com/remarkjs/remark) | Markdown parsing and link extraction |
| [ip-cidr](https://github.com/davidmarkclements/ip-cidr) | CIDR matching in the SSRF guard |
| [js-yaml](https://github.com/nodeca/js-yaml) | YAML parsing (dev dependency) |
| [Vitest](https://vitest.dev) | Test runner |
| [fast-check](https://fast-check.dev) | Property-based testing |
| [msw](https://mswjs.io) | HTTP mocking in tests |

**Services**

- [Wayback Machine Availability API](https://archive.org/help/wayback_api.php) (Internet Archive), used to find snapshots of dead links.

**Fonts** (via Google Fonts): IM Fell English, Newsreader, and JetBrains Mono.

Vigil is released under the MIT License (see `LICENSE`).

## MCP and Agent Integration

Vigil includes a Kiro agent, **Gravekeeper** (`.kiro/agents/gravekeeper.json`). Given one `http(s)` URL, it replies `Alive`, `Dead`, or `Unknown`.

**How it calls the tool.** The agent calls the `/api/check-links` serverless function as a tool. It does this with its `shell` tool and `curl`, not through a running MCP server. It reads the base URL from the `VIGIL_BASE_URL` environment variable (default `http://localhost:3000`; use your Vercel URL in production). Its shell permission allows only `curl` commands. The function has what MCP expects of a tool: a name, a typed JSON input, and a typed output. The transport is HTTP rather than the MCP protocol.

**Example invocation**

```sh
curl -s -X POST "$VIGIL_BASE_URL/api/check-links" \
  -H "Content-Type: application/json" \
  -d '{"urls":["https://example.com/gone"]}'
```

On Windows PowerShell, use `curl.exe` and `$env:VIGIL_BASE_URL`, and escape the JSON quotes.

**Expected output** is NDJSON, one object per URL:

```json
{"url":"https://example.com/gone","status":"Dead","httpStatus":404}
```

`status` is `Alive`, `Dead`, or `Unknown`. `error` appears when no HTTP status was obtained or the check was refused (`SSRF_BLOCKED`, `TIMEOUT`, `REDIRECT_LIMIT`, `NXDOMAIN`, `TCP_REFUSED`). The agent reports the status word plus a short note.

**Limits and safety.** Each request accepts at most 10 URLs, checks 6 at a time, and allows 6 seconds per URL. Private, loopback, link-local, and metadata addresses are blocked and returned as `Unknown` with `error: "SSRF_BLOCKED"`. No IP details are included in the response.

**Exposing it as a real MCP server.** This is not implemented. A small MCP server could register a `check_links` tool that forwards `{ "urls": [...] }` to `/api/check-links` and returns the parsed NDJSON lines. Full schema and details are in `.kiro/steering/mcp-usage.md`.

---

# The Wrapping

The Wrapping is a browser horror game in two acts. In Act 1 a mummy wakes and wraps you in bandages while it asks easy, funny general-knowledge questions. A correct answer unwraps you. A wrong or late answer wraps you more. When you are fully wrapped, the coffin closes and a ghost appears (game over). In Act 2 you carry the coffin through three puzzle rooms in a pyramid while the ghost closes in, and wrong moves raise the water. Place the coffin on the correct pedestal to escape. The ghost then forgets your face and mentions your wrong answers. You can load your own Quiz Pack, so it also works as a revision game.

**Play it.** Run `npm run dev` and open `/?game=wrapping` or `/#wrapping`. The repo also hosts the older Vigil app at `/`.

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Click or tap answers, chamber choices, the mute button and the pack loader. Touch targets are at least 44 px. |
| `1`-`4` or `A`-`D` | Choose an answer by its position on screen. |
| Arrow keys, `Enter`, `Space` | Move and select in the Act 2 chambers. |
| `Space` or `Right Arrow` | Take the next step of the exit run. |
| `Enter` or `Space` | Skip the intro. |
| `Enter` | Retry after game over. |
| `M` | Mute or unmute. A mute button is always visible. |

**Calm Mode and reduced motion.** A warning screen appears before any sound or scare and offers Calm Mode. Calm Mode turns off jump scares, strobe and shake, and lowers stingers. The game also follows the browser's `prefers-reduced-motion` setting, for example with longer fades. Flashing always stays under 3 per second.

<!-- BEGIN The Wrapping: Quiz Pack format -->

## Quiz Pack format

The Wrapping plays a quiz from a Quiz Pack, a single JSON document.

**Schema**

```json
{
  "title": "string",
  "questions": [
    {
      "id": "string (optional)",
      "text": "string",
      "options": ["string", "string", "string", "string"],
      "correctIndex": 0
    }
  ]
}
```

**Fields**

| Field | Required | Description |
| --- | --- | --- |
| `title` | yes | Non-empty string. |
| `questions` | yes | Array of question objects. |
| `questions[].id` | no | String. If missing or empty, `q1`, `q2`, ... is assigned by position. |
| `questions[].text` | yes | Non-empty string. Shown as plain text. |
| `questions[].options` | yes | Exactly 4 non-empty strings. |
| `questions[].correctIndex` | yes | Integer from 0 to 3, the position of the right option. |

**Limits**

- 10 to 200 questions.
- Exactly 4 options per question.
- `correctIndex` is an integer from 0 to 3.
- At most 256 KB (UTF-8 bytes) for the whole pack.

A pack that breaks a rule is rejected with a message for each problem, and the current pack stays active. A file over 256 KB is rejected before it is read.

**How to load a pack.** On the start screen, open **Load a quiz pack**. Choose a `.json` file under "Pack file", or paste the JSON under "Or paste a pack" and press **Load pasted pack**. The title of the loaded pack appears next to "Active pack". **Use default pack** switches back to the built-in pack.

**Example**

```json
{
  "title": "Mini Pack",
  "questions": [
    {
      "id": "q1",
      "text": "What do vampires famously dislike?",
      "options": ["Garlic", "Pizza", "Moonlight", "Capes"],
      "correctIndex": 0
    }
  ]
}
```

(This snippet shows one question. A real pack needs at least 10.)

**Sample pack.** A ready-made 12-question pack lives at `src/data/samplePack.json`.

<!-- END The Wrapping: Quiz Pack format -->

## Sources, libraries and licenses

- **Art.** All visuals are procedural, drawn with canvas and DOM (grain, fog, flicker, vignette, silhouettes). No third-party images are used.
- **Sound.** All audio is synthesized at runtime with the Web Audio API. There are no audio files and no third-party sound assets.
- **Quiz content.** The questions in `src/data/defaultPack.json` and `src/data/samplePack.json` are original.
- **Fonts.** IM Fell English, Newsreader and JetBrains Mono, loaded from Google Fonts in `src/index.css`. All three use the SIL Open Font License 1.1.

**Libraries used by The Wrapping** (from `package.json`)

| Library | Use | License |
| --- | --- | --- |
| [React](https://react.dev) + react-dom | UI | MIT |
| [zustand](https://github.com/pmndrs/zustand) | Game store | MIT |
| [Vite](https://vitejs.dev) + @vitejs/plugin-react | Dev server and build | MIT |
| [TypeScript](https://www.typescriptlang.org) | Language and type checking | Apache-2.0 |
| [Tailwind CSS](https://tailwindcss.com), PostCSS, Autoprefixer | Styling | MIT |
| [Vitest](https://vitest.dev) | Test runner | MIT |
| [fast-check](https://fast-check.dev) | Property-based tests | MIT |

The other dependencies (three, @react-three/fiber, @react-three/drei, unified, remark-parse, p-limit, ip-cidr, msw, js-yaml) belong to Vigil and are listed above. The Wrapping uses no external services or API keys.

## Deployment

The Wrapping ships in the same Vite build as Vigil and is served as static files on Vercel (see the Vigil deploy steps above). It needs no environment variables.

## How I used Kiro (The Wrapping)

- **Specs.** `.kiro/specs/the-wrapping/` contains `requirements.md`, `design.md` and `tasks.md`. The design lists numbered correctness properties, and each one has a fast-check property test in `src/core/__tests__` annotated with the requirements it validates. Tasks were executed one at a time.
- **Steering.** `.kiro/steering/` holds `product.md` (the game pitch), `architecture.md` (pure `src/core`, render, WebAudio-only audio, UI), `content-and-rules.md` (original assets, licensing and README rules), `quiz-voice.md` (question and quip tone), `voice-and-ux.md` (audio, Calm Mode, flash limit), plus the Vigil files `security.md` and `mcp-usage.md`.
- **Hooks.** `.kiro/hooks/run-src-tests-on-save.json` runs `npm test` when a file in `src/core` or a test file under `src` is saved. `.kiro/hooks/run-tests-on-save.json` runs the `src/core` and `api` tests when a file in those folders is saved.
- **Custom agent.** `.kiro/agents/quiz-and-core-reviewer.json` reviews and extends Quiz Pack content and the pure rule modules in `src/core`. It may write only `src/data/defaultPack.json`, `src/data/samplePack.json` and `src/core/**`, and its shell access is limited to the test commands.
- **MCP.** See the next section.

<!-- BEGIN The Wrapping: MCP -->
### MCP

No workspace MCP configuration is committed. There is no `.kiro/settings/mcp.json` in this repo, and the game does not use an MCP server. The existing MCP guidance, `.kiro/steering/mcp-usage.md`, covers Vigil: it describes the `/api/check-links` function as an agent tool called over plain HTTP rather than the MCP protocol.

A developer can optionally add a server for research. For example, the official `fetch` server can be added to `.kiro/settings/mcp.json` and run with `uvx mcp-server-fetch`, which requires [uv](https://docs.astral.sh/uv/) and no credentials.
<!-- END The Wrapping: MCP -->
