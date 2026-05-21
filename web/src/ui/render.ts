import type { Board } from "../board.ts";
import { sidePits, store, storeIdx } from "../board.ts";
import type { MoveResult } from "../rules.ts";

const SVG_NS = "http://www.w3.org/2000/svg";
const PIT_R = 44;
const STORE_RX = 36;
const STORE_RY = 80;
const COL_W = 110;
const ROW_H = 130;
const STORE_X_PAD = 80;
const BOARD_W = 2 * STORE_X_PAD + 6 * COL_W + COL_W; // 7 cols + stores
const BOARD_H = 3 * ROW_H;

// Colors
const P_COLORS = ["#4fc3f7", "#f48fb1"];
const PIT_BG = "#2a1a0e";
const PIT_STROKE = "#6d4c2a";
const STORE_BG = "#1a1008";
const STORE_STROKE = "#8d6840";

function cx(col: number): number {
  return STORE_X_PAD + col * COL_W + COL_W / 2;
}

// P1 (bottom) row y-center, P2 (top) row y-center
const P0_Y = BOARD_H * 0.7;
const P1_Y = BOARD_H * 0.3;
const STORE_Y = BOARD_H / 2;

export function createSvgBoard(n: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
  svg.setAttribute("viewBox", `0 0 ${BOARD_W} ${BOARD_H}`);
  svg.setAttribute("id", "board-svg");

  // Background
  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", String(BOARD_W));
  bg.setAttribute("height", String(BOARD_H));
  bg.setAttribute("rx", "20");
  bg.setAttribute("fill", "#110b05");
  svg.appendChild(bg);

  // P1 store (left)
  svg.appendChild(createStore("store-p1", STORE_X_PAD / 2, STORE_Y, STORE_RX, STORE_RY, P_COLORS[1]));

  // P0 store (right)
  svg.appendChild(createStore("store-p0", BOARD_W - STORE_X_PAD / 2, STORE_Y, STORE_RX, STORE_RY, P_COLORS[0]));

  // Pits: P1 top row (reversed: pit n-1 on left, pit 0 on right)
  for (let i = 0; i < n; i++) {
    const local = n - 1 - i;
    svg.appendChild(createPit(`pit-p1-${local}`, cx(i), P1_Y, PIT_R, P_COLORS[1]));
  }

  // Pits: P0 bottom row (pit 0 on left)
  for (let i = 0; i < n; i++) {
    svg.appendChild(createPit(`pit-p0-${i}`, cx(i), P0_Y, PIT_R, P_COLORS[0]));
  }

  return svg;
}

function createPit(id: string, x: number, y: number, r: number, color: string): SVGGElement {
  const g = document.createElementNS(SVG_NS, "g") as SVGGElement;
  g.setAttribute("id", id);
  g.setAttribute("class", "pit");
  g.dataset["x"] = String(x);
  g.dataset["y"] = String(y);

  const circle = document.createElementNS(SVG_NS, "circle");
  circle.setAttribute("cx", String(x));
  circle.setAttribute("cy", String(y));
  circle.setAttribute("r", String(r));
  circle.setAttribute("fill", PIT_BG);
  circle.setAttribute("stroke", PIT_STROKE);
  circle.setAttribute("stroke-width", "2");
  circle.setAttribute("class", "pit-bg");
  g.appendChild(circle);

  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("x", String(x));
  text.setAttribute("y", String(y + 8));
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("class", "pit-count");
  text.setAttribute("fill", color);
  text.setAttribute("font-size", "26");
  text.setAttribute("font-weight", "bold");
  text.textContent = "0";
  g.appendChild(text);

  const label = document.createElementNS(SVG_NS, "text");
  label.setAttribute("x", String(x));
  label.setAttribute("y", String(y + r + 18));
  label.setAttribute("text-anchor", "middle");
  label.setAttribute("fill", "#5a4030");
  label.setAttribute("font-size", "13");
  label.textContent = String(parseInt(id.split("-")[2]) + 1);
  g.appendChild(label);

  return g;
}

function createStore(id: string, x: number, y: number, rx: number, ry: number, color: string): SVGGElement {
  const g = document.createElementNS(SVG_NS, "g") as SVGGElement;
  g.setAttribute("id", id);
  g.dataset["x"] = String(x);
  g.dataset["y"] = String(y);

  const ellipse = document.createElementNS(SVG_NS, "ellipse");
  ellipse.setAttribute("cx", String(x));
  ellipse.setAttribute("cy", String(y));
  ellipse.setAttribute("rx", String(rx));
  ellipse.setAttribute("ry", String(ry));
  ellipse.setAttribute("fill", STORE_BG);
  ellipse.setAttribute("stroke", STORE_STROKE);
  ellipse.setAttribute("stroke-width", "2");
  g.appendChild(ellipse);

  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("x", String(x));
  text.setAttribute("y", String(y + 10));
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("class", "store-count");
  text.setAttribute("fill", color);
  text.setAttribute("font-size", "30");
  text.setAttribute("font-weight", "bold");
  text.textContent = "0";
  g.appendChild(text);

  const label = document.createElementNS(SVG_NS, "text");
  const player = id === "store-p0" ? "P1" : "P2";
  label.setAttribute("x", String(x));
  label.setAttribute("y", String(y + ry + 18));
  label.setAttribute("text-anchor", "middle");
  label.setAttribute("fill", "#5a4030");
  label.setAttribute("font-size", "13");
  label.textContent = player;
  g.appendChild(label);

  return g;
}

