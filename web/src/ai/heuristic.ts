import type { Board } from "../board.ts";
import { store, sidePits } from "../board.ts";
import { isTerminal, finalize, winner } from "../rules.ts";

export const INF = Infinity;

export function evaluate(board: Board, player: number): number {
  if (isTerminal(board)) {
    const f = finalize(board);
    const w = winner(f);
    const margin = Math.abs(store(f, 0) - store(f, 1));
    if (w === player) return INF + margin;
    if (w === null) return 0;
    return -(INF + margin);
  }
  const myStore = store(board, player);
  const oppStore = store(board, 1 - player);
  const mySide = sidePits(board, player).reduce((a, b) => a + b, 0);
  const oppSide = sidePits(board, 1 - player).reduce((a, b) => a + b, 0);
  return (myStore - oppStore) + 0.5 * (mySide - oppSide);
}
