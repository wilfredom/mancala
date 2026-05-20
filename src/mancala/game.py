import time
from mancala.board import Board
from mancala.rules import MoveResult, finalize, is_terminal, move_result, winner
from mancala.ui.renderer import console, render, render_final, _PLAYER_NAMES


def play(agent0, agent1, n: int = 6, stones: int = 4, ai_delay: float = 0.3) -> None:
    board = Board.initial(n=n, stones=stones)
    agents = [agent0, agent1]
    last_meta: MoveResult | None = None

    while not is_terminal(board):
        render(board, last_meta=last_meta)
        agent = agents[board.to_move]

        # Small pause before AI moves so the board is visible
        from mancala.ui.prompts import HumanAgent
        if not isinstance(agent, HumanAgent):
            time.sleep(ai_delay)

        move = agent.choose_move(board)
        if not isinstance(agent, HumanAgent):
            console.print(f"[dim]{_PLAYER_NAMES[board.to_move]} plays pit {move}[/]")
        last_meta = move_result(board, move)
        board = last_meta.board

    result = winner(finalize(board))
    render_final(board, result)
