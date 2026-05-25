import type { Board } from "./board.ts";
import { sidePits, store } from "./board.ts";
import { legalMoves, moveResult, applyMove, sow } from "./rules.ts";
import { evaluate, INF } from "./ai/heuristic.ts";
import { isTerminal } from "./rules.ts";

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

function bestMove(board: Board, player: number, depth: number): { local: number; score: number } {
  const moves = legalMoves(board);
  let best = { local: moves[0], score: -INF };
  for (const m of moves) {
    const score = search(applyMove(board, m), depth - 1, -INF, INF, player);
    if (score > best.score) best = { local: m, score };
  }
  return best;
}

// Moves that land the last stone in the player's store.
function extraTurnMoves(board: Board): number[] {
  const n = board.n;
  const player = board.toMove;
  const ownStore = player === 0 ? n : 2 * n + 1;
  return legalMoves(board).filter(m => {
    const [, pos] = sow(board, m);
    return pos === ownStore;
  });
}

// Moves that trigger a capture.
function captureMoves(board: Board): number[] {
  return legalMoves(board).filter(m => moveResult(board, m).captured > 0);
}

// Moves that would give the opponent an extra turn on the very next move.
function dangerousMoves(board: Board): number[] {
  const player = board.toMove;
  const n = board.n;
  const oppStore = player === 0 ? 2 * n + 1 : n;
  return legalMoves(board).filter(m => {
    const after = moveResult(board, m).board;
    // check if any opponent move lands in their store
    const oppExtraTurns = legalMoves(after).filter(om => {
      const [, pos] = sow(after, om);
      return pos === oppStore;
    });
    return oppExtraTurns.length > 0;
  });
}

export interface CoachTip {
  prospective: string;   // shown before human moves
  retrospective: string | null; // shown after human moves (null if they played well)
}

export interface ProspectiveFacts {
  humanPlayer: number;
  bestMoveLocal: number;
  bestMoveDisplay: number;
  extraTurnMoves: number[];                          // 1-indexed pits
  captureMoves: { pit: number; captures: number }[]; // pit is 1-indexed
  dangerousMoves: number[];                          // 1-indexed pits
  allMovesAreDangerous: boolean;
  myStore: number;
  oppStore: number;
  scoreDiff: number; // myStore - oppStore
  stonesOnMySide: number;
  n: number;
  legalMoves: number[];  // 1-indexed
  myPits: number[];      // stone counts, index 0 = pit 1
  bestMoveReason: string;
}

export interface RetrospectiveFacts {
  humanPlayer: number;
  playedDisplay: number; // 1-indexed
  bestDisplay: number;   // 1-indexed
  scoreDiff: number;     // best.score - humanScore
  missedExtraTurn: boolean;
  missedCapture: boolean;
  playedWasOptimal: boolean;
}

function bestMoveReason(local: number, extras: number[], captures: Array<{ pit: number; captures: number }>): string {
  const display = local + 1;
  const captureMatch = captures.find(c => c.pit === display);
  if (captureMatch) return `captures ${captureMatch.captures} stone${captureMatch.captures !== 1 ? "s" : ""} from opponent`;
  if (extras.includes(local)) return "earns an extra turn";
  return "scores best by minimax evaluation";
}

export function computeProspectiveFacts(board: Board, humanPlayer: number, depth: number): ProspectiveFacts | null {
  if (board.toMove !== humanPlayer) return null;
  const n = board.n;
  const opp = 1 - humanPlayer;
  const extras = extraTurnMoves(board);
  const captures = captureMoves(board);
  const dangerous = dangerousMoves(board);
  const legal = legalMoves(board);
  const best = bestMove(board, humanPlayer, depth);
  const myStore = store(board, humanPlayer);
  const oppStore = store(board, opp);
  const stonesOnMySide = sidePits(board, humanPlayer).reduce((a, b) => a + b, 0);
  return {
    humanPlayer,
    bestMoveLocal: best.local,
    bestMoveDisplay: best.local + 1,
    extraTurnMoves: extras.map(i => i + 1),
    captureMoves: captures.map(m => ({ pit: m + 1, captures: moveResult(board, m).captured })),
    dangerousMoves: dangerous.map(i => i + 1),
    allMovesAreDangerous: dangerous.length === legal.length,
    myStore,
    oppStore,
    scoreDiff: myStore - oppStore,
    stonesOnMySide,
    n,
    legalMoves: legal.map(i => i + 1),
    myPits: [...sidePits(board, humanPlayer)],
    bestMoveReason: bestMoveReason(best.local, extras, captures.map(m => ({ pit: m + 1, captures: moveResult(board, m).captured }))),
  };
}

