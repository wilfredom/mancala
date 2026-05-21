import type { Board } from "./board.ts";
import { pitIndex, storeIdx } from "./board.ts";

export interface MoveResult {
  board: Board;
  player: number;
  chosenLocal: number;
  landingPlayer: number | null;
  landingLocal: number | null;
  landedInStore: boolean;
  captured: number;
}

export function legalMoves(board: Board): number[] {
  return Array.from({ length: board.n }, (_, i) => i).filter(
    i => board.pits[pitIndex(board, board.toMove, i)] > 0
  );
}

export function sow(board: Board, localIdx: number): [number[], number, number, number] {
  const n = board.n;
  const player = board.toMove;
  const p0Store = n;
  const p1Store = 2 * n + 1;
  const oppStore = player === 0 ? p1Store : p0Store;
  const ownStore = player === 0 ? p0Store : p1Store;

  const pits = [...board.pits];
  const globalStart = pitIndex(board, player, localIdx);
  let stones = pits[globalStart];
  pits[globalStart] = 0;

  let pos = globalStart;
  while (stones > 0) {
    pos = (pos + 1) % (2 * n + 2);
    if (pos === oppStore) continue;
    pits[pos]++;
    stones--;
  }

  return [pits, pos, ownStore, oppStore];
}

export function opposite(globalIdx: number, n: number): number {
  if (globalIdx < n) return 2 * n - globalIdx;
  const local = globalIdx - (n + 1);
  return n - 1 - local;
}

export function applyCaptureAndFinish(
  board: Board, pits: number[], pos: number, ownStore: number
): [Board, number] {
  const n = board.n;
  const player = board.toMove;
  const extraTurn = pos === ownStore;
  let captured = 0;

  if (!extraTurn && pits[pos] === 1) {
    const ownStart = player === 0 ? 0 : n + 1;
    const ownEnd = ownStart + n;
    if (pos >= ownStart && pos < ownEnd) {
      const opp = opposite(pos, n);
      if (pits[opp] > 0) {
        captured = pits[pos] + pits[opp];
        pits[ownStore] += captured;
        pits[pos] = 0;
        pits[opp] = 0;
      }
    }
  }

  const nextPlayer = extraTurn ? player : 1 - player;
  const newBoard: Board = { pits, toMove: nextPlayer, n };
  return [newBoard, captured];
}

export function applyMove(board: Board, localIdx: number): Board {
  const [pits, pos, ownStore] = sow(board, localIdx);
  const [newBoard] = applyCaptureAndFinish(board, pits, pos, ownStore);
  return newBoard;
}

export function moveResult(board: Board, localIdx: number): MoveResult {
  const n = board.n;
  const player = board.toMove;
  const [pits, pos, ownStore] = sow(board, localIdx);
  const [newBoard, captured] = applyCaptureAndFinish(board, pits, pos, ownStore);

  const landedInStore = pos === ownStore;
  let landingPlayer: number | null = null;
  let landingLocal: number | null = null;
  if (!landedInStore) {
    if (pos < n) {
      landingPlayer = 0;
      landingLocal = pos;
    } else {
      landingPlayer = 1;
      landingLocal = pos - (n + 1);
    }
  }

  return { board: newBoard, player, chosenLocal: localIdx, landingPlayer, landingLocal, landedInStore, captured };
}

export function isTerminal(board: Board): boolean {
  const n = board.n;
  return (
    Array.from({ length: n }, (_, i) => i).every(i => board.pits[i] === 0) ||
    Array.from({ length: n }, (_, i) => n + 1 + i).every(i => board.pits[i] === 0)
  );
}

export function finalize(board: Board): Board {
  const n = board.n;
  const pits = [...board.pits];
  for (let i = 0; i < n; i++) { pits[n] += pits[i]; pits[i] = 0; }
  for (let i = n + 1; i < 2 * n + 1; i++) { pits[2 * n + 1] += pits[i]; pits[i] = 0; }
  return { pits, toMove: board.toMove, n };
}

export function winner(board: Board): number | null {
  const s0 = board.pits[storeIdx(board, 0)];
  const s1 = board.pits[storeIdx(board, 1)];
  if (s0 > s1) return 0;
  if (s1 > s0) return 1;
  return null;
}

export function sowPath(board: Board, localIdx: number): number[] {
  const n = board.n;
  const player = board.toMove;
  const p0Store = n;
  const p1Store = 2 * n + 1;
  const oppStore = player === 0 ? p1Store : p0Store;
  const globalStart = pitIndex(board, player, localIdx);
  let stones = board.pits[globalStart];
  const path: number[] = [];
  let pos = globalStart;
  while (stones > 0) {
    pos = (pos + 1) % (2 * n + 2);
    if (pos === oppStore) continue;
    path.push(pos);
    stones--;
  }
  return path;
}
