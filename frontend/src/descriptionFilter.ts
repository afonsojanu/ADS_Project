import type { Dataset } from "./metadata";
import { plainText } from "./metadata";

export type FilterMode = "all" | "any";
export interface DescriptionRefinement {
  query: string;
  mode: FilterMode;
  visible_ids: string[];
}
export interface TextRange {
  start: number;
  end: number;
}

function foldWithPositions(value: string) {
  let folded = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let offset = 0;
  for (const character of value) {
    const end = offset + character.length;
    for (const part of character.normalize("NFD")) {
      if (/\p{M}/u.test(part)) {
        if (ends.length) ends[ends.length - 1] = end;
      } else if (!/\p{Cf}/u.test(part)) {
        const simple = part.toLocaleLowerCase("en-US");
        for (const unit of simple) {
          folded += unit;
          for (let index = 0; index < unit.length; index += 1) {
            starts.push(offset);
            ends.push(end);
          }
        }
      }
    }
    offset = end;
  }
  return { folded, starts, ends };
}

export function parseDescriptionQuery(query: string): string[] {
  const terms: string[] = [];
  for (const match of query.matchAll(/"([^"]*)"|“([^”]*)”|([^\s]+)/gu)) {
    const term = foldWithPositions(match[1] ?? match[2] ?? match[3])
      .folded.replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (term) terms.push(term);
  }
  return terms;
}

function wordStart(text: string, index: number) {
  return index === 0 || !/[\p{L}\p{N}]/u.test(text[index - 1]);
}

export function descriptionRanges(
  description: string,
  query: string,
  mode: FilterMode,
): TextRange[] {
  const terms = parseDescriptionQuery(query);
  if (!terms.length) return [];
  const { folded, starts, ends } = foldWithPositions(description);
  const normalized = folded.replace(/[-_]/g, " ");
  const found: TextRange[] = [];
  let matchedTerms = 0;
  for (const term of terms) {
    let position = 0;
    let matched = false;
    while ((position = normalized.indexOf(term, position)) !== -1) {
      if (wordStart(normalized, position)) {
        matched = true;
        found.push({
          start: starts[position],
          end: ends[position + term.length - 1],
        });
      }
      position += Math.max(term.length, 1);
    }
    if (matched) matchedTerms += 1;
  }
  if (mode === "all" && matchedTerms !== terms.length) return [];
  if (mode === "any" && matchedTerms === 0) return [];
  return found.sort((a, b) => a.start - b.start);
}

export function datasetDescription(item: Dataset): string | null {
  const raw =
    item.description ??
    item.sources.find((source) => source.description)?.description;
  return raw ? plainText(raw) : null;
}

export function matchesDescription(
  item: Dataset,
  query: string,
  mode: FilterMode,
) {
  if (!parseDescriptionQuery(query).length) return true;
  const description = datasetDescription(item);
  return description
    ? descriptionRanges(description, query, mode).length > 0
    : false;
}

export function descriptionExcerpt(
  description: string,
  ranges: TextRange[],
  size = 320,
) {
  const first = ranges[0]?.start ?? 0;
  const start = Math.max(0, first - Math.floor(size / 3));
  const end = Math.min(description.length, start + size);
  const parts: { text: string; highlighted: boolean }[] = [];
  let cursor = start;
  for (const range of ranges) {
    if (range.end <= start || range.start >= end) continue;
    const from = Math.max(range.start, cursor);
    if (from > cursor)
      parts.push({ text: description.slice(cursor, from), highlighted: false });
    const to = Math.min(range.end, end);
    if (to > from)
      parts.push({ text: description.slice(from, to), highlighted: true });
    cursor = Math.max(cursor, to);
  }
  if (cursor < end)
    parts.push({ text: description.slice(cursor, end), highlighted: false });
  return { leading: start > 0, trailing: end < description.length, parts };
}
