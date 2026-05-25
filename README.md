# Mancala (Kalah)

A web-based Mancala game with minimax AI, alpha-beta pruning, and animated stone sowing.

![Mancala gameplay](web/game.png)

## Rules (Kalah variant)

- Two players share a board of **n pits per side** (default 6) and a **store** on each end.
- Each pit starts with **s stones** (default 4).
- On your turn, pick a non-empty pit on your side. Stones are sown one-by-one counter-clockwise, **skipping the opponent's store**.
- **Extra turn**: if your last stone lands in your own store, you move again.
- **Capture**: if your last stone lands in your own *empty* pit and the directly opposite pit is non-empty, you capture both piles into your store.
- The game ends when one side's pits are all empty. Each side's remaining stones go to that side's own store.
- Most stones in your store wins.

## Install

**Prerequisites:** [Node.js](https://nodejs.org) (v18+) and npm.

```bash
git clone https://github.com/wilfredom/mancala
cd mancala/web
npm install
```

`npm install` pulls all runtime and dev dependencies:

| Package | Role |
|---------|------|
| `express` + `cors` | Game log API server (port 3001) |
| `tsx` | Runs the Express server via TypeScript |
| `concurrently` | Launches Vite and Express together |
| `vite` | Dev server + bundler |
| `typescript` | Type checking |
| `vitest` | Test runner |

## Play

```bash
npm run dev
```

Open http://localhost:5173 in your browser. This starts both the Vite dev server and the Express log server.

## Features

### Gameplay
- **Click to play**: click any pit on your side to move.
- **Animated sowing**: stones land one-by-one counter-clockwise with visual feedback (🟢 chosen pit, 🔴 landing pit, "Captured!" message on capture).
- **Responsive UI**: SVG-based board that adapts to board size.
- **Coach mode**: enable the Coach checkbox in human-vs-AI mode to receive move suggestions and post-move feedback.

## Coach / LLM integration

The coach works out of the box with no setup — it uses minimax analysis to generate advice as template text.

For natural-language advice, connect a free [Groq](https://console.groq.com) API key:

1. Sign up at [console.groq.com](https://console.groq.com) (no credit card required).
2. Create an API key under **API Keys**.
3. In the game, enable **Coach** — a key field and model selector appear.
4. Paste your key. It is saved in `localStorage` and sent only to Groq's API.

When a key is present, the coach sends board state and move facts to the selected model and replaces template advice with natural prose. If the key is missing or the request fails, template advice is shown silently.

**Available models** (selectable in the UI):

| Model | ID |
|-------|----|
| Llama 3.1 8B Instant | `llama-3.1-8b-instant` |
| GPT OSS 20B | `openai/gpt-oss-20b` |
| Qwen3 32B | `qwen/qwen3-32b` |

### AI & Game Modes
- **Game modes**: Human vs AI, PvP (local), AI vs AI (watch).
- **AI opponent**: minimax with alpha-beta pruning. **Depth** controls search depth (1–12):
  - `1–3`: fast, weak
  - `4–6`: balanced (default 6)
  - `7+`: slower, stronger
- **AI vs AI**: run multiple games instantly (no animation) to watch AI self-play. Configure how many games to run.

### Coach
Enable **Coach** to get real-time guidance:
- **Prospective**: before your move, shows the AI's top recommendation and why.
- **Retrospective**: after your move, shows what you did vs. what the AI would have done.
- Coach also uses minimax, with its own configurable **Coach Depth** (1–12).

### Board Configuration
- **Pits**: number of pits per side (1–10, default 6).
- **Stones**: starting stones per pit (1–12, default 4).

### Game Log
- **Win tracker**: shows cumulative wins (P1, P2, draws) and a "Reset Wins" button to clear.
- **Copy last 10 games**: exports the last 10 game logs as JSON (useful for analysis or debugging).
- **Game log**: scrollable list of moves, indexed by move number, player, pit chosen, and current store counts.

## Test

```bash
cd web
npm test
```

Runs Vitest suite covering rules, game logic, and AI agents.

## Project layout

```
web/
  src/
    board.ts          Board interface + helpers
    rules.ts          Move legality, sowing, capture, termination
    game.ts           Game state machine + AI orchestration
    main.ts           DOM wiring + event handlers
    coach.ts          Minimax-based tip facts + template advice
    llm-coach.ts      Groq API integration (prospective + retrospective tips)
    ai/
      heuristic.ts    Evaluation function
      minimax.ts      Minimax + random agents
    ui/
      render.ts       SVG board construction
      animate.ts      Stone sowing animation
  tests/
    rules.test.ts     Rules coverage
  package.json        Dependencies (Vite, TypeScript, Vitest)
```

## Python TUI (reference implementation)

A terminal version is available in `src/mancala/` (Python, `uv`). Use this to validate rules or test different board sizes offline.

```bash
uv sync
uv run mancala --mode human-vs-ai
```

See `src/mancala/` for details.
