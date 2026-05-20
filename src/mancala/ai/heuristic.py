from mancala.board import Board
from mancala.rules import finalize, is_terminal, winner

INF = float("inf")


def evaluate(board: Board, player: int) -> float:
    if is_terminal(board):
        f = finalize(board)
        w = winner(f)
        margin = abs(f.store(0) - f.store(1))
        if w == player:
            return INF + margin
        if w is None:
            return 0.0
        return -(INF + margin)

    my_store = board.store(player)
    opp_store = board.store(1 - player)
    my_side = sum(board.side_pits(player))
    opp_side = sum(board.side_pits(1 - player))
    return (my_store - opp_store) + 0.5 * (my_side - opp_side)
