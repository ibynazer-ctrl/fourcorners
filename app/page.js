"use client";

import { useRef, useState } from "react";

const GITHUB = "https://github.com/ibynazer-ctrl/contract-clause-finder";
const TICKER = ["Non-compete", "IP assignment", "Standstill", "Severance", "Residuals", "Clean team", "Garden leave", "Change in control", "Non-solicitation", "Governing law"];
const EMPLOYMENT = ["Term & renewal", "Position & duties", "Compensation", "Termination", "Severance", "Non-compete", "Non-solicitation", "Confidentiality", "IP assignment", "Change in control", "Garden leave", "Dispute resolution", "Governing law"];
const NDA = ["Confidential information", "Exclusions", "Permitted use", "Permitted disclosure", "Legally required disclosure", "Term & survival", "Return or destruction", "Remedies", "Residuals", "Standstill", "No-contact", "Clean team", "Refused information"];
const MIN = 1000;
const MAX = 300000;

// Hero document: [width %, kind] where kind is line, green mark or amber mark.
const DOC = [[50, "h"], [100, ""], [94, ""], [86, "g"], [97, ""], [72, ""], [99, ""], [64, "a"], [90, ""], [96, ""], [78, "g"], [60, ""], [93, ""]];

function Logo({ height = 13 }) {
  return <img src="/n4zer.png" alt="N4ZER" style={{ height, width: "auto" }} />;
}

