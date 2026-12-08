import type { Source } from "./metadata";

export type PreparationEligibility = {
  status: "ready" | "review" | "blocked";
  reason: string;
};

export function preparationEligibility(
  source: Source,
  file: NonNullable<Source["distributions"]>[number],
  limit: number,
): PreparationEligibility {
  if (source.source !== "zenodo")
    return {
      status: "blocked",
      reason:
        "Esta fonte não permite importação direta. Consulte a origem e, se autorizado, importe um CSV ou TSV na Preparação.",
    };
  if (
    source.access !== "open" ||
    file.access === "closed" ||
    file.access === "restricted"
  )
    return {
      status: "blocked",
      reason: "O acesso público não está confirmado para este ficheiro.",
    };
  if (!file.name?.toLowerCase().match(/\.(csv|tsv)$/))
    return {
      status: "blocked",
      reason: "A preparação atual aceita ficheiros CSV e TSV.",
    };
  if (!file.download_url)
    return {
      status: "blocked",
      reason:
        "A fonte não disponibilizou uma ligação pública de ficheiro para importação.",
    };
  if (file.size_bytes != null && file.size_bytes > limit)
    return {
      status: "blocked",
      reason: "Este ficheiro excede o limite de importação desta instalação.",
    };
  if (file.size_bytes == null)
    return {
      status: "review",
      reason:
        "Tamanho não declarado. O limite será confirmado durante a importação.",
    };
  return {
    status: "ready",
    reason:
      "Ficheiro publicamente acessível dentro do limite declarado. Confirme os direitos de reutilização antes de importar.",
  };
}
