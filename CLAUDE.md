# CLAUDE.md — Mancala project notes

Orientation for Claude. Avoid re-reading the whole codebase; consult this first, then jump to the specific file.

## Stack

- Python ≥3.11, [uv](https://github.com/astral-sh/uv) for env/deps, `rich` for TUI, `pytest` for tests.
- Entry point: `mancala.cli:main` (also `python -m mancala`).
- Run game: `uv run mancala …`. Run tests: `uv run pytest -q`.

## Module map

```
src/mancala/
  board.py        Board dataclass (frozen). Layout + index helpers.
  rules.py        Move legality, sowing, capture, terminal/finalize/winner. MoveResult.
  game.py         play() loop: render → agent.choose_move → move_result → repeat.
  cli.py          argparse + agent wiring for --mode {pvp, human-vs-ai, ai-vs-ai}.
  __main__.py     `python -m mancala` shim.
  ai/
    base.py       Agent Protocol (choose_move(board) -> int).
    heuristic.py  evaluate(board, player). Terminal => ±INF±margin; else store diff + 0.5·side diff.
    minimax.py    MinimaxAgent (alpha-beta, extra-turn aware), RandomAgent.
  ui/
    renderer.py   render(board, last_meta, message), render_final. Rich tables + markers.
    prompts.py    HumanAgent (console input loop).
tests/
  test_board.py, test_rules.py, test_ai.py
```

## Board representation (critical — memorize this)

Single tuple `Board.pits` of length `2n + 2`. For default `n=6`:

```
index:  0  1  2  3  4  5   6    7  8  9 10 11 12   13
        └── P0 pits ──┘  P0store └── P1 pits ──┘  P1store
```

- `Board.pit_index(player, local_idx)` converts local (0..n-1) → global. P0: `local`, P1: `n + 1 + local`.
- `Board.store(player)` returns the stone count; `_store_idx`: P0=`n`, P1=`2n+1`.
- `Board.side_pits(player)` slices the player's 6 pits.
- `Board.initial(n=6, stones=4)` builds the start state with `to_move=0`.
- `Board` is **frozen**: every mutation returns a new `Board`. Don't mutate `pits`; rules.py copies to a list, then re-tuples.

## Sowing and capture (rules.py)

Sowing (`_sow`): pick up stones from chosen pit, walk counter-clockwise (index `+1 mod 2n+2`), **skip opponent's store**, drop one per step. Returns `(pits, final_pos, own_store, opp_store)`.

Capture (`_apply_capture_and_finish`): triggers iff
1. last stone did **not** land in own store (no extra turn),
2. `pits[pos] == 1` — proxy for "landed on previously empty pit" (the start pit was zeroed and each pit only ever receives +1 per sow step; the only way to wrap onto the start pit and end there is if it ends with >1 stone, so this proxy is safe),
3. `pos` is on the current player's side,
4. opposite pit (`_opposite`) is non-empty.

`_opposite(global_idx, n)`: P0 pit `i` ↔ P1 pit `2n - i`. Verified for both sides.

Extra turn: `pos == own_store` ⇒ same player moves again (`next_player = player`). `game.play` loop is stateless about this — `Board.to_move` carries it.

Terminal: one side's pits all empty. `finalize` sweeps each side's remaining stones to that side's own store. `winner` compares stores (None on draw). **Note the Kalah variant here**: leftover stones go to *their owner's* store, not "to the player who emptied first."

## MoveResult (rules.MoveResult)

Returned by `move_result(board, local_idx)` — used by the renderer for annotations:
- `chosen_local`, `landing_local` (None if landed in store), `landed_in_store`, `captured`, `player`.
- `apply_move` is the version without metadata; minimax and tests use it.

## Renderer (ui/renderer.py)

P1's row is rendered **right-to-left** so the pits visually face P0's. The index row for P1 passes `n - 1 - i` to `_idx_cell` while `p1_chosen`/`p1_landing` are raw locals — so a marker on P1 pit `k` appears at visual column `n - 1 - k`, which is the correct visual position. (If you change this, verify by setting `--ai-first` and watching where the ▼ lands.)

Markers: `▼` yellow = chosen pit, `▼` green = landing pit. "extra turn" banner in panel title; "Captured N stones!" line printed after the panel.

## AI

`MinimaxAgent(depth, player)`:
- Root: pick the move with best score for `self.player`. Ties broken randomly.
- Recursion: maximising iff `child.to_move == self.player`. This handles extra-turn chains correctly without special-casing — depth still decrements each ply (an extra turn consumes depth).
- Alpha-beta. `evaluate` returns ±INF±margin at terminal so deeper/faster wins are preferred.
- `depth=6` default. Increase for stronger play; branching factor is small so depth 8-10 is fine for `n=6`.

## Known issues / context

- **Open bug (handover 2026-05-20):** user reported a game where capture appeared not to fire. The rule logic in `rules.py` looks correct on review and tests pass — likely either (a) misperception (capture only requires `pits[pos] == 1` *after* sowing on own side, opposite non-empty), or (b) a renderer issue showing the wrong landing pit. Repro should ideally print the full `MoveResult` to inspect `captured` directly before assuming the rule logic is wrong.
- No test exists for **Player 1 capture path** or **wraparound sowing**. Worth adding when touching `rules.py`.

## Conventions

- "local index" = 0..n-1 relative to a player; "global index" = position in the `pits` tuple.
- Functions take/return `Board` by value — never mutate.
- Tests use `board_from(pits_list, to_move)` helper (see `tests/test_rules.py:5`) to build arbitrary positions.
- New agents: implement `choose_move(board) -> int` (local index). No base class needed; `Agent` is a Protocol.
