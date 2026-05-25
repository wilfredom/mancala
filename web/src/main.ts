import "./styles.css";
import { createSvgBoard, updateBoard } from "./ui/render.ts";
import { animateSow, showThinking, hideThinking } from "./ui/animate.ts";
import { Game } from "./game.ts";
import type { GameConfig, GameState, LogEntry } from "./game.ts";
import { finalize, winner } from "./rules.ts";
import { store } from "./board.ts";
import type { Board } from "./board.ts";
import { prospectiveTip, retrospectiveTip, computeProspectiveFacts, computeRetrospectiveFacts } from "./coach.ts";
import { llmProspectiveTip, llmRetrospectiveTip } from "./llm-coach.ts";

// ── DOM refs ──────────────────────────────────────────────────────────────────
const boardWrap = document.getElementById("board-wrap")!;
const statusEl = document.getElementById("status")!;
const logEntries = document.getElementById("log-entries")!;
const overlay = document.getElementById("overlay")!;
const overlayTitle = document.getElementById("overlay-title")!;
const overlayScores = document.getElementById("overlay-scores")!;
const overlayBtn = document.getElementById("overlay-btn")!;
const overlayCloseBtn = document.getElementById("overlay-close-btn")!;
const newGameBtn = document.getElementById("new-game-btn")!;
const winTracker = document.getElementById("win-tracker")!;
const resetWinsBtn = document.getElementById("reset-wins-btn")!;
const copyLogBtn = document.getElementById("copy-log-btn")!;
const autoPlayLabel = document.getElementById("auto-play-label")!;
const autoPlayInput = document.getElementById("auto-play-input") as HTMLInputElement;
const modeSelect = document.getElementById("mode-select") as HTMLSelectElement;
const aiVsAiNote = document.getElementById("ai-vs-ai-note")!;
const depthInput = document.getElementById("depth-input") as HTMLInputElement;
const depthVal = document.getElementById("depth-val")!;
const depthLabelText = document.getElementById("depth-label-text")!;
const depth2Label = document.getElementById("depth2-label")!;
const depth2Input = document.getElementById("depth2-input") as HTMLInputElement;
const depth2Val = document.getElementById("depth2-val")!;
const pitsInput = document.getElementById("pits-input") as HTMLInputElement;
const stonesInput = document.getElementById("stones-input") as HTMLInputElement;
const aiFirstCheck = document.getElementById("ai-first-check") as HTMLInputElement;
const aiFirstLabel = document.getElementById("ai-first-label")!;
const tutorialCheck = document.getElementById("tutorial-check") as HTMLInputElement;
const tutorialLabel = document.getElementById("tutorial-label")!;
const coachDepthInput = document.getElementById("coach-depth-input") as HTMLInputElement;
const coachDepthVal = document.getElementById("coach-depth-val")!;
const coachDepthLabel = document.getElementById("coach-depth-label")!;
const coachPanel = document.getElementById("coach-panel")!;
const coachProspective = document.getElementById("coach-prospective")!;
const coachRetrospective = document.getElementById("coach-retrospective")!;
const groqKeyInput = document.getElementById("groq-key-input") as HTMLInputElement;
const groqKeyLabel = document.getElementById("groq-key-label")!;
const groqModelSelect = document.getElementById("groq-model-select") as HTMLSelectElement;
const groqModelLabel = document.getElementById("groq-model-label")!;

function getGroqKey(): string {
  return localStorage.getItem("groq-api-key") ?? "";
}

function getGroqModel(): string {
  return localStorage.getItem("groq-model") ?? "llama-3.1-8b-instant";
}

// ── State ─────────────────────────────────────────────────────────────────────
const wins = [0, 0, 0]; // [p1wins, p2wins, draws]
let autoPlayRemaining = 0;
let svg: SVGSVGElement;
let game: Game;
let thinkingEl: SVGElement | null = null;
let animating = false;
let pendingProspectiveBoard: Board | null = null; // board the human is about to move on

