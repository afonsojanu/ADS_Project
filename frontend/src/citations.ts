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
    .flatMap((item, index) =>
      (item.sources.length ? item.sources : [null]).map(
        (source, sourceIndex) => {
          const identifier =
            `${source?.source ?? "dataset"}_${source?.external_id ?? item.id}`
              .replace(/[^a-zA-Z0-9_]/g, "_")
              .slice(0, 60);
          const authors = source?.authors ?? [];
          const url = (source?.landing_urls ?? []).map(safeLink).find(Boolean);
          const fields: [string, string | null | undefined][] = [
            [
              "title",
              source?.title ??
                (source ? null : item.title) ??
                "Dataset sem título",
            ],
            ["author", authors.join(" and ")],
            ["doi", source?.doi ?? (source ? null : item.doi)],
            ["version", source?.version ?? (source ? null : item.version)],
            ["url", url],
            ["note", source ? `Metadata source: ${source.source}` : null],
          ];
          const content = fields
            .filter((entry): entry is [string, string] => !!entry[1])
            .map(([name, value]) => `  ${name} = {${escapeBib(value)}}`)
            .join(",\n");
          return `@misc{${identifier}_${index + 1}_${sourceIndex + 1},\n${content}\n}`;
        },
      ),
    )
    .join("\n\n");
}
