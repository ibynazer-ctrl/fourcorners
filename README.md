# Four Corners

A web app that finds the key clauses in an NDA or employment agreement, quotes and explains each one in plain English, and checks every quote against the original document.

**Live site:** https://fourcorners-seven.vercel.app

The name comes from the *four corners rule*, under which a contract is interpreted by what is written inside it. Four Corners is the website version of my earlier [Contract Clause Finder](https://github.com/ibynazer-ctrl/contract-clause-finder).

## What it does

- **Document type and parties:** employment agreement or NDA, and who signed it
- **NDA direction:** mutual, one-way, or mixed, with a one-sentence explanation
- **Clause cards:** section number, exact quote and plain-English explanation for each of 26 clause types
- **Quote verification:** every quote is marked verified or not found word for word, with a total at the top
- **PDF or pasted text:** text-based PDFs up to 4 MB, or paste up to 300,000 characters

It explains what clauses say. It does not rate them, judge enforceability, or say whether to sign.

## How it works

1. The page sends the contract (or PDF) to a server route, `/api/analyze`.
2. PDFs are turned into text on the server with `unpdf`. Scanned PDFs with no text layer are caught and explained.
3. The text goes to Google's Gemini API with the same instructions as the original app (`lib/prompt.js`), asking for JSON.
4. `lib/verify.js` checks every quote against the contract. Curly quotes, extra spaces and capital letters are ignored, but any changed wording, including a "…", fails the check.
5. If Gemini is busy, it retries after 2, 4 and 8 seconds, then tries a lighter backup model.

The app does not store contracts, but it sends their text to Google's Gemini API, so avoid uploading confidential documents. A simple daily limit per visitor keeps API costs down.

## Tech

Next.js (App Router) · React · Gemini API · unpdf · Vercel. Self-hosted fonts, CSS scroll-driven animations, and reduced-motion support.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # unit tests
```

## Deploy

Import the repo into Vercel, choose the Next.js preset, and add one environment variable: `GEMINI_API_KEY`.

## Author

Ibrahim Nazer, Indiana University Bloomington

*Automated analysis, not legal advice.*