function getConfig(): GameConfig {
  return {
    mode: modeSelect.value as GameConfig["mode"],
    n: Math.max(1, Math.min(10, parseInt(pitsInput.value) || 6)),
    stones: Math.max(1, Math.min(12, parseInt(stonesInput.value) || 4)),
    depth: parseInt(depthInput.value) || 6,
    depth2: parseInt(depth2Input.value) || 6,
    aiFirst: aiFirstCheck.checked,
  };
}

function startGame(): void {
  const config = getConfig();

  if (svg) boardWrap.removeChild(svg);
  svg = createSvgBoard(config.n);
  boardWrap.appendChild(svg);

  overlay.classList.remove("visible");
  logEntries.innerHTML = "";
  animating = false;
  thinkingEl = null;
  pendingProspectiveBoard = null;
  clearCoach();

  game = new Game(config, onUpdate, async (preBoard, idx) => {
    if (thinkingEl) { hideThinking(thinkingEl); thinkingEl = null; }
    animating = true;
    await animateSow(svg, preBoard, idx, { stepMs: 220, highlight: true });
    animating = false;
  });
  bindPitClicks(config.n);

  const initialState = game.getState();
  updateBoard(svg, initialState.board, null, initialState.board.toMove, game.humanPlayer());
  setStatus(initialState);
  game.startAiLoop();
}

function bindPitClicks(n: number): void {
  for (let p = 0; p <= 1; p++) {
    for (let i = 0; i < n; i++) {
      const el = svg.querySelector(`#pit-p${p}-${i}`) as SVGGElement | null;
      if (!el) continue;
      el.addEventListener("click", () => {
        if (animating) return;
        const humanP = game.humanPlayer();
        if (humanP === null || game.getState().board.toMove !== humanP || p !== humanP) return;
        handleHumanClick(i);
      });
    }
  }
}

async function handleHumanClick(localIdx: number): Promise<void> {
  if (animating) return;
  const state = game.getState();
  if (state.busy || state.over) return;
  if (!game.getState().board.pits) return;

  if (tutorialCheck.checked && pendingProspectiveBoard) {
    const humanP = game.humanPlayer()!;
    const coachDepth = parseInt(coachDepthInput.value) || 6;
    const retroFacts = computeRetrospectiveFacts(pendingProspectiveBoard, localIdx, humanP, coachDepth);
    const templateRetro = retrospectiveTip(pendingProspectiveBoard, localIdx, humanP, coachDepth);
    coachRetrospective.textContent = templateRetro ?? "";
    coachRetrospective.style.display = templateRetro ? "" : "none";
    pendingProspectiveBoard = null;
    const apiKey = getGroqKey();
    if (apiKey && !retroFacts.playedWasOptimal && retroFacts.scoreDiff >= 0.5) {
      llmRetrospectiveTip(retroFacts, apiKey, getGroqModel()).then(llmText => {
        if (llmText) {
          coachRetrospective.textContent = llmText;
          coachRetrospective.style.display = "";
        }
      });
    }
  }

  animating = true;
  await animateSow(svg, state.board, localIdx);
  await game.humanMove(localIdx);
  animating = false;
}

async function onUpdate(state: GameState): Promise<void> {
  if (thinkingEl) { hideThinking(thinkingEl); thinkingEl = null; }

  if (state.busy) {
    thinkingEl = showThinking(svg, state.board.toMove);
    setStatus(state);
    return;
  }

  updateBoard(svg, state.board, state.lastMeta, state.board.toMove, game.humanPlayer());
  setStatus(state);
  renderLog(state.log);

  if (state.over) {
    clearCoach();
    showOverlay(state);
    return;
  }

  const humanP = game.humanPlayer();
  if (tutorialCheck.checked && humanP !== null && state.board.toMove === humanP) {
    const coachDepth = parseInt(coachDepthInput.value) || 6;
    const facts = computeProspectiveFacts(state.board, humanP, coachDepth);
    if (facts) {
      pendingProspectiveBoard = state.board;
      coachProspective.textContent = prospectiveTip(state.board, humanP, coachDepth);
      coachPanel.style.display = "";
      const apiKey = getGroqKey();
      if (apiKey) {
        const capturedBoard = state.board;
        llmProspectiveTip(facts, apiKey, getGroqModel()).then(llmText => {
          if (llmText && pendingProspectiveBoard === capturedBoard) {
            coachProspective.textContent = llmText;
          }
        });
      }
    }
  }
}

