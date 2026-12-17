import { NextResponse } from "next/server";
import { analyzeContract, pdfToText, validate, UserFacingError } from "../../../lib/analyze.js";

export const runtime = "nodejs";
export const maxDuration = 300; // the most the free Vercel plan allows; long contracts can take a while

const MAX_PDF_BYTES = 4 * 1024 * 1024; // Vercel's request limit is about 4.5 MB

// Simple per-visitor daily limit so one person can't run up the API bill.
const LIMIT = Number(process.env.DAILY_LIMIT_PER_IP || 10);
const hits = new Map();
function allow(ip) {
  const key = `${new Date().toISOString().slice(0, 10)}:${ip}`;
  const n = (hits.get(key) || 0) + 1;
  hits.set(key, n);
  if (hits.size > 5000) hits.clear();
  return n <= LIMIT;
}

export async function POST(req) {
  try {
    const ip = (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
    if (!allow(ip)) throw new UserFacingError(`You've reached today's limit of ${LIMIT} analyses. Come back tomorrow.`, 429);

    let text;
    const type = req.headers.get("content-type") || "";
    if (type.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") throw new UserFacingError("Choose a PDF to upload.");
      if (file.size > MAX_PDF_BYTES) throw new UserFacingError("That PDF is over 4 MB. Try a smaller file, or paste the text.");
      text = validate(await pdfToText(await file.arrayBuffer()), { fromPdf: true });
    } else {
      const body = await req.json().catch(() => ({}));
      text = validate(body.text);
    }

    const result = await analyzeContract(text, { apiKey: process.env.GEMINI_API_KEY });
    if (result.error) throw new UserFacingError(result.error);
    return NextResponse.json(result);
  } catch (e) {
    const known = e instanceof UserFacingError;
    if (!known) console.error("[api/analyze]", e);
    return NextResponse.json(
      { error: known ? e.message : "Something went wrong. Please try again." },
      { status: known ? e.status : 500 }
    );
  }
}
