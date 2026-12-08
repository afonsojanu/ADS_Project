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
      for (const field of [
        "title",
        "description",
        "license",
        "access",
      ] as const)
        if (!current[field] && item[field]) current[field] = item[field];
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

  const items: Dataset[] = [...grouped.values()].map((item): Dataset => {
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
      if (known.length === 0) values[field] = item[field];
    }
    return { ...item, ...values, conflicts, possible_matches: [] };
  });

  const titleGroups = new Map<string, Set<Dataset>>();
  for (const item of items) {
    for (const rawTitle of [
      item.title,
      ...item.sources.map((source) => source.title),
    ]) {
      const title = rawTitle?.trim().toLocaleLowerCase();
      if (!title) continue;
      if (!titleGroups.has(title)) titleGroups.set(title, new Set());
      titleGroups.get(title)?.add(item);
    }
  }
  const matches = new Map<string, Set<string>>();
  for (const group of titleGroups.values()) {
    if (group.size > 1)
      for (const item of group) {
        if (!matches.has(item.id)) matches.set(item.id, new Set());
        for (const other of group)
          if (other.id !== item.id) matches.get(item.id)?.add(other.id);
      }
  }
  for (const item of items)
    item.possible_matches = [...(matches.get(item.id) ?? [])];

  return {
    items,
    sourceRecords: seenRecords.size,
    mergedRecords: seenRecords.size - items.length,
    possibleMatches: items.filter((item) => item.possible_matches.length > 0)
      .length,
  };
}