function renderLog(log: LogEntry[]): void {
  logEntries.innerHTML = "";
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    const n = e.board.n;
    const s0 = e.board.pits[n];
    const s1 = e.board.pits[2 * n + 1];

    const row = document.createElement("div");
    row.className = "log-entry" + (i === log.length - 1 ? " latest" : "");

    const num = document.createElement("span");
    num.className = "log-num";
    num.textContent = String(e.moveNum);

    const who = document.createElement("span");
    who.className = `log-who p${e.player}`;
    who.textContent = e.player === 0 ? "P1" : "P2";

    const desc = document.createElement("span");
    desc.className = "log-desc";
    const parts: string[] = [`pit ${e.chosenLocal}`];
    if (e.landedInStore) parts.push("→ store (+turn)");
    if (e.captured > 0) parts.push(`captured ${e.captured}`);
    desc.textContent = parts.join("  ·  ");

    const stores = document.createElement("span");
    stores.className = "log-stores";
    stores.textContent = `${s0} – ${s1}`;

    row.append(num, who, desc, stores);
    logEntries.appendChild(row);
  }
}

function setStatus(state: GameState): void {
  if (state.over) { statusEl.textContent = ""; return; }
  const p = state.board.toMove;
  const name = p === 0 ? `<span class="p0">Player 1</span>` : `<span class="p1">Player 2</span>`;
  const humanP = game.humanPlayer();
  const isHuman = humanP === null ? true : p === humanP;
  statusEl.innerHTML = `${name}'s turn${isHuman ? "" : " — thinking…"}`;
}

function updateWinTracker(): void {
  const total = wins[0] + wins[1] + wins[2];
  if (total === 0) { winTracker.innerHTML = "Games: 0"; return; }
  const pct = (n: number) => `${Math.round(n / total * 100)}%`;
  const ahead = wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : -1;
  const p1 = ahead === 0 ? `<span class="p0">${pct(wins[0])}</span>` : pct(wins[0]);
  const p2 = ahead === 1 ? `<span class="p1">${pct(wins[1])}</span>` : pct(wins[1]);
  winTracker.innerHTML = `Games: ${total}  ·  P1: ${p1}  ·  Draw: ${pct(wins[2])}  ·  P2: ${p2}`;
}

function showOverlay(state: GameState): void {
  fetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.log),
  }).catch(() => {});
  const final = finalize(state.board);
  const s0 = store(final, 0);
  const s1 = store(final, 1);
  const w = winner(final);

  if (w === null) wins[2]++; else if (w === 0) wins[0]++; else wins[1]++;
  updateWinTracker();

  const isAiVsAi = modeSelect.value === "ai-vs-ai";
  if (isAiVsAi) {
    if (autoPlayRemaining > 0) {
      autoPlayRemaining--;
      startGame();
    }
    return;
  }

  overlayTitle.textContent = w === null ? "It's a draw!" : w === 0 ? "Player 1 wins! 🎉" : "Player 2 wins! 🎉";
  overlayScores.textContent = `Player 1: ${s0}  ·  Player 2: ${s1}`;
  overlay.classList.add("visible");
}

function clearCoach(): void {
  coachProspective.textContent = "";
  coachRetrospective.textContent = "";
  coachRetrospective.style.display = "none";
  coachPanel.style.display = "none";
  pendingProspectiveBoard = null;
}