export function computeRetrospectiveFacts(
  boardBefore: Board,
  humanLocal: number,
  humanPlayer: number,
  depth: number,
): RetrospectiveFacts {
  const best = bestMove(boardBefore, humanPlayer, depth);
  const playedWasOptimal = humanLocal === best.local;
  const humanScore = search(applyMove(boardBefore, humanLocal), depth - 1, -INF, INF, humanPlayer);
  const diff = best.score - humanScore;
  const extras = extraTurnMoves(boardBefore);
  const captures = captureMoves(boardBefore);
  return {
    humanPlayer,
    playedDisplay: humanLocal + 1,
    bestDisplay: best.local + 1,
    scoreDiff: diff,
    missedExtraTurn: extras.includes(best.local) && !extras.includes(humanLocal),
    missedCapture: captures.includes(best.local) && !captures.includes(humanLocal),
    playedWasOptimal,
  };
}

// Opponent extra-turn moves after a given move is played.
function oppExtraTurnMovesAfter(board: Board, m: number): number[] {
  const after = moveResult(board, m).board;
  const opp = 1 - board.toMove;
  const n = board.n;
  const oppStoreIdx = opp === 0 ? n : 2 * n + 1;
  return legalMoves(after).filter(om => {
    const [, pos] = sow(after, om);
    return pos === oppStoreIdx;
  });
}

