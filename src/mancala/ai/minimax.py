import random
from mancala.board import Board
from mancala.ai.heuristic import evaluate, INF
from mancala.rules import apply_move, is_terminal, legal_moves


class MinimaxAgent:
    def __init__(self, depth: int, player: int):
        self.depth = depth
        self.player = player

    def choose_move(self, board: Board) -> int:
        moves = legal_moves(board)
        best_score = -INF
        best_moves: list[int] = []
        for m in moves:
            score = self._search(apply_move(board, m), self.depth - 1, -INF, INF)
            if score > best_score:
                best_score = score
                best_moves = [m]
            elif score == best_score:
                best_moves.append(m)
        return random.choice(best_moves)

    def _search(self, board: Board, depth: int, alpha: float, beta: float) -> float:
        if depth == 0 or is_terminal(board):
            return evaluate(board, self.player)

        moves = legal_moves(board)
        if not moves:
            return evaluate(board, self.player)

        # If the move gave the same player an extra turn, we're still maximising.
        # If it switched to the opponent, we're minimising.
        maximising = board.to_move == self.player

        if maximising:
            value = -INF
            for m in moves:
                child = apply_move(board, m)
                value = max(value, self._search(child, depth - 1, alpha, beta))
                alpha = max(alpha, value)
                if alpha >= beta:
                    break
            return value
        else:
            value = INF
            for m in moves:
                child = apply_move(board, m)
                value = min(value, self._search(child, depth - 1, alpha, beta))
                beta = min(beta, value)
                if beta <= alpha:
                    break
            return value


class RandomAgent:
    def __init__(self, player: int):
        self.player = player

    def choose_move(self, board: Board) -> int:
        return random.choice(legal_moves(board))
