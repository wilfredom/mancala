export interface Board {
  readonly pits: readonly number[];
  readonly toMove: number;
  readonly n: number;
}

export function initialBoard(n: number = 6, stones: number = 4): Board {
  const pits = [...Array(n).fill(stones), 0, ...Array(n).fill(stones), 0];
  return { pits, toMove: 0, n };
}

export function pitIndex(board: Board, player: number, localIdx: number): number {
  return player === 0 ? localIdx : board.n + 1 + localIdx;
}

export function storeIdx(board: Board, player: number): number {
  return player === 0 ? board.n : 2 * board.n + 1;
}

export function store(board: Board, player: number): number {
  return board.pits[storeIdx(board, player)];
}

export function sidePits(board: Board, player: number): readonly number[] {
  const start = player === 0 ? 0 : board.n + 1;
  return board.pits.slice(start, start + board.n);
}