export default function Home() {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const heroRef = useRef(null);
  const resultsRef = useRef(null);
  const fileRef = useRef(null);

  // The hero document leans toward the mouse.
  function tilt(e) {
    const el = heroRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${((e.clientX - r.left) / r.width - 0.5) * 14}deg`);
    el.style.setProperty("--ry", `${((e.clientY - r.top) / r.height - 0.5) * -12}deg`);
  }
  function untilt() {
    heroRef.current?.style.setProperty("--rx", "0deg");
    heroRef.current?.style.setProperty("--ry", "0deg");
  }

  function pickFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setError("That isn't a PDF. Upload a PDF, or paste the text.");
      return;
    }
    setError("");
    setFile(f);
  }

  function clearFile() {
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function analyze() {
    setError("");
    if (!file) {
      const t = text.trim();
      if (t.length < MIN) return setError(`Paste the full contract: at least ${MIN.toLocaleString("en-US")} characters.`);
      if (t.length > MAX) return setError(`That's over ${MAX.toLocaleString("en-US")} characters. Try a shorter contract.`);
    }
    setLoading(true);
    setResult(null);
    try {
      let res;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        res = await fetch("/api/analyze", { method: "POST", body: form });
      } else {
        res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
      }
      const data = await res.json().catch(() => ({ error: "Something went wrong. Please try again." }));
      if (!res.ok || data.error) throw new Error(data.error || "Something went wrong. Please try again.");
      setResult(data);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setResult(null);
    setText("");
    clearFile();
    document.getElementById("try")?.scrollIntoView({ behavior: "smooth" });
  }

  const total = result?.clauses?.length || 0;
  const flagged = total - (result?.verified_count || 0);

  return (
    <main>
      <header className="nav wrap">
        <a href="#top" className="brand">
          <span className="brand-name">Four Corners</span>
          <span className="by">BY</span>
          <Logo />
        </a>
        <nav className="links">
          <a href="#how">How it works</a>
          <a href="#clauses">Clauses</a>
          <a href="#verify">Verification</a>
          <a href="#try" className="pill">Try it free</a>
        </nav>
      </header>

      <section id="top" className="hero wrap" ref={heroRef} onMouseMove={tilt} onMouseLeave={untilt}>
        <div className="hero-copy">
          <p className="kicker">Contract clause finder</p>
          <h1>Read every corner of the contract.</h1>
          <p className="lede">
            Upload an NDA or employment agreement. Four Corners finds the key clauses, quotes each one word for word,
            explains it in plain English, and checks every quote against your document.
          </p>
          <div className="ctas">
            <a href="#try" className="btn primary">Analyze a contract</a>
            <a href="#verify" className="btn ghost">See a sample</a>
          </div>
        </div>
        <div className="frame-scroll" aria-hidden="true">
          <div className="frame-tilt">
            <div className="paper">
              {DOC.map(([w, k], i) => (
                <span key={i} className={k} style={{ width: `${w}%`, "--i": i }} />
              ))}
              <div className="scan" />
            </div>
            <i className="corner tl" />
            <i className="corner tr" />
            <i className="corner bl" />
            <i className="corner br" />
          </div>
        </div>
      </section>

      <div className="ticker-band" aria-hidden="true">
        <div className="ticker">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}>
              {t}
              <b>·</b>
            </span>
          ))}
        </div>
      </div>

      <section id="try" className="wrap try">
        <div className="panel reveal">
          <p className="kicker">Analyze</p>
          <h2>Analyze a contract</h2>
          {file ? (
            <div className="file-chip">
              <span>{file.name}</span>
              <span className="muted">{(file.size / 1024).toFixed(0)} KB</span>
              <button type="button" className="link" onClick={clearFile}>Remove</button>
            </div>
          ) : (
            <>
              <label htmlFor="contract" className="label">Paste the contract text, or upload a PDF</label>
              <textarea
                id="contract"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the full agreement here…"
                maxLength={MAX + 1000}
              />
            </>
          )}
          <div className="row">
            <div className="row-left">
              <input ref={fileRef} id="pdf" type="file" accept="application/pdf,.pdf" onChange={pickFile} className="sr-only" />
              <label htmlFor="pdf" className="btn dashed">Upload PDF</label>
              {!file && <span className="count">{text.length.toLocaleString("en-US")} / {MAX.toLocaleString("en-US")} characters</span>}
            </div>
            <button type="button" className="btn primary" onClick={analyze} disabled={loading}>
              {loading ? "Reading…" : "Find clauses"}
            </button>
          </div>
          {loading && (
            <div className="loading" role="status">
              <div className="bar" />
              <p>Reading every clause and checking each quote against your document. Long contracts can take a minute or two.</p>
            </div>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <p className="fine">
            We don't store what you upload. It's sent to Google's Gemini AI to be analyzed, so don't upload anything
            confidential. Four Corners explains what clauses say. It doesn't rate them, judge whether they're
            enforceable, or tell you whether to sign.
          </p>
        </div>
      </section>

      {result && (
        <section ref={resultsRef} className="wrap results" aria-live="polite">
          <div className="res-head">
            <div>
              <p className="kicker">{result.document_type}</p>
              <h2>{result.parties.length ? result.parties.join(" · ") : "Your contract"}</h2>
              {result.is_nda && result.direction && (
                <p className="muted">
                  <strong className="tag">{result.direction} NDA</strong> {result.direction_explanation}
                </p>
              )}
            </div>
            {total > 0 && (
              <div className="score">
                <p className="big">
                  {result.verified_count}/{total}
                </p>
                <p className="muted">quotes verified word for word</p>
              </div>
            )}
          </div>
          {result.summary && <p className="summary">{result.summary}</p>}
          {flagged > 0 && (
            <p className="flag-note">
              {flagged} {flagged === 1 ? "quote wasn't" : "quotes weren't"} found word for word in your document. Check{" "}
              {flagged === 1 ? "that clause" : "those clauses"} against the original.
            </p>
          )}

          {total === 0 ? (
            <p className="muted">None of the clauses on the checklist were found, so there are no quotes to check.</p>
          ) : (
            <div className="cards">
              {result.clauses.map((c, i) => (
                <article key={i} className="card" style={{ "--d": `${Math.min(i, 12) * 70}ms` }}>
                  <div className="card-top">
                    <span className="muted small">{c.section || "No section number"}</span>
                    <span className={c.verified ? "badge ok" : "badge warn"}>
                      {c.verified ? "✓ Verified" : "! Not found word for word"}
                    </span>
                  </div>
                  <h3>{c.title}</h3>
                  {c.quote ? <blockquote>{c.quote}</blockquote> : <p className="muted">No quote was given for this clause.</p>}
                  <p className="plain">{c.plain_english}</p>
                </article>
              ))}
            </div>
          )}

          {result.missing.length > 0 && (
            <div className="missing">
              <h3>Not found in this contract</h3>
              <p className="muted">{result.missing.join(" · ")}</p>
            </div>
          )}
          <div className="res-foot">
            <p className="muted small">This is an automated analysis, not legal advice. Enforceability can vary by state or country.</p>
            <button type="button" className="btn ghost" onClick={reset}>Analyze another</button>
          </div>
        </section>
      )}

      <section id="how" className="wrap how">
        <p className="kicker reveal">01 · How it works</p>
        <h2 className="reveal">Named for the four corners rule: a contract is read by what's inside it. So is every answer here.</h2>
        <div className="steps">
          {[
            ["Upload", "Drop in a PDF or paste the text of an NDA or employment agreement."],
            ["Find", "It looks for 26 clause types, from non-competes to standstills, and names the section each one is in."],
            ["Verify", "Every quote is matched against your document. Anything the AI changed gets flagged."],
          ].map(([t, d], i) => (
            <div key={t} className="step reveal">
              <p className="muted small">0{i + 1}</p>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="verify" className="verify">
        <div className="zoom">
          <div className="res-head">
            <div>
              <p className="kicker">02 · Tested on a real filing</p>
              <h2>Gilead–Myogen mutual NDA</h2>
              <p className="muted">SEC EDGAR filing, 2006</p>
            </div>
            <div className="score">
              <p className="big pop">6/8</p>
              <p className="muted">quotes verified word for word</p>
            </div>
          </div>
          <div className="sample">
            <div className="card reveal">
              <div className="card-top">
                <span className="muted small">Every found clause</span>
                <span className="badge ok pop">✓ Verified</span>
              </div>
              <h3>Exact quote, then plain English</h3>
              <span className="ghost-line" style={{ width: "96%" }} />
              <span className="ghost-line" style={{ width: "80%" }} />
              <p className="plain">A found clause shows its section, the sentence copied from your contract, and what it means for you.</p>
            </div>
            <div className="card reveal">
              <div className="card-top">
                <span className="muted small">When the AI slips</span>
                <span className="badge warn pop">! Not found word for word</span>
              </div>
              <h3>Flagged, not hidden</h3>
              <span className="ghost-line" style={{ width: "90%" }} />
              <span className="ghost-line" style={{ width: "66%" }} />
              <p className="plain">In this test the AI shortened two quotes with "…". Four Corners caught both and said to check the original.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="clauses" className="wrap clauses">
        <p className="kicker reveal">03 · What it looks for</p>
        <div className="two">
          <div className="reveal">
            <h3>Employment agreements</h3>
            <p className="muted list">{EMPLOYMENT.join(" · ")}</p>
          </div>
          <div className="reveal">
            <h3>NDAs</h3>
            <p className="muted list">{NDA.join(" · ")}</p>
          </div>
        </div>
      </section>

      <footer className="foot">
        <span className="foot-left">
          <Logo height={11} />
          FOUR CORNERS · AUTOMATED ANALYSIS, NOT LEGAL ADVICE
        </span>
        <span className="foot-right">
          <a href={GITHUB} target="_blank" rel="noreferrer">GITHUB</a>
          <span>BUILT BY IBRAHIM NAZER</span>
        </span>
      </footer>
    </main>
  );
}
