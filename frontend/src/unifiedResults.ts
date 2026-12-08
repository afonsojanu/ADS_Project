import type { Dataset, Source } from "./metadata";

export interface LoadedPage {
  page: number;
  items: Dataset[];
}

export interface UnifiedResults {
  items: Dataset[];
  sourceRecords: number;
  mergedRecords: number;
  possibleMatches: number;
}

const sourceKey = (source: Source) => `${source.source}:${source.external_id}`;

export function unifyLoadedPages(pages: LoadedPage[]): UnifiedResults {
  const grouped = new Map<string, Dataset>();
  const seenRecords = new Set<string>();

  for (const page of [...pages].sort((a, b) => a.page - b.page)) {
    for (const item of page.items) {
      const current = grouped.get(item.id);
      if (!current) {
        grouped.set(item.id, { ...item, sources: [...item.sources] });
        for (const source of item.sources)
          seenRecords.add(`${item.id}:${sourceKey(source)}`);
        continue;
      }
      for (const source of item.sources) {
        if (
          !current.sources.some(
            (existing) => sourceKey(existing) === sourceKey(source),
          )
        ) {
          current.sources.push(source);
          seenRecords.add(`${item.id}:${sourceKey(source)}`);
        }
      }
    }
  }

  const items = [...grouped.values()].map((item) => {
    const conflicts: string[] = [];
    const values: Record<
      "title" | "description" | "license" | "access",
      string | null
    > = {
      title: null,
      description: null,
      license: null,
      access: null,
    };
    for (const field of Object.keys(values) as (keyof typeof values)[]) {
      const known = [
        ...new Set(item.sources.map((source) => source[field]).filter(Boolean)),
      ];
      if (known.length === 1) values[field] = known[0] ?? null;
      if (known.length > 1) conflicts.push(field);
    }
    return { ...item, ...values, conflicts, possible_matches: [] };
  });

  const titleGroups = new Map<string, Dataset[]>();
  for (const item of items) {
    const title = item.sources
      .find((source) => source.title)
      ?.title?.trim()
      .toLocaleLowerCase();
    if (title)
      titleGroups.set(title, [...(titleGroups.get(title) ?? []), item]);
  }
  for (const group of titleGroups.values()) {
    if (group.length > 1)
      for (const item of group)
        item.possible_matches = group
          .filter((other) => other.id !== item.id)
          .map((other) => other.id);
  }

  return {
    items,
    sourceRecords: seenRecords.size,
    mergedRecords: seenRecords.size - items.length,
    possibleMatches: items.filter((item) => item.possible_matches.length > 0)
      .length,
  };
}
