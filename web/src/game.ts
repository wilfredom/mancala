import type { Board } from "./board.ts";
import { initialBoard } from "./board.ts";
import { legalMoves, moveResult, isTerminal, finalize, winner } from "./rules.ts";
import type { MoveResult } from "./rules.ts";
import type { Agent } from "./ai/minimax.ts";
import { createMinimaxAgent } from "./ai/minimax.ts";

export type GameMode = "human-vs-ai" | "ai-vs-ai" | "pvp";

export interface GameConfig {
  mode: GameMode;
  n: number;
  stones: number;
  depth: number;
  depth2: number;
  aiFirst: boolean;
}

export interface LogEntry {
  moveNum: number;
  player: number;
  chosenLocal: number;
  landedInStore: boolean;
  captured: number;
  board: Board; // board state after the move
}

export interface GameState {
  board: Board;
  lastMeta: MoveResult | null;
  busy: boolean;
  over: boolean;
  winner: number | null;
  log: LogEntry[];
}

export type OnUpdate = (state: GameState) => void;
export type AiAnimator = (preBoard: Board, localIdx: number) => Promise<void>;

export class Game {
  private state: GameState;
  private agents: [Agent | null, Agent | null];
  private config: GameConfig;
  private onUpdate: OnUpdate;
  private aiAnimator: AiAnimator | null;

  constructor(config: GameConfig, onUpdate: OnUpdate, aiAnimator: AiAnimator | null = null) {
    this.config = config;
    this.onUpdate = onUpdate;
    this.aiAnimator = aiAnimator;
    this.agents = this.buildAgents(config);
    this.state = {
      board: initialBoard(config.n, config.stones),
      lastMeta: null,
      busy: false,
      over: false,
      winner: null,
      log: [],
    };
  }

  private buildAgents(config: GameConfig): [Agent | null, Agent | null] {
    if (config.mode === "pvp") return [null, null];
    if (config.mode === "ai-vs-ai") {
      return [createMinimaxAgent(config.depth, 0), createMinimaxAgent(config.depth2, 1)];
    }
    // human-vs-ai
    if (config.aiFirst) {
      return [createMinimaxAgent(config.depth, 0), null];
    }
    return [null, createMinimaxAgent(config.depth, 1)];
  }

  getState(): GameState {
    return { ...this.state };
  }

  humanPlayer(): number | null {
    if (this.config.mode === "pvp") return this.state.board.toMove;
    if (this.config.mode === "ai-vs-ai") return null;
    return this.config.aiFirst ? 1 : 0;
  }

  async humanMove(localIdx: number): Promise<void> {
    if (this.state.busy || this.state.over) return;
    const board = this.state.board;
    if (!legalMoves(board).includes(localIdx)) return;
    const agent = this.agents[board.toMove];
    if (agent !== null) return; // not human's turn
    await this.applyMove(localIdx);
    await this.runAiIfNeeded();
  }

  async startAiLoop(): Promise<void> {
    await this.runAiIfNeeded();
  }

  private async runAiIfNeeded(): Promise<void> {
    const instant = this.config.mode === "ai-vs-ai";
    while (!this.state.over) {
      const agent = this.agents[this.state.board.toMove];
      if (!agent) break; // human's turn
      if (!instant) {
        this.state.busy = true;
        this.onUpdate(this.getState());
        await delay(0); // let UI paint the thinking indicator
      }
      const preBoard = this.state.board;
      const move = agent.chooseMove(preBoard);
      this.state.busy = false;
      if (!instant && this.aiAnimator) await this.aiAnimator(preBoard, move);
      await this.applyMove(move, instant);
    }
  }

  private async applyMove(localIdx: number, instant = false): Promise<void> {
    const meta = moveResult(this.state.board, localIdx);
    this.state.log.push({
      moveNum: this.state.log.length + 1,
      player: meta.player,
      chosenLocal: meta.chosenLocal,
      landedInStore: meta.landedInStore,
      captured: meta.captured,
      board: meta.board,
    });
    this.state.lastMeta = meta;
    this.state.board = meta.board;
    this.state.busy = false;
    if (!instant) {
      this.onUpdate(this.getState());
      await delay(50);
    }

    if (isTerminal(meta.board)) {
      const final = finalize(meta.board);
      this.state.over = true;
      this.state.winner = winner(final);
      this.onUpdate(this.getState());
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function defaultConfig(): GameConfig {
  return { mode: "human-vs-ai", n: 6, stones: 4, depth: 6, depth2: 6, aiFirst: false };
}
