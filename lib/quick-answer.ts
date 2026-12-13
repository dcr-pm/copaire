/**
 * Quick answer: "did anyone pack the inhaler?" A plain word search over what was logged.
 * No AI. Pure functions, no dependencies.
 */

export type Searchable = {
  /** Item name, note, kind of care and children's names, joined. */
  text: string;
  doneAt: Date;
};

/** Words that carry no meaning for the search. */
const STOP = new Set(
  (
    "a an and any anyone anybody at be been by can could did do does done for from get got had has have " +
    "he her him his i if in into is it its last me my of on or our she so some someone somebody that the " +
    "their them then there they this to today up was we were what when where which who whom why will with " +
    "yes yesterday you your ever already yet"
  ).split(" "),
);

function stem(word: string): string {
  return word
    .replace(/'s$/, "")
    .replace(/(ing|ed|es|s)$/, "")
    .slice(0, 12);
}

/** The meaningful words in a question, as stems. */
export function queryTerms(query: string): string[] {
  const words = query
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
  return [...new Set(words.map(stem).filter((w) => w.length > 1))].slice(0, 8);
}

function textStems(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9']+/)
    .filter(Boolean)
    .map(stem);
}

/** How many of the terms an entry matches. A term matches the start of any word. */
export function matchScore(terms: string[], text: string): number {
  const words = textStems(text);
  return terms.filter((t) => words.some((w) => w.startsWith(t) || (w.length >= 3 && t.startsWith(w)))).length;
}

/**
 * The entries that best answer the question: most matched words first, then newest.
 * Returns nothing for a question with no meaningful words.
 */
export function quickAnswer<T extends Searchable>(query: string, entries: T[], limit = 5): T[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  return entries
    .map((e) => ({ e, score: matchScore(terms, e.text) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.e.doneAt.getTime() - a.e.doneAt.getTime())
    .slice(0, limit)
    .map((x) => x.e);
}

/** Cleans what was typed into the box. */
export function parseQuery(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, 100) : "";
}
