import type { ProspectiveFacts, RetrospectiveFacts } from "./coach.ts";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "llama-3.1-8b-instant";

interface GroqMessage {
  role: "system" | "user";
  content: string;
}

interface GroqResponse {
  choices?: Array<{
    message?: { content?: string };
  }>;
}

async function callGroq(messages: GroqMessage[], apiKey: string): Promise<string> {
  const resp = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: MODEL, messages, max_tokens: 200, temperature: 0.7 }),
  });
  if (!resp.ok) return "";
  const data = (await resp.json()) as GroqResponse;
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

export async function llmProspectiveTip(facts: ProspectiveFacts, apiKey: string): Promise<string> {
  if (!apiKey) return "";
  const captureStr = facts.captureMoves.length > 0
    ? facts.captureMoves.map(c => `pit ${c.pit} captures ${c.captures}`).join(", ")
    : "none";
  const lines = [
    `Best move: pit ${facts.bestMoveDisplay}`,
    `Extra-turn moves: ${facts.extraTurnMoves.length > 0 ? facts.extraTurnMoves.join(", ") : "none"}`,
    `Capture moves: ${captureStr}`,
    `Dangerous moves (give opponent extra turn): ${facts.dangerousMoves.length > 0 ? facts.dangerousMoves.join(", ") : "none"}`,
    `All moves are dangerous: ${facts.allMovesAreDangerous ? "yes" : "no"}`,
    `Score: you ${facts.myStore}, opponent ${facts.oppStore}`,
    `Stones on your side: ${facts.stonesOnMySide}`,
  ];
  const messages: GroqMessage[] = [
    {
      role: "system",
      content: "You are a concise, expert mancala coach. Write 2  sentences recommending the exact pit number to play given the stone counts provided. Do not invent facts. Never use markdown.",
    },
    { role: "user", content: lines.join("\n") },
  ];
  try {
    return await callGroq(messages, apiKey);
  } catch {
    return "";
  }
}

export async function llmRetrospectiveTip(facts: RetrospectiveFacts, apiKey: string): Promise<string | null> {
  if (!apiKey || facts.playedWasOptimal || facts.scoreDiff < 0.5) return null;
  const lines = [
    `You played: pit ${facts.playedDisplay}`,
    `Optimal move was: pit ${facts.bestDisplay}`,
    `Minimax advantage of optimal over your move: ${facts.scoreDiff.toFixed(1)} stones`,
    `You missed an extra turn: ${facts.missedExtraTurn ? "yes" : "no"}`,
    `You missed a capture: ${facts.missedCapture ? "yes" : "no"}`,
  ];
  const messages: GroqMessage[] = [
    {
      role: "system",
      content: "You are a concise mancala coach giving brief post-move feedback. Write 1-2 sentences. Be honest but not harsh. Use the specific pit numbers provided. Never use markdown.",
    },
    { role: "user", content: lines.join("\n") },
  ];
  try {
    return await callGroq(messages, apiKey);
  } catch {
    return null;
  }
}
