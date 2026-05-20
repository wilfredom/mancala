from mancala.board import Board
from mancala.ai.minimax import MinimaxAgent, RandomAgent
from mancala.rules import apply_move, finalize, is_terminal, legal_moves, winner


def play_game(agent0, agent1, n=4, stones=3) -> int | None:
    board = Board.initial(n=n, stones=stones)
    agents = [agent0, agent1]
    while not is_terminal(board):
        agent = agents[board.to_move]
        move = agent.choose_move(board)
        assert move in legal_moves(board), f"Illegal move {move}"
        board = apply_move(board, move)
    return winner(finalize(board))


def test_minimax_returns_legal_move():
    agent = MinimaxAgent(depth=3, player=0)
    board = Board.initial()
    move = agent.choose_move(board)
    assert move in legal_moves(board)


def test_minimax_legal_move_various_positions():
    agent = MinimaxAgent(depth=2, player=1)
    board = Board(
        pits=(0, 0, 2, 0, 0, 0, 5, 3, 0, 1, 0, 2, 0, 10),
        to_move=1,
        n=6,
    )
    move = agent.choose_move(board)
    assert move in legal_moves(board)


def test_ai_vs_ai_terminates():
    # Small board so the game is fast
    a0 = MinimaxAgent(depth=2, player=0)
    a1 = MinimaxAgent(depth=2, player=1)
    result = play_game(a0, a1, n=3, stones=2)
    assert result in (0, 1, None)


def test_minimax_beats_random():
    # depth-3 minimax should beat random more often than not in a best-of-20
    wins = 0
    games = 20
    for _ in range(games):
        a0 = MinimaxAgent(depth=3, player=0)
        a1 = RandomAgent(player=1)
        w = play_game(a0, a1, n=4, stones=3)
        if w == 0:
            wins += 1
    assert wins > games // 2, f"Minimax only won {wins}/{games}"
