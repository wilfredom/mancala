from rich.console import Console
from mancala.board import Board
from mancala.rules import legal_moves

console = Console()


class HumanAgent:
    def __init__(self, player: int):
        self.player = player

    def choose_move(self, board: Board) -> int:
        valid = legal_moves(board)
        while True:
            try:
                raw = console.input(f"[bold]Choose pit (0-{board.n - 1}): [/]").strip()
                idx = int(raw)
                if idx in valid:
                    return idx
                console.print(f"[red]Pit {idx} is not a legal move. Legal: {valid}[/]")
            except (ValueError, EOFError):
                console.print("[red]Enter a number.[/]")