// Prospective tip: what to consider on the upcoming turn.
export function prospectiveTip(board: Board, humanPlayer: number, depth: number): string {
  if (board.toMove !== humanPlayer) return "";

  const n = board.n;
  const opp = 1 - humanPlayer;
  const extras = extraTurnMoves(board);
  const captures = captureMoves(board);
  const dangerous = dangerousMoves(board);
  const legal = legalMoves(board);
  const best = bestMove(board, humanPlayer, depth);
  const myStore = store(board, humanPlayer);
  const oppStoreCount = store(board, opp);
  const mySide = sidePits(board, humanPlayer).reduce((a, b) => a + b, 0);

  const tips: string[] = [];

  if (extras.length > 0) {
    if (extras.length === 1) {
      const stones = board.pits[humanPlayer === 0 ? extras[0] : n + 1 + extras[0]];
      tips.push(`Pit ${extras[0] + 1} has ${stones} stone${stones !== 1 ? "s" : ""} and lands exactly in your store — play it and you get another turn immediately.`);
    } else {
      const pits = extras.map(i => i + 1).join(", ");
      tips.push(`Pits ${pits} all reach your store — any of them earns you an extra turn.`);
    }
  }

  if (captures.length > 0) {
    const details = captures.map(m => {
      const res = moveResult(board, m);
      return `pit ${m + 1} (captures ${res.captured})`;
    }).join(", ");
    tips.push(`Capture available: ${details}.`);
  }

  if (myStore > oppStoreCount + 4) {
    const lead = myStore - oppStoreCount;
    tips.push(`You lead ${myStore}–${oppStoreCount} (${lead} ahead). Avoid risky captures that could backfire — your priority is not losing stones.`);
  } else if (oppStoreCount > myStore + 4) {
    const deficit = oppStoreCount - myStore;
    tips.push(`You trail ${myStore}–${oppStoreCount} (${deficit} behind). You need captures or extra turns to get back in it — don't play passively.`);
  }

  if (mySide < n * 2 && myStore < oppStoreCount) {
    const remaining = mySide;
    tips.push(`Only ${remaining} stones left on your side and you're behind on stores — the game may end soon with you losing more. Consider forcing an end if the final sweep helps you.`);
  }

  if (dangerous.length === legal.length) {
    // best.local is already the minimax-optimal choice; explain why it's least bad.
    const afterBest = moveResult(board, best.local).board;
    const oppExtras = oppExtraTurnMovesAfter(board, best.local);
    const oppExtraDetails = oppExtras.map(om => {
      const res = moveResult(afterBest, om);
      const parts: string[] = [];
      if (res.landedInStore) parts.push("another extra turn");
      if (res.captured > 0) parts.push(`captures ${res.captured}`);
      return parts.length ? `pit ${om + 1} (${parts.join(", ")})` : `pit ${om + 1}`;
    });
    const oppStr = oppExtraDetails.length > 0
      ? `Their best extra-turn options will be: ${oppExtraDetails.join("; ")}.`
      : "It limits what they can do with their extra turn.";
    tips.push(`Every move hands the opponent an extra turn — you can't avoid it. Pit ${best.local + 1} is the least costly: it leaves your stones in the strongest position after they move. ${oppStr}`);
  } else if (dangerous.length > 0) {
    const safe = legal.filter(m => !dangerous.includes(m));
    const risky = dangerous;
    const safeStr = safe.map(i => i + 1).join(", ");
    const riskyStr = risky.map(i => i + 1).join(", ");
    tips.push(`Pit${risky.length > 1 ? "s" : ""} ${riskyStr} would give your opponent a free extra turn. Stick to pit${safe.length > 1 ? "s" : ""} ${safeStr} to keep control of the tempo.`);
  }

  // Warn if the suggested move lands on our side and the opponent can capture it next turn.
  const bestRes = moveResult(board, best.local);
  if (!bestRes.landedInStore && bestRes.landingPlayer === humanPlayer && bestRes.landingLocal !== null) {
    const landGlobal = humanPlayer === 0 ? bestRes.landingLocal : n + 1 + bestRes.landingLocal;
    const oppIdx = humanPlayer === 0 ? 2 * n - landGlobal : n - 1 - bestRes.landingLocal;
    const oppVal = bestRes.board.pits[oppIdx];
    if (oppVal > 0) {
      tips.push(`Note: pit ${best.local + 1} lands on your side next to ${oppVal} opponent stone${oppVal !== 1 ? "s" : ""} — if the opponent can reach that spot, they could capture it back.`);
    }
  }

  tips.push(`Suggested move: pit ${best.local + 1}.`);

  return tips.join(" ");
}

// Retrospective tip: evaluate the move the human just made vs the best available.
export function retrospectiveTip(
  boardBefore: Board,
  humanLocal: number,
  humanPlayer: number,
  depth: number,
): string | null {
  const best = bestMove(boardBefore, humanPlayer, depth);
  if (humanLocal === best.local) return null; // they played optimally, no comment

  const humanScore = search(applyMove(boardBefore, humanLocal), depth - 1, -INF, INF, humanPlayer);
  const diff = best.score - humanScore;

  if (diff < 0.5) return null; // margin too small to comment on

  const extras = extraTurnMoves(boardBefore);
  const captures = captureMoves(boardBefore);

  if (extras.includes(best.local) && !extras.includes(humanLocal)) {
    return `Pit ${humanLocal + 1} missed an extra turn — pit ${best.local + 1} lands in your store and lets you move again.`;
  }
  if (captures.includes(best.local) && !captures.includes(humanLocal)) {
    return `Pit ${humanLocal + 1} missed a capture — pit ${best.local + 1} would have swept the opponent's stones into your store.`;
  }
  return `Pit ${humanLocal + 1} played. Pit ${best.local + 1} was stronger positionally (advantage: ${diff.toFixed(1)} stones).`;
}
