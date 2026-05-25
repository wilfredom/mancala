# CLAUDE.md — Mancala project notes

Orientation for Claude. Avoid re-reading the whole codebase; consult this first, then jump to the specific file.

## Repo layout

Two independent codebases coexist:

```
src/mancala/   Python TUI  (uv, rich, pytest)
web/           TypeScript web frontend  (Vite, Vitest, vanilla TS + SVG)
tests/         Python tests
```

Python TUI is the reference implementation; web is the active UI. Neither depends on the other.

---

## Web frontend (`web/`)

**Run:** `cd web && npm run dev` → http://localhost:5173  
**Test:** `cd web && npm test`  
**Type-check:** `cd web && npx tsc --noEmit`

### Module map

```
web/src/
  board.ts          Board interface + helpers (pitIndex, store, sidePits, storeIdx, initialBoard)
  rules.ts          legalMoves, sow, applyMove, moveResult, isTerminal, finalize, winner, sowPath
  game.ts           Game class: state machine, AI loop, AiAnimator callback
  main.ts           Entry point: DOM wiring, startGame, click handlers, onUpdate
  coach.ts          prospectiveTip, retrospectiveTip (template strings); also exports
                    ProspectiveFacts, RetrospectiveFacts, computeProspectiveFacts,
                    computeRetrospectiveFacts for LLM integration
  llm-coach.ts      Groq API integration: llmProspectiveTip(facts, apiKey),
                    llmRetrospectiveTip(facts, apiKey) — returns "" / null on any error
                    (silent fallback). API key stored in localStorage("groq-api-key").
  ai/
    heuristic.ts    evaluate(board, player), INF = Infinity
    minimax.ts      createMinimaxAgent(depth, player), createRandomAgent()
  ui/
    render.ts       createSvgBoard(n), updateBoard(...) — SVG construction + markers
    animate.ts      animateSow(svg, board, localIdx, opts), showThinking, hideThinking
  styles.css
web/tests/
  rules.test.ts     15 tests — port of Python test_rules.py
```

### Board representation (same in both Python and TS)

`pits` array of length `2n + 2`. For default `n=6`:

```
index:  0  1  2  3  4  5   6    7  8  9 10 11 12   13
        └── P0 pits ──┘  P0store └── P1 pits ──┘  P1store
```

- P0 store: index `n`. P1 store: index `2n+1`.
- `pitIndex(board, player, local)`: P0 → `local`, P1 → `n + 1 + local`.
- Board is immutable — every mutation returns a new object.

### Key constants / animation

- `STEP_MS_HUMAN = 80` in `animate.ts` — human sow animation speed.
- AI sow: `stepMs: 220, highlight: true` — set in `main.ts:startGame` via the `AiAnimator` callback.
- `highlight: true` flashes each pit as the stone lands (`flashPit` in `animate.ts`).

### Game loop / AI wiring (`game.ts`)

`Game` constructor takes `(config, onUpdate, aiAnimator?)`.  
- `aiAnimator(preBoard, localIdx)` is called **before** `applyMove` so the animation uses the correct pre-move board state.  
- `runAiIfNeeded` loops while the current player has an agent; breaks on human turn.  
- `busy = true` triggers the thinking indicator in `onUpdate` before minimax runs.

### SVG board layout (`render.ts`)

- P2 (player 1) pits rendered top row, **right-to-left** (pit n-1 on left, pit 0 on right).
- P1 (player 0) pits rendered bottom row, left-to-right.
- P1 store: right side (`#store-p0`). P2 store: left side (`#store-p1`).
- Pit element IDs: `#pit-p0-{local}`, `#pit-p1-{local}`.
- Markers (🟢 chosen, 🔴 landing) appended as `<text class="marker">` elements; cleared on each `updateBoard` call.

### MoveResult fields (TS)

`{ board, player, chosenLocal, landingPlayer, landingLocal, landedInStore, captured }`  
- `landingPlayer` (0|1|null) indicates which side was landed on — used to route the 🔴 marker to the correct row.

### Coach / LLM wiring (`coach.ts`, `llm-coach.ts`, `main.ts`)

- `coach.ts` exports both the template functions (`prospectiveTip`, `retrospectiveTip`) and the
  fact-extraction functions (`computeProspectiveFacts`, `computeRetrospectiveFacts`) that produce
  `ProspectiveFacts` / `RetrospectiveFacts` structs (1-indexed pits for display).
- `llm-coach.ts` is a pure I/O layer — takes facts + API key, calls Groq, returns `""` / `null` on
  any error so the caller always falls back to template text silently.
- `main.ts` uses a **two-step render**: show template text immediately, then replace with LLM text
  when the async call resolves. A stale-board guard (`pendingProspectiveBoard === capturedBoard`)
  prevents overwriting the coach panel after the human has already moved.
- Groq API key stored in `localStorage("groq-api-key")`. Model: `llama-3.1-8b-instant`.

---

## Python TUI (`src/mancala/`)

**Run:** `uv run mancala …`  **Test:** `uv run pytest -q`

### Module map

```
src/mancala/
  board.py        Board dataclass (frozen). Layout + index helpers.
  rules.py        Move legality, sowing, capture, terminal/finalize/winner. MoveResult.
  game.py         play() loop: render → agent.choose_move → move_result → repeat.
  cli.py          argparse + agent wiring for --mode {pvp, human-vs-ai, ai-vs-ai}.
  __main__.py     `python -m mancala` shim.
  ai/
    base.py       Agent Protocol (choose_move(board) -> int).
    heuristic.py  evaluate(board, player).
    minimax.py    MinimaxAgent (alpha-beta, extra-turn aware), RandomAgent.
  ui/
    renderer.py   render(board, last_meta, message), render_final.
    prompts.py    HumanAgent (console input loop).
```

### Renderer

- P1's row rendered right-to-left. Markers: 🟢 chosen, 🔴 landing (6-row table with dedicated buffer rows above/below for markers).
- `MoveResult` has `landing_player` field (added to fix cross-side landing bug).

### Capture rule (`rules.py`)

`_apply_capture_and_finish`: triggers iff last stone did **not** land in own store, `pits[pos] == 1` (proxy for "landed on empty pit"), `pos` is on current player's side, opposite pit non-empty. `_opposite(i, n)`: P0 pit `i` ↔ global `2n - i`.

### AI

Alpha-beta minimax. `evaluate`: terminal → ±INF±margin; else `(my_store - opp_store) + 0.5*(my_side - opp_side)`. `depth=6` default; depth 8-10 still fast for `n=6`.

---

## Shared conventions

- "local index" = 0..n-1 relative to a player; "global index" = position in `pits`.
- All functions take/return Board by value — never mutate.
- Tests use `boardFrom(pits, toMove)` helper (TS: `web/tests/rules.test.ts:4`, Python: `tests/test_rules.py:5`).
- New agents: implement `chooseMove(board) -> int` (TS) / `choose_move(board) -> int` (Python). No base class needed.

## Known issues

- No test for **Player 1 capture path** or **wraparound sowing** in either codebase.
- Open capture bug (Python TUI, 2026-05-20): reported not firing in one game; logic reviewed and looks correct — likely a display misread. Repro via `MoveResult.captured` field before assuming logic is wrong.
