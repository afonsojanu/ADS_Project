import { t } from "./i18n";
export interface Source {
  source: string;
  external_id: string;
  title: string | null;
  description: string | null;
  doi: string | null;
  access: string | null;
  landing_urls: string[];
  version?: string | null;
  license?: string | null;
  authors?: string[];
  subjects?: string[];
  relations_supported?: boolean;
  relations_warning?: string | null;
  relations?: {
    identifier: string;
    relation: string | null;
    scheme: string | null;
    resource_type: string | null;
    title?: string | null;
    direction?: "incoming" | "outgoing";
    source_identifier?: string;
    target_identifier?: string;
    providers?: string[];
    subtype?: string | null;
  }[];
  distributions?: {
    name?: string | null;
    format?: string | null;
    size_bytes?: number | null;
    checksum?: string | null;
    download_url?: string | null;
    access?: string | null;
  }[];
}
export interface Dataset {
  id: string;
  title: string | null;
  description: string | null;
  doi: string | null;
  version: string | null;
  license: string | null;
  access: string | null;
  conflicts: string[];
  possible_matches: string[];
  sources: Source[];
}
export function safeLink(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function plainText(value: string | null | undefined): string {
  if (!value) return t("Descrição não disponibilizada.");
  const parsed = new DOMParser().parseFromString(value, "text/html");
  parsed
    .querySelectorAll("script,style,noscript")
    .forEach((node) => node.remove());
  parsed
    .querySelectorAll("p,div,li,h1,h2,h3,h4,blockquote,tr")
    .forEach((node) => node.append("\n\n"));
  parsed.querySelectorAll("br").forEach((node) => node.replaceWith("\n"));
  return (parsed.body.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}
export function sourceName(source: string): string {
  return source === "openaire" ? "OpenAIRE" : "Zenodo";
}

export function doiLink(value: string | null): string | undefined {
  if (!value) return undefined;
  const urlForm = /^https?:\/\/(dx\.)?doi\.org\//i.test(value.trim());
  let doi = value
    .trim()
    .replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, "");
  if (urlForm) {
    try {
      doi = decodeURIComponent(doi);
    } catch {
      return undefined;
    }
  }
  if (!/^10\.\d{4,9}\/\S+$/.test(doi)) return undefined;
  const slash = doi.indexOf("/");
  return safeLink(
    `https://doi.org/${doi.slice(0, slash)}/${encodeURIComponent(doi.slice(slash + 1))}`,
  );
}
