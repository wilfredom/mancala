from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich import box
from mancala.board import Board

console = Console()

_PLAYER_COLORS = ["cyan", "magenta"]
_PLAYER_NAMES = ["Player 1", "Player 2"]

_CHOSEN_MARKER = "🟢"
_LANDING_MARKER = "🔴"


def _marker_cell(local: int, chosen: int | None, landing: int | None) -> str:
    if local == chosen and local == landing:
        return _CHOSEN_MARKER
    if local == chosen:
        return _CHOSEN_MARKER
    if local == landing:
        return _LANDING_MARKER
    return ""


def render(board: Board, last_meta=None, message: str = "") -> None:
    from mancala.rules import MoveResult
    n = board.n
    active = board.to_move

    # P1 pits displayed right-to-left (so they face P0's pits)
    p1_pits = list(reversed(board.side_pits(1)))
    p0_pits = list(board.side_pits(0))
    p0_store = board.store(0)
    p1_store = board.store(1)

    # Unpack move metadata for annotations
    meta: MoveResult | None = last_meta
    p0_chosen = p0_landing = p1_chosen = p1_landing = None
    if meta is not None:
        if meta.player == 0:
            p0_chosen = meta.chosen_local
        else:
            p1_chosen = meta.chosen_local
        if meta.landing_player == 0:
            p0_landing = meta.landing_local
        elif meta.landing_player == 1:
            p1_landing = meta.landing_local

    table = Table(box=box.ROUNDED, show_header=False, padding=(0, 1))
    table.add_column(justify="center", min_width=4)
    for _ in range(n):
        table.add_column(justify="center", min_width=4)
    table.add_column(justify="center", min_width=4)

    landed_in_p0_store = meta is not None and meta.player == 0 and meta.landed_in_store
    landed_in_p1_store = meta is not None and meta.player == 1 and meta.landed_in_store
    p1_store_cell = f"[{_PLAYER_COLORS[1]}]{p1_store}[/]" + (" " + _LANDING_MARKER if landed_in_p1_store else "")
    p0_store_cell = f"[{_PLAYER_COLORS[0]}]{p0_store}[/]" + (" " + _LANDING_MARKER if landed_in_p0_store else "")

    # Row 0: P2 marker buffer (reversed: n-1 .. 0)
    p2_marker_cells = [_marker_cell(n - 1 - i, p1_chosen, p1_landing) for i in range(n)]
    table.add_row("", *p2_marker_cells, "")

    # Row 1: P2 pit indices (reversed)
    p2_idx_cells = [f"[dim]{n - 1 - i}[/]" for i in range(n)]
    table.add_row("", *p2_idx_cells, "")

    # Row 2: P2 stones (reversed)
    p2_stone_cells = []
    for v in p1_pits:
        color = _PLAYER_COLORS[1] if active == 1 else "dim"
        p2_stone_cells.append(f"[{color}]{v}[/]")
    table.add_row(p1_store_cell, *p2_stone_cells, "")

    # Row 3: P0 stones
    p1_stone_cells = []
    for v in p0_pits:
        color = _PLAYER_COLORS[0] if active == 0 else "dim"
        p1_stone_cells.append(f"[{color}]{v}[/]")
    table.add_row("", *p1_stone_cells, p0_store_cell)

    # Row 4: P0 pit indices (0 .. n-1)
    p1_idx_cells = [f"[dim]{i}[/]" for i in range(n)]
    table.add_row("", *p1_idx_cells, "")

    # Row 5: P0 marker buffer
    p1_marker_cells = [_marker_cell(i, p0_chosen, p0_landing) for i in range(n)]
    table.add_row("", *p1_marker_cells, "")

    title = f"[{_PLAYER_COLORS[active]} bold]{_PLAYER_NAMES[active]}'s turn[/]"
    if meta is not None and meta.landed_in_store:
        title += "  🔴 landed in store — extra turn"
    if message:
        title += f"  [yellow]{message}[/]"

    console.print(Panel(table, title=title, border_style=_PLAYER_COLORS[active]))

    if meta is not None and meta.captured > 0:
        console.print(f"[yellow]  Captured {meta.captured} stones![/]")


def render_final(board: Board, result: int | None) -> None:
    from mancala.rules import finalize
    board = finalize(board)
    render(board, message="Game over!")
    if result is None:
        console.print("[bold yellow]It's a draw![/]")
    else:
        console.print(f"[bold green]{_PLAYER_NAMES[result]} wins![/]")
