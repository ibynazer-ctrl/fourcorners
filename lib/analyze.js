// Calls Gemini and returns a checked analysis. Server-side only.
import { SYSTEM_PROMPT } from "./prompt.js";
import { buildResult } from "./verify.js";

// Same limits as the original app.
export const MIN_CHARS = 1_000;
export const MAX_CHARS = 300_000;
const SCANNED_MIN_CHARS = 100;

const PRIMARY = process.env.GEMINI_MODEL || "gemini-flash-latest";
const BACKUP = process.env.GEMINI_BACKUP_MODEL || "gemini-flash-lite-latest";
const API = process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta/models";

export class UserFacingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function validate(text, { fromPdf = false } = {}) {
  const t = typeof text === "string" ? text.trim() : "";
  const readable = t.replace(/\s/g, "").length;
  if (fromPdf && readable < SCANNED_MIN_CHARS)
    throw new UserFacingError("This PDF has almost no text we can read. It may be a scanned image. Try a text-based PDF, or paste the text.");
  if (!t) throw new UserFacingError("Paste a contract or upload a PDF first.");
  if (t.length < MIN_CHARS)
    throw new UserFacingError(`Please provide at least ${MIN_CHARS.toLocaleString("en-US")} characters of contract text. This one has ${t.length.toLocaleString("en-US")}.`);
  if (t.length > MAX_CHARS)
    throw new UserFacingError(`This contract is too long (${t.length.toLocaleString("en-US")} characters). The limit is ${MAX_CHARS.toLocaleString("en-US")}.`);
  return t;
}

// Read the text layer of a PDF. Scans have no text layer, so they come back almost empty.
export async function pdfToText(bytes) {
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text || "").trim();
  } catch (e) {
    if (/password/i.test(String(e?.message))) throw new UserFacingError("This PDF is password-protected. Upload an unlocked copy.");
    throw new UserFacingError("This PDF couldn't be read. Try a different, text-based PDF, or paste the text.");
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseJson(raw) {
  const s = String(raw || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf("{");
    const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("Model reply was not JSON");
  }
}

// Low thinking keeps answers fast (newer Flash models think a lot by default).
// If a model doesn't accept that setting, ask again without it.
async function callModel(model, text, apiKey, fetchImpl, lowThinking = true) {
  const generationConfig = { temperature: 0, responseMimeType: "application/json" };
  if (lowThinking) generationConfig.thinkingConfig = { thinkingLevel: "low" };
  const res = await fetchImpl(`${API}/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig,
    }),
  });
  if (lowThinking && res.status === 400) {
    const body = await res.clone().text().catch(() => "");
    if (/thinking/i.test(body)) return callModel(model, text, apiKey, fetchImpl, false);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`Gemini ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    err.busy = res.status === 503 || res.status === 429 || /UNAVAILABLE|overloaded|high demand/i.test(body);
    throw err;
  }
  const data = await res.json();
  return parseJson(data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
}

// Retry the main model after 2, 4 and 8 seconds when Gemini is busy,
// then try the lighter backup model once. Same plan as the original app.
export async function analyzeContract(text, { apiKey, fetchImpl = fetch, wait = sleep } = {}) {
  if (!apiKey) throw new UserFacingError("The site isn't set up yet (missing API key).", 500);
  let lastErr;
  for (const d of [0, 2000, 4000, 8000]) {
    if (d) await wait(d);
    try {
      return buildResult(await callModel(PRIMARY, text, apiKey, fetchImpl), text);
    } catch (e) {
      lastErr = e;
      if (!e.busy) break;
    }
  }
  if (lastErr?.busy) {
    try {
      return buildResult(await callModel(BACKUP, text, apiKey, fetchImpl), text);
    } catch (e) {
      lastErr = e;
    }
  }
  console.error("[analyze] failed:", String(lastErr?.message).replace(apiKey, "[REDACTED]"));
  if (lastErr?.busy) throw new UserFacingError("The AI service is busy right now. Please try again in a minute.", 503);
  throw new UserFacingError("Something went wrong analyzing that contract. Please try again.", 502);
}
