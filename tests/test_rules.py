from mancala.board import Board
from mancala.rules import apply_move, finalize, is_terminal, legal_moves, winner


def board_from(pits: list[int], to_move: int = 0) -> Board:
    n = (len(pits) - 2) // 2
    return Board(pits=tuple(pits), to_move=to_move, n=n)


def test_legal_moves_all():
    b = Board.initial()
    assert legal_moves(b) == [0, 1, 2, 3, 4, 5]


def test_legal_moves_some_empty():
    # p0 has stones only in pit 2
    b = board_from([0, 0, 4, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0])
    assert legal_moves(b) == [2]


def test_legal_moves_player1():
    b = Board(pits=(4, 4, 4, 4, 4, 4, 0, 4, 0, 4, 0, 4, 0, 0), to_move=1, n=6)
    assert legal_moves(b) == [0, 2, 4]


def test_apply_move_basic_sowing():
    b = Board.initial()
    # Player 0 picks pit 0 (4 stones): lands in pits 1,2,3,4
    result = apply_move(b, 0)
    assert result.pits[0] == 0
    assert result.pits[1] == 5
    assert result.pits[2] == 5
    assert result.pits[3] == 5
    assert result.pits[4] == 5
    assert result.pits[5] == 4  # unchanged
    assert result.pits[6] == 0  # store untouched
    assert result.to_move == 1  # no extra turn


def test_extra_turn():
    # Player 0, pit 2 has 4 stones: sows into pits 3,4,5,store → lands in store
    b = board_from([0, 0, 4, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0])
    result = apply_move(b, 2)
    assert result.pits[6] == 1  # store got a stone
    assert result.to_move == 0  # same player gets another turn


def test_no_sow_into_opponent_store():
    # Player 0, pit 5 has 7 stones: sows into store(6), p1 pits 7-12, skips p1 store(13)
    # Last stone lands in p1 pit5 (global 12) — not an own pit, so no capture.
    b = board_from([0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, 0, 0])
    result = apply_move(b, 5)
    assert result.pits[6] == 1   # own store gets 1
    assert result.pits[13] == 0  # opp store skipped, stays 0
    assert result.pits[12] == 1  # last stone lands in p1 pit5


def test_capture():
    # Player 0 moves pit 0 (1 stone), lands in own empty pit 1 (index 1).
    # Opposite of p0 pit 1 (global 1) is p1 pit 4 (global 11). That has stones.
    b = board_from([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0])
    result = apply_move(b, 0)
    # Last stone lands in pit 1 (was empty), opposite (global 11) had 3 stones
    assert result.pits[1] == 0
    assert result.pits[11] == 0
    assert result.pits[6] == 4  # 1 (landed) + 3 (captured)


def test_no_capture_if_opposite_empty():
    # Player 0 moves pit 0 (1 stone), lands in own empty pit 1. Opposite (global 11) is empty.
    b = board_from([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    result = apply_move(b, 0)
    # Lands in pit 1, opposite is empty — no capture
    assert result.pits[1] == 1
    assert result.pits[6] == 0


def test_is_terminal_p0_empty():
    b = board_from([0, 0, 0, 0, 0, 0, 10, 4, 4, 4, 4, 4, 4, 0])
    assert is_terminal(b)


def test_is_terminal_p1_empty():
    b = board_from([4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0, 0, 10])
    assert is_terminal(b)


def test_not_terminal():
    assert not is_terminal(Board.initial())


def test_finalize():
    b = board_from([2, 3, 0, 0, 0, 0, 5, 0, 0, 1, 0, 0, 0, 7])
    f = finalize(b)
    assert f.pits[6] == 10  # 5 + 2 + 3
    assert f.pits[13] == 8  # 7 + 1
    assert all(f.pits[i] == 0 for i in range(6))
    assert all(f.pits[i] == 0 for i in range(7, 13))


def test_winner():
    b = board_from([0, 0, 0, 0, 0, 0, 25, 0, 0, 0, 0, 0, 0, 23])
    assert winner(b) == 0


def test_winner_p1():
    b = board_from([0, 0, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 28])
    assert winner(b) == 1


def test_draw():
    b = board_from([0, 0, 0, 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 24])
    assert winner(b) is None
