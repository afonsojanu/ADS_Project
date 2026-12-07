import type { Source } from "./metadata";

export function metadataPreparationPlan(
  source: Source,
  file: NonNullable<Source["distributions"]>[number],
  limit: number,
  researchContext?: { collectionId: string; datasetId: string },
) {
  return {
    kind: "metadata_only_preparation_plan",
    version: 1,
    created_at: new Date().toISOString(),
    scope:
      "Plano descritivo baseado apenas nos metadados. O ficheiro não foi descarregado nem analisado.",
    source: {
      name: source.source,
      record_id: source.external_id,
      title: source.title,
      doi: source.doi,
      version: source.version ?? null,
      license: source.license ?? null,
      access: source.access,
      landing_urls: source.landing_urls,
    },
    file: {
      name: file.name ?? null,
      format: file.format ?? null,
      declared_size_bytes: file.size_bytes ?? null,
      declared_checksum: file.checksum ?? null,
    },
    research_context: researchContext
      ? {
          collection_id: researchContext.collectionId,
          dataset_id: researchContext.datasetId,
        }
      : null,
    local_limit_bytes: limit,
    next_steps: [
      "Confirmar a licença e as condições de acesso na origem.",
      "Obter autorização e escolher um ambiente com capacidade para o volume de dados.",
      "Inspecionar tipos, valores em falta, duplicados e possíveis enviesamentos no conteúdo real.",
      "Definir a tarefa e a estratégia de divisão antes de transformar os dados.",
      "Registar operações, versões, parâmetros e verificações de integridade.",
    ],
    warning:
      "Nenhuma recomendação de transformação ou adequação científica foi validada sobre o conteúdo.",
  };
}
