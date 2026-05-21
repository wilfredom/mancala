from dataclasses import dataclass
from mancala.board import Board


@dataclass
class MoveResult:
    board: Board
    player: int                # who made the move (0 or 1)
    chosen_local: int          # local pit index chosen
    landing_player: int | None # whose side the last stone landed on; None if landed in store
    landing_local: int | None  # local pit index of last stone; None if landed in store
    landed_in_store: bool
    captured: int              # stones captured (0 if none)


def legal_moves(board: Board) -> list[int]:
    """Return local pit indices (0..n-1) for the current player that are non-empty."""
    return [i for i in range(board.n) if board.pits[board.pit_index(board.to_move, i)] > 0]


def _sow(board: Board, local_idx: int) -> tuple[list[int], int, int, int]:
    """Sow stones and return (pits, final_pos, own_store, opp_store)."""
    n = board.n
    player = board.to_move
    p0_store = n
    p1_store = 2 * n + 1
    opp_store = p1_store if player == 0 else p0_store
    own_store = p0_store if player == 0 else p1_store

    pits = list(board.pits)
    global_start = board.pit_index(player, local_idx)
    stones = pits[global_start]
    pits[global_start] = 0

    pos = global_start
    while stones > 0:
        pos = (pos + 1) % (2 * n + 2)
        if pos == opp_store:
            continue
        pits[pos] += 1
        stones -= 1

    return pits, pos, own_store, opp_store


def _apply_capture_and_finish(board: Board, pits: list[int], pos: int, own_store: int) -> tuple[Board, int]:
    """Apply capture if applicable, return (new_board, captured_count)."""
    n = board.n
    player = board.to_move
    extra_turn = pos == own_store
    captured = 0

    if not extra_turn and pits[pos] == 1:
        own_start = 0 if player == 0 else n + 1
        own_end = own_start + n
        if own_start <= pos < own_end:
            opposite = _opposite(pos, n)
            if pits[opposite] > 0:
                captured = pits[pos] + pits[opposite]
                pits[own_store] += captured
                pits[pos] = 0
                pits[opposite] = 0

    next_player = player if extra_turn else 1 - player
    return Board(pits=tuple(pits), to_move=next_player, n=n), captured


def apply_move(board: Board, local_idx: int) -> Board:
    """Apply a move and return the resulting board."""
    pits, pos, own_store, _ = _sow(board, local_idx)
    new_board, _ = _apply_capture_and_finish(board, pits, pos, own_store)
    return new_board


def move_result(board: Board, local_idx: int) -> MoveResult:
    """Apply a move and return the board plus move metadata for display."""
    n = board.n
    player = board.to_move
    pits, pos, own_store, _ = _sow(board, local_idx)
    new_board, captured = _apply_capture_and_finish(board, pits, pos, own_store)

    landed_in_store = pos == own_store
    if landed_in_store:
        landing_player = None
        landing_local = None
    elif pos < n:
        landing_player = 0
        landing_local = pos
    else:
        landing_player = 1
        landing_local = pos - (n + 1)

    return MoveResult(
        board=new_board,
        player=player,
        chosen_local=local_idx,
        landing_player=landing_player,
        landing_local=landing_local,
        landed_in_store=landed_in_store,
        captured=captured,
    )


def _opposite(global_idx: int, n: int) -> int:
    """Return global index of the pit directly opposite on the other side."""
    # P0 pits: 0..n-1, P1 pits: n+1..2n
    if global_idx < n:
        return 2 * n - global_idx  # p1 pit at position (n-1 - global_idx) → global n+1+(n-1-global_idx)
    else:
        local = global_idx - (n + 1)
        return n - 1 - local


def is_terminal(board: Board) -> bool:
    return all(board.pits[i] == 0 for i in range(board.n)) or all(
        board.pits[i] == 0 for i in range(board.n + 1, 2 * board.n + 1)
    )


def finalize(board: Board) -> Board:
    """Sweep remaining stones to their owner's store."""
    n = board.n
    pits = list(board.pits)
    for i in range(n):
        pits[n] += pits[i]
        pits[i] = 0
    for i in range(n + 1, 2 * n + 1):
        pits[2 * n + 1] += pits[i]
        pits[i] = 0
    return Board(pits=tuple(pits), to_move=board.to_move, n=n)


def winner(board: Board) -> int | None:
    """Return 0 or 1 for the winner, or None for a draw. Call after finalize."""
    s0, s1 = board.pits[board.n], board.pits[2 * board.n + 1]
    if s0 > s1:
        return 0
    if s1 > s0:
        return 1
    return None
