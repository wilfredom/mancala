from typing import Protocol
from mancala.board import Board


class Agent(Protocol):
    def choose_move(self, board: Board) -> int:
        """Return a legal local pit index (0..n-1)."""
        ...
