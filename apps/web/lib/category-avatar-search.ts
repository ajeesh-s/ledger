/** Search and name-based suggestions over the icon and emoji catalogues. Pure functions. */

export interface Searchable {
  key: string;
  label: string;
  keywords: readonly string[];
}

const STOPWORDS = new Set(["and", "the", "of", "for", "my", "a", "an", "to", "in", "on", "at", "with", "other", "misc", "general"]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

// Per-entry token cache (catalogue entries are immutable).
const tokenCache = new WeakMap<object, { label: string[]; kw: string[] }>();
function entryTokens(e: Searchable) {
  let t = tokenCache.get(e);
  if (!t) {
    t = { label: tokenize(e.label), kw: e.keywords.flatMap((k) => tokenize(k)) };
    tokenCache.set(e, t);
  }
  return t;
}

/** How well one query token matches one word (0 = no match). */
function wordScore(token: string, word: string): number {
  if (word === token) return 4;
  if (word.startsWith(token)) return token.length >= 2 ? 3 : 0;
  // "shops" → "shop", "groceries" → "grocer…": the word is a stem of the token.
  if (word.length >= 4 && token.startsWith(word)) return 2;
  if (token.length >= 4 && word.includes(token)) return 1;
  return 0;
}

function tokenScore(token: string, e: Searchable): number {
  const { label, kw } = entryTokens(e);
  let best = 0;
  for (const w of label) best = Math.max(best, wordScore(token, w) * 1.5);
  for (const w of kw) best = Math.max(best, wordScore(token, w));
  return best;
}

/** Entries matching every query token, best first. Empty query → all entries. */
export function searchEntries<T extends Searchable>(entries: readonly T[], query: string): T[] {
  const tokens = tokenize(query);
  if (!tokens.length) return query.trim() ? [] : [...entries];
  const scored: { e: T; s: number; i: number }[] = [];
  entries.forEach((e, i) => {
    let total = 0;
    for (const t of tokens) {
      const s = tokenScore(t, e);
      if (!s) return;
      total += s;
    }
    scored.push({ e, s: total, i });
  });
  return scored.sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.e);
}

/** Entries matching any word of a category name ("Coffee & snacks" → coffee and snack icons), best first. */
export function suggestEntries<T extends Searchable>(entries: readonly T[], name: string, limit = 8): T[] {
  const tokens = tokenize(name);
  if (!tokens.length) return [];
  const scored: { e: T; s: number; i: number }[] = [];
  entries.forEach((e, i) => {
    let total = 0;
    for (const t of tokens) total += tokenScore(t, e);
    if (total >= 2) scored.push({ e, s: total, i });
  });
  return scored
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}
