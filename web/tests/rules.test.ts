import { describe, it, expect } from "vitest";
import { initialBoard } from "../src/board.ts";
import { legalMoves, applyMove, isTerminal, finalize, winner } from "../src/rules.ts";
import type { Board } from "../src/board.ts";

function boardFrom(pits: number[], toMove: number = 0): Board {
  const n = (pits.length - 2) / 2;
  return { pits, toMove, n };
}

describe("legalMoves", () => {
  it("all moves available at start", () => {
    expect(legalMoves(initialBoard())).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("only pit 2 has stones", () => {
    const b = boardFrom([0, 0, 4, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0]);
    expect(legalMoves(b)).toEqual([2]);
  });
  it("player 1 sparse pits", () => {
    const b = boardFrom([4, 4, 4, 4, 4, 4, 0, 4, 0, 4, 0, 4, 0, 0], 1);
    expect(legalMoves(b)).toEqual([0, 2, 4]);
  });
});

describe("applyMove", () => {
  it("basic sowing from pit 0", () => {
    const result = applyMove(initialBoard(), 0);
    expect(result.pits[0]).toBe(0);
    expect(result.pits[1]).toBe(5);
    expect(result.pits[2]).toBe(5);
    expect(result.pits[3]).toBe(5);
    expect(result.pits[4]).toBe(5);
    expect(result.pits[5]).toBe(4);
    expect(result.pits[6]).toBe(0);
    expect(result.toMove).toBe(1);
  });
  it("extra turn when landing in own store", () => {
    const b = boardFrom([0, 0, 4, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0]);
    const result = applyMove(b, 2);
    expect(result.pits[6]).toBe(1);
    expect(result.toMove).toBe(0);
  });
  it("does not sow into opponent store", () => {
    const b = boardFrom([0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, 0, 0]);
    const result = applyMove(b, 5);
    expect(result.pits[6]).toBe(1);
    expect(result.pits[13]).toBe(0);
    expect(result.pits[12]).toBe(1);
  });
  it("capture: lands in empty own pit, opposite non-empty", () => {
    const b = boardFrom([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0]);
    const result = applyMove(b, 0);
    expect(result.pits[1]).toBe(0);
    expect(result.pits[11]).toBe(0);
    expect(result.pits[6]).toBe(4);
  });
  it("no capture when opposite is empty", () => {
    const b = boardFrom([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const result = applyMove(b, 0);
    expect(result.pits[1]).toBe(1);
    expect(result.pits[6]).toBe(0);
  });
});

describe("terminal / finalize / winner", () => {
  it("terminal when p0 side empty", () => {
    expect(isTerminal(boardFrom([0, 0, 0, 0, 0, 0, 10, 4, 4, 4, 4, 4, 4, 0]))).toBe(true);
  });
  it("terminal when p1 side empty", () => {
    expect(isTerminal(boardFrom([4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0, 0, 10]))).toBe(true);
  });
  it("not terminal at start", () => {
    expect(isTerminal(initialBoard())).toBe(false);
  });
  it("finalize sweeps remaining stones", () => {
    const f = finalize(boardFrom([2, 3, 0, 0, 0, 0, 5, 0, 0, 1, 0, 0, 0, 7]));
    expect(f.pits[6]).toBe(10);
    expect(f.pits[13]).toBe(8);
    expect(f.pits.slice(0, 6).every(v => v === 0)).toBe(true);
    expect(f.pits.slice(7, 13).every(v => v === 0)).toBe(true);
  });
  it("winner p0", () => {
    expect(winner(boardFrom([0, 0, 0, 0, 0, 0, 25, 0, 0, 0, 0, 0, 0, 23]))).toBe(0);
  });
  it("winner p1", () => {
    expect(winner(boardFrom([0, 0, 0, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 28]))).toBe(1);
  });
  it("draw", () => {
    expect(winner(boardFrom([0, 0, 0, 0, 0, 0, 24, 0, 0, 0, 0, 0, 0, 24]))).toBe(null);
  });
});