export function updateBoard(svg: SVGSVGElement, board: Board, meta: MoveResult | null, _activePlayer: number, humanPlayer: number | null): void {
  const n = board.n;

  // Update pit counts
  for (let i = 0; i < n; i++) {
    const p0El = svg.querySelector(`#pit-p0-${i} .pit-count`) as SVGTextElement;
    if (p0El) p0El.textContent = String(board.pits[i]);

    const p1El = svg.querySelector(`#pit-p1-${i} .pit-count`) as SVGTextElement;
    if (p1El) p1El.textContent = String(board.pits[n + 1 + i]);
  }

  // Update stores
  const s0El = svg.querySelector("#store-p0 .store-count") as SVGTextElement;
  if (s0El) s0El.textContent = String(store(board, 0));
  const s1El = svg.querySelector("#store-p1 .store-count") as SVGTextElement;
  if (s1El) s1El.textContent = String(store(board, 1));

  // Clear all markers and highlights
  svg.querySelectorAll(".marker").forEach(el => el.remove());
  svg.querySelectorAll(".pit-bg").forEach(el => {
    el.setAttribute("fill", PIT_BG);
    el.setAttribute("stroke", PIT_STROKE);
  });

  // Highlight clickable pits for human player
  if (humanPlayer !== null && board.toMove === humanPlayer) {
    for (let i = 0; i < n; i++) {
      const globalIdx = humanPlayer === 0 ? i : n + 1 + i;
      const pitEl = svg.querySelector(`#pit-p${humanPlayer}-${i} .pit-bg`);
      if (pitEl && board.pits[globalIdx] > 0) {
        pitEl.setAttribute("fill", "#3a2510");
        pitEl.setAttribute("stroke", P_COLORS[humanPlayer]);
      }
    }
  }

  // Draw move markers
  if (meta) {
    const markerPlayer = meta.player;
    addMarker(svg, `pit-p${markerPlayer}-${meta.chosenLocal}`, "🟢");
    if (meta.landingLocal !== null && meta.landingPlayer !== null) {
      addMarker(svg, `pit-p${meta.landingPlayer}-${meta.landingLocal}`, "🔴");
    }
    if (meta.landedInStore) {
      addStoreMarker(svg, `store-p${meta.player}`, "🔴");
    }
  }
}

function addMarker(svg: SVGSVGElement, pitId: string, emoji: string): void {
  const g = svg.querySelector(`#${pitId}`) as SVGGElement | null;
  if (!g) return;
  const x = Number(g.dataset["x"]);
  const y = Number(g.dataset["y"]);
  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("x", String(x));
  text.setAttribute("y", String(y - PIT_R - 6));
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("font-size", "22");
  text.setAttribute("class", "marker");
  text.textContent = emoji;
  svg.appendChild(text);
}

function addStoreMarker(svg: SVGSVGElement, storeId: string, emoji: string): void {
  const g = svg.querySelector(`#${storeId}`) as SVGGElement | null;
  if (!g) return;
  const x = Number(g.dataset["x"]);
  const y = Number(g.dataset["y"]);
  const text = document.createElementNS(SVG_NS, "text");
  text.setAttribute("x", String(x));
  text.setAttribute("y", String(y - STORE_RY - 6));
  text.setAttribute("text-anchor", "middle");
  text.setAttribute("font-size", "22");
  text.setAttribute("class", "marker");
  text.textContent = emoji;
  svg.appendChild(text);
}

export function getPitCenter(svg: SVGSVGElement, player: number, localIdx: number): [number, number] {
  const g = svg.querySelector(`#pit-p${player}-${localIdx}`) as SVGGElement | null;
  if (!g) return [0, 0];
  return [Number(g.dataset["x"]), Number(g.dataset["y"])];
}

export function getStoreCenter(svg: SVGSVGElement, player: number): [number, number] {
  const g = svg.querySelector(`#store-p${player}`) as SVGGElement | null;
  if (!g) return [0, 0];
  return [Number(g.dataset["x"]), Number(g.dataset["y"])];
}

export { P_COLORS, PIT_R, BOARD_W, BOARD_H };
export { storeIdx };
export { sidePits };
