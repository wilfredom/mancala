# Mancala (Kalah)

A terminal Mancala game with a rich TUI, minimax AI with alpha-beta pruning, and configurable board size.

## Rules (Kalah variant)

- Two players share a board of **n pits per side** (default 6) and a **store** on each end.
- Each pit starts with **s stones** (default 4).
- On your turn, pick a non-empty pit on your side. Stones are sown one-by-one counter-clockwise, **skipping the opponent's store**.
- **Extra turn**: if your last stone lands in your own store, you move again.
- **Capture**: if your last stone lands in your own *empty* pit and the directly opposite pit is non-empty, you capture both piles into your store.
- The game ends when one side's pits are all empty. Each side's remaining stones go to that side's own store.
- Most stones in your store wins.

## Install

Requires [uv](https://github.com/astral-sh/uv).

```bash
git clone <repo>
cd mancala
uv sync
```

## Usage

```bash
# Human vs AI (you play first)
uv run mancala --mode human-vs-ai

# Human vs AI (AI plays first)
uv run mancala --mode human-vs-ai --ai-first

# Two humans, local PvP
uv run mancala --mode pvp

# AI vs AI (watch a game)
uv run mancala --mode ai-vs-ai --depth 6

# Custom board: 5 pits, 3 stones each, AI depth 4
uv run mancala --mode human-vs-ai --pits 5 --stones 3 --depth 4
```

When prompted, enter the pit index (0..n-1) on your own side. Illegal moves (empty pit or out of range) are rejected and re-prompted.

## Options

| Flag | Default | Description |
|------|---------|-------------|
| `--mode` | `human-vs-ai` | `pvp`, `human-vs-ai`, or `ai-vs-ai` |
| `--pits` | `6` | Number of pits per side |
| `--stones` | `4` | Starting stones per pit |
| `--depth` | `6` | AI minimax search depth (alpha-beta pruning) |
| `--ai-first` | off | In `human-vs-ai`, AI takes Player 1 slot and moves first |

## Reading the board

```
┌──────────────────────────────────────────┐
│      5   4   3   2   1   0   ← P2 indices│
│  S2  4   4   4   4   4   4               │
│      4   4   4   4   4   4   S1          │
│      0   1   2   3   4   5   ← P1 indices│
└──────────────────────────────────────────┘
```

- P2's pits are shown reversed so opposing pits line up vertically.
- `S1` / `S2` are the stores (right side for P1, left side for P2).
- After a move, a yellow `▼` marks the pit you picked and a green `▼` marks where the last stone landed. A "Captured N stones!" line appears when you capture.

## Project layout

```
src/mancala/
  board.py      Board state
  rules.py      Move legality, sowing, capture, termination
  game.py       Main game loop
  cli.py        Argument parsing
  ai/           Minimax + heuristic
  ui/           Rich renderer + human input prompt
tests/          pytest suite
```

## Run tests

```bash
uv run pytest -q
```
