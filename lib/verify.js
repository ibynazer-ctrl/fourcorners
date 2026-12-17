// Quote verification, ported from the original Contract Clause Finder.
// Both the quote and the contract are cleaned the same way (curly quotes
// become straight, whitespace collapses, case is ignored), then we check
// that the quote really appears in the contract.

const CURLY = {
  "\u2018": "'", "\u2019": "'", "\u201a": "'", "\u201b": "'", "\u2032": "'",
  "\u201c": '"', "\u201d": '"', "\u201e": '"', "\u201f": '"', "\u2033": '"',
  "\u00ab": '"', "\u00bb": '"',
};

export function normalizeForMatch(text) {
  if (!text) return "";
  return String(text)
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u201c\u201d\u201e\u201f\u2033\u00ab\u00bb]/g, (c) => CURLY[c])
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function quoteAppears(quote, contract) {
  if (typeof quote !== "string" || !quote.trim()) return false;
  return normalizeForMatch(contract).includes(normalizeForMatch(quote));
}

export const CLAUSE_LABELS = {
  term_and_renewal: "Term and renewal",
  position_and_duties: "Position and duties",
  compensation: "Compensation",
  termination: "Termination",
  severance: "Severance",
  non_compete: "Non-compete",
  non_solicitation: "Non-solicitation",
  confidentiality: "Confidentiality",
  ip_assignment: "Intellectual property",
  change_in_control: "Change in control",
  garden_leave: "Garden leave",
  dispute_resolution: "Dispute resolution",
  governing_law: "Governing law",
  definition_of_confidential_info: "Definition of confidential information",
  exclusions: "Exclusions",
  permitted_use: "Permitted use",
  permitted_disclosure: "Permitted disclosure",
  legally_required_disclosure: "Legally required disclosure",
  term_and_survival: "Term and survival",
  return_or_destruction: "Return or destruction",
  remedies: "Remedies",
  residuals: "Residuals",
  standstill: "Standstill",
  non_solicitation_or_no_contact: "Non-solicitation or no-contact",
  clean_team: "Clean team",
  refused_information: "Refused information",
};

const DOC_LABELS = {
  employment_agreement: "Employment agreement",
  nda: "Non-disclosure agreement (NDA)",
  other: "Other contract",
};
const DIRECTION_LABELS = { mutual: "Mutual", one_way: "One-way", "one-way": "One-way", mixed: "Mixed" };

const str = (v) => (typeof v === "string" ? v.trim() : "");

export function clauseTitle(type) {
  const t = str(type);
  if (CLAUSE_LABELS[t]) return CLAUSE_LABELS[t];
  if (!t) return "Clause";
  const s = t.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const wasFound = (c) => (typeof c.found === "string" ? c.found.trim().toLowerCase() === "true" : c.found === true);

// Turn the model's JSON into exactly what the page shows, with every quote checked.
export function buildResult(raw, contractText) {
  const r = raw && typeof raw === "object" ? raw : {};
  if (str(r.error)) return { error: str(r.error) };

  const found = [];
  const missing = [];
  for (const c of Array.isArray(r.clauses) ? r.clauses : []) {
    if (!c || typeof c !== "object") continue;
    const title = clauseTitle(c.clause_type);
    if (!wasFound(c)) {
      missing.push(title);
      continue;
    }
    const quote = str(c.exact_quote);
    found.push({
      type: str(c.clause_type),
      title,
      section: str(c.section),
      quote,
      plain_english: str(c.plain_english),
      verified: quoteAppears(quote, contractText),
    });
  }

  const docType = str(r.document_type);
  const direction = str(r.direction).toLowerCase();
  return {
    document_type: DOC_LABELS[docType] || (docType ? docType : "Contract"),
    is_nda: docType === "nda",
    parties: (Array.isArray(r.parties) ? r.parties : []).map(str).filter(Boolean),
    direction: DIRECTION_LABELS[direction] || "",
    direction_explanation: str(r.direction_explanation),
    summary: str(r.summary),
    clauses: found,
    missing,
    verified_count: found.filter((c) => c.verified).length,
  };
}
