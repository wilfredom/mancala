import type { ProspectiveFacts, RetrospectiveFacts } from "./coach.ts";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export const GROQ_MODELS = [
  "llama-3.1-8b-instant",
  "openai/gpt-oss-20b",
  "qwen/qwen3-32b",
] as const;

export type GroqModel = typeof GROQ_MODELS[number];

interface GroqMessage {
  role: "system" | "user";
  content: string;
}

interface GroqResponse {
  choices?: Array<{
    message?: { content?: string };
  }>;
}

async function callGroq(messages: GroqMessage[], apiKey: string, model: string): Promise<string> {
  const body: Record<string, unknown> = { model, messages, max_tokens: 200, temperature: 0.7 };
  if (model === "qwen/qwen3-32b") body.reasoning_effort = "none";
  const resp = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!resp.ok) return "";
  const data = (await resp.json()) as GroqResponse;
  const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
  return raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

export async function llmProspectiveTip(facts: ProspectiveFacts, apiKey: string, model: string = "llama-3.1-8b-instant"): Promise<string> {
  if (!apiKey) return "";
  const lines = [
    `Play pit ${facts.bestMoveDisplay}. Reason: it ${facts.bestMoveReason}.`,
    `Restate this as: "Play pit ${facts.bestMoveDisplay}. Because [reason]." Use only the provided reason — do not invent a different one.`,
  ];
  const messages: GroqMessage[] = [
    {
      role: "system",
      content: `You are a concise expert mancala coach. Valid pit numbers are 1 through ${facts.n} only — never suggest a pit outside this range. Respond in exactly this format: "Play pit #. Because [one specific reason]." No other text. No markdown. No thinking.`,
    },
    { role: "user", content: lines.join("\n") },
  ];
  try {
    return await callGroq(messages, apiKey, model);
  } catch {
    return "";
  }
}

export async function llmRetrospectiveTip(facts: RetrospectiveFacts, apiKey: string, model: string = "llama-3.1-8b-instant"): Promise<string | null> {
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
      content: "You are a concise mancala coach giving brief post-move feedback. Respond in 1 sentence only. Be honest but not harsh. Use the specific pit numbers provided. No markdown. No thinking.",
    },
    { role: "user", content: lines.join("\n") },
  ];
  try {
    return await callGroq(messages, apiKey, model);
  } catch {
    return null;
  }
}
