from mancala.board import Board


def test_initial_layout_default():
    b = Board.initial()
    assert b.n == 6
    assert b.to_move == 0
    # 6 pits × 4 stones per side, 2 stores = 0
    assert list(b.pits) == [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]


def test_initial_layout_custom():
    b = Board.initial(n=4, stones=3)
    assert b.pits == (3, 3, 3, 3, 0, 3, 3, 3, 3, 0)


def test_store_index():
    b = Board.initial()
    assert b.store(0) == 0
    assert b.store(1) == 0


def test_pit_index():
    b = Board.initial()
    assert b.pit_index(0, 0) == 0
    assert b.pit_index(0, 5) == 5
    assert b.pit_index(1, 0) == 7
    assert b.pit_index(1, 5) == 12


def test_side_pits():
    b = Board.initial()
    assert b.side_pits(0) == (4, 4, 4, 4, 4, 4)
    assert b.side_pits(1) == (4, 4, 4, 4, 4, 4)


def test_immutability():
    b = Board.initial()
    try:
        b.to_move = 1  # type: ignore
        assert False, "Should have raised"
    except Exception:
        pass