// ── Controls wiring ────────────────────────────────────────────────────────────
depthInput.addEventListener("input", () => { depthVal.textContent = depthInput.value; });
depth2Input.addEventListener("input", () => { depth2Val.textContent = depth2Input.value; });
coachDepthInput.addEventListener("input", () => { coachDepthVal.textContent = coachDepthInput.value; });

modeSelect.addEventListener("change", () => {
  const mode = modeSelect.value;
  const isHvA = mode === "human-vs-ai";
  const isAvA = mode === "ai-vs-ai";
  aiFirstLabel.style.display = isHvA ? "" : "none";
  tutorialLabel.style.display = isHvA ? "" : "none";
  coachDepthLabel.style.display = (isHvA && tutorialCheck.checked) ? "" : "none";
  groqKeyLabel.style.display = (isHvA && tutorialCheck.checked) ? "" : "none";
  depthLabelText.textContent = isAvA ? "P1 Depth" : "Depth";
  depth2Label.style.display = isAvA ? "" : "none";
  autoPlayLabel.style.display = isAvA ? "" : "none";
  aiVsAiNote.style.display = isAvA ? "" : "none";
  if (!isHvA) clearCoach();
});

tutorialCheck.addEventListener("change", () => {
  coachDepthLabel.style.display = tutorialCheck.checked ? "" : "none";
  groqKeyLabel.style.display = tutorialCheck.checked ? "" : "none";
  groqModelLabel.style.display = tutorialCheck.checked ? "" : "none";
  if (!tutorialCheck.checked) {
    clearCoach();
  } else {
    const state = game?.getState();
    const humanP = game?.humanPlayer() ?? null;
    if (state && humanP !== null && state.board.toMove === humanP && !state.over) {
      const coachDepth = parseInt(coachDepthInput.value) || 6;
      const facts = computeProspectiveFacts(state.board, humanP, coachDepth);
      if (facts) {
        pendingProspectiveBoard = state.board;
        coachProspective.textContent = prospectiveTip(state.board, humanP, coachDepth);
        coachPanel.style.display = "";
        const apiKey = getGroqKey();
        if (apiKey) {
          const capturedBoard = state.board;
          llmProspectiveTip(facts, apiKey, getGroqModel()).then(llmText => {
            if (llmText && pendingProspectiveBoard === capturedBoard) {
              coachProspective.textContent = llmText;
            }
          });
        }
      }
    }
  }
});

newGameBtn.addEventListener("click", () => {
  if (modeSelect.value === "ai-vs-ai") {
    autoPlayRemaining = Math.max(0, (parseInt(autoPlayInput.value) || 1) - 1);
  }
  startGame();
});
overlayBtn.addEventListener("click", () => {
  if (modeSelect.value === "ai-vs-ai") {
    autoPlayRemaining = Math.max(0, (parseInt(autoPlayInput.value) || 1) - 1);
  }
  startGame();
});
overlayCloseBtn.addEventListener("click", () => overlay.classList.remove("visible"));
resetWinsBtn.addEventListener("click", () => { wins[0] = wins[1] = wins[2] = 0; updateWinTracker(); });
copyLogBtn.addEventListener("click", async () => {
  const games = await fetch("/api/log?n=10").then(r => r.json()).catch(() => []);
  await navigator.clipboard.writeText(JSON.stringify(games, null, 2));
  copyLogBtn.textContent = "Copied!";
  setTimeout(() => { copyLogBtn.textContent = "Copy last 10 games"; }, 1500);
});

groqKeyInput.value = getGroqKey();
groqKeyInput.addEventListener("change", () => {
  const key = groqKeyInput.value.trim();
  if (key) localStorage.setItem("groq-api-key", key);
  else localStorage.removeItem("groq-api-key");
});

groqModelSelect.value = getGroqModel();
groqModelSelect.addEventListener("change", () => {
  localStorage.setItem("groq-model", groqModelSelect.value);
});

updateWinTracker();
startGame();
