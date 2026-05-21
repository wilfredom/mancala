import type { Board } from "../board.ts";
import { legalMoves, applyMove, isTerminal } from "../rules.ts";
import { evaluate, INF } from "./heuristic.ts";

export interface Agent {
  chooseMove(board: Board): number;
}

function search(board: Board, depth: number, alpha: number, beta: number, player: number): number {
  if (depth === 0 || isTerminal(board)) return evaluate(board, player);
  const moves = legalMoves(board);
  if (moves.length === 0) return evaluate(board, player);

  const maximising = board.toMove === player;
  if (maximising) {
    let value = -INF;
    for (const m of moves) {
      value = Math.max(value, search(applyMove(board, m), depth - 1, alpha, beta, player));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = INF;
    for (const m of moves) {
      value = Math.min(value, search(applyMove(board, m), depth - 1, alpha, beta, player));
      beta = Math.min(beta, value);
      if (beta <= alpha) break;
    }
    return value;
  }
}

export function createMinimaxAgent(depth: number, player: number): Agent {
  return {
    chooseMove(board: Board): number {
      const moves = legalMoves(board);
      let bestScore = -INF;
      const bestMoves: number[] = [];
      for (const m of moves) {
        const score = search(applyMove(board, m), depth - 1, -INF, INF, player);
        if (score > bestScore) { bestScore = score; bestMoves.length = 0; bestMoves.push(m); }
        else if (score === bestScore) bestMoves.push(m);
      }
      return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }
  };
}

export function createRandomAgent(): Agent {
  return {
    chooseMove(board: Board): number {
      const moves = legalMoves(board);
      return moves[Math.floor(Math.random() * moves.length)];
    }
  };
}
