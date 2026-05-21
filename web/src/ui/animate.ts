import type { Board } from "../board.ts";
import { storeIdx } from "../board.ts";
import { sowPath } from "../rules.ts";
import { getPitCenter, getStoreCenter } from "./render.ts";

const SVG_NS = "http://www.w3.org/2000/svg";
const STEP_MS_HUMAN = 80;
const STONE_R = 10;
const HIGHLIGHT_FILL = "#5a3a1a";
const HIGHLIGHT_STROKE = "#f0c060";
const PIT_BG = "#2a1a0e";
const PIT_STROKE = "#6d4c2a";

export interface SowOptions {
  stepMs?: number;
  highlight?: boolean;
}

export async function animateSow(
  svg: SVGSVGElement,
  board: Board,
  localIdx: number,
  opts: SowOptions = {},
): Promise<void> {
  const stepMs = opts.stepMs ?? STEP_MS_HUMAN;
  const highlight = opts.highlight ?? false;
  const n = board.n;
  const player = board.toMove;
  const path = sowPath(board, localIdx);
  if (path.length === 0) return;

  const stone = document.createElementNS(SVG_NS, "circle");
  stone.setAttribute("r", String(STONE_R));
  stone.setAttribute("fill", player === 0 ? "#4fc3f7" : "#f48fb1");
  stone.setAttribute("opacity", "0.9");
  stone.setAttribute("class", "anim-stone");
  svg.appendChild(stone);

  for (const globalPos of path) {
    let x: number;
    let y: number;
    let targetBg: SVGElement | null = null;

    if (globalPos === storeIdx(board, player)) {
      [x, y] = getStoreCenter(svg, player);
      targetBg = svg.querySelector(`#store-p${player} ellipse`);
    } else if (globalPos < n) {
      [x, y] = getPitCenter(svg, 0, globalPos);
      targetBg = svg.querySelector(`#pit-p0-${globalPos} .pit-bg`);
    } else {
      const local = globalPos - (n + 1);
      [x, y] = getPitCenter(svg, 1, local);
      targetBg = svg.querySelector(`#pit-p1-${local} .pit-bg`);
    }

    stone.setAttribute("cx", String(x));
    stone.setAttribute("cy", String(y));

    if (highlight && targetBg) flashPit(targetBg, stepMs);
    await delay(stepMs);
  }

  stone.remove();
}

function flashPit(el: SVGElement, stepMs: number): void {
  const origFill = el.getAttribute("fill") ?? PIT_BG;
  const origStroke = el.getAttribute("stroke") ?? PIT_STROKE;
  el.setAttribute("fill", HIGHLIGHT_FILL);
  el.setAttribute("stroke", HIGHLIGHT_STROKE);
  setTimeout(() => {
    el.setAttribute("fill", origFill);
    el.setAttribute("stroke", origStroke);
  }, Math.min(stepMs - 20, 180));
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function showThinking(svg: SVGSVGElement, player: number): SVGElement {
  const [x, y] = getStoreCenter(svg, player);
  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("class", "thinking");

  for (let i = 0; i < 3; i++) {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", String(x - 12 + i * 12));
    dot.setAttribute("cy", String(y - 96));
    dot.setAttribute("r", "5");
    dot.setAttribute("fill", player === 0 ? "#4fc3f7" : "#f48fb1");
    dot.setAttribute("opacity", "0.3");
    dot.style.animation = `pulse 0.8s ease-in-out ${i * 0.2}s infinite alternate`;
    g.appendChild(dot);
  }

  svg.appendChild(g);
  return g;
}

export function hideThinking(el: SVGElement): void {
  el.remove();
}
