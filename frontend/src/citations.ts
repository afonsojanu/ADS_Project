import type { Dataset } from "./metadata";
import { safeLink } from "./metadata";

function escapeBib(value: string): string {
  return value
    .replaceAll("\\", "\\textbackslash{}")
    .replaceAll("{", "\\{")
    .replaceAll("}", "\\}")
    .replaceAll(/\s+/g, " ")
    .trim();
}

export function collectionBibtex(items: Dataset[]): string {
  return items
    .map((item, index) => {
      const source = item.sources[0];
      const identifier =
        `${source?.source ?? "dataset"}_${source?.external_id ?? item.id}`
          .replace(/[^a-zA-Z0-9_]/g, "_")
          .slice(0, 60);
      const authors = [
        ...new Set(item.sources.flatMap((record) => record.authors ?? [])),
      ];
      const url = item.sources
        .flatMap((record) => record.landing_urls ?? [])
        .map(safeLink)
        .find(Boolean);
      const fields: [string, string | null | undefined][] = [
        ["title", item.title ?? source?.title ?? "Dataset sem título"],
        ["author", authors.join(" and ")],
        ["doi", item.doi ?? source?.doi],
        ["version", item.version ?? source?.version],
        ["url", url],
      ];
      const content = fields
        .filter((entry): entry is [string, string] => !!entry[1])
        .map(([name, value]) => `  ${name} = {${escapeBib(value)}}`)
        .join(",\n");
      return `@misc{${identifier}_${index + 1},\n${content}\n}`;
    })
    .join("\n\n");
}
