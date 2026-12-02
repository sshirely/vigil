# The Wrapping

The Wrapping is a browser horror game in two acts. In Act 1 a mummy wakes and wraps you in bandages while it asks easy, funny general-knowledge questions. A correct answer unwraps you. A wrong or late answer wraps you more. When you are fully wrapped, the coffin closes and a ghost appears (game over). In Act 2 you carry the coffin through three puzzle rooms in a pyramid while the ghost closes in, and wrong moves raise the water. Place the coffin on the correct pedestal to escape. The ghost then forgets your face and mentions your wrong answers. You can load your own Quiz Pack, so it also works as a revision game.

**Play it.** Run `npm install` and `npm run dev`, then open the printed local URL. The game is the root page (`/`).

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

The Wrapping uses no external services or API keys.

## Deployment

The Wrapping is a static Vite build served from `dist/`. `vercel.json` rewrites every path to `index.html`. There are no serverless functions and no environment variables. To deploy, import the repository in Vercel or run `npx vercel --prod`. Run the tests with `npm test` and build with `npm run build`.

## How I used Kiro (The Wrapping)

- **Specs.** `.kiro/specs/the-wrapping/` contains `requirements.md`, `design.md` and `tasks.md`. The design lists numbered correctness properties, and each one has a fast-check property test in `src/core/__tests__` annotated with the requirements it validates. Tasks were executed one at a time.
- **Steering.** `.kiro/steering/` holds `product.md` (the game pitch), `architecture.md` (pure `src/core`, render, WebAudio-only audio, UI), `content-and-rules.md` (original assets, licensing and README rules), `quiz-voice.md` (question and quip tone), `voice-and-ux.md` (audio, Calm Mode, flash limit).
- **Hooks.** `.kiro/hooks/run-src-tests-on-save.json` runs `npm test` when a file in `src/core` or a test file under `src` is saved. `.kiro/hooks/run-tests-on-save.json` runs the `src/core` tests when a file in that folder is saved.
- **Custom agent.** `.kiro/agents/quiz-and-core-reviewer.json` reviews and extends Quiz Pack content and the pure rule modules in `src/core`. It may write only `src/data/defaultPack.json`, `src/data/samplePack.json` and `src/core/**`, and its shell access is limited to the test commands.
- **MCP.** See the next section.

<!-- BEGIN The Wrapping: MCP -->
### MCP

No workspace MCP configuration is committed. There is no `.kiro/settings/mcp.json` in this repo, and the game does not use an MCP server.

A developer can optionally add a server for research. For example, the official `fetch` server can be added to `.kiro/settings/mcp.json` and run with `uvx mcp-server-fetch`, which requires [uv](https://docs.astral.sh/uv/) and no credentials.
<!-- END The Wrapping: MCP -->
