from dataclasses import dataclass


@dataclass(frozen=True)
class Board:
    pits: tuple[int, ...]
    to_move: int
    n: int  # pits per side

    @classmethod
    def initial(cls, n: int = 6, stones: int = 4) -> "Board":
        # layout: [p0_pit0..p0_pitn-1, p0_store, p1_pit0..p1_pitn-1, p1_store]
        pits = tuple([stones] * n + [0] + [stones] * n + [0])
        return cls(pits=pits, to_move=0, n=n)

    def store(self, player: int) -> int:
        return self.pits[self._store_idx(player)]

    def _store_idx(self, player: int) -> int:
        return self.n if player == 0 else 2 * self.n + 1

    def side_pits(self, player: int) -> tuple[int, ...]:
        start = 0 if player == 0 else self.n + 1
        return self.pits[start : start + self.n]

    def pit_index(self, player: int, local_idx: int) -> int:
        """Convert local pit index (0..n-1) to global pits index."""
        return local_idx if player == 0 else self.n + 1 + local_idx
