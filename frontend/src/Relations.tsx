import { t, useLanguage } from "./i18n";
import { type Source, doiLink, safeLink, sourceName } from "./metadata";
const names: Record<string, string> = {
  isIdenticalTo: "É idêntico a",
  isVersionOf: "É uma versão de",
  hasVersion: "Tem uma versão",
  isDerivedFrom: "Deriva de",
  isSourceOf: "É fonte de",
  cites: "Cita",
  isCitedBy: "É citado por",
  isSupplementTo: "É suplemento de",
  isSupplementedBy: "Tem suplemento",
  isPartOf: "Faz parte de",
  hasPart: "Inclui",
  isReferencedBy: "É referido por",
  references: "Refere",
  isNewVersionOf: "É uma nova versão de",
  isPreviousVersionOf: "É uma versão anterior de",
  isDocumentedBy: "É documentado por",
  documents: "Documenta",
};
export default function Relations({ source }: { source: Source }) {
  useLanguage();
  const relations = source.relations ?? [];
  return (
    <section
      className="scientific-relations"
      aria-label={t("Relações científicas · {0}", sourceName(source.source))}
    >
      <h4>{t("Relações científicas")}</h4>
      <p>
        {t(
          "Relações declaradas pela fonte, na direção deste registo para o recurso indicado. Semelhança de títulos não cria uma relação.",
        )}
      </p>
      {source.relations_warning && (
        <p role="status" className="metadata-note">
          {t(source.relations_warning)}
        </p>
      )}
      {source.relations_supported === false ? (
        <p>
          {t("Esta integração não disponibiliza relações entre recursos para")}{" "}
          {sourceName(source.source)}
          {t(". Isto não demonstra que o dataset não tem relações.")}
        </p>
      ) : !relations.length && source.relations_warning ? (
        <p>
          {t(
            "Não é possível concluir se existem relações com os metadados recebidos.",
          )}
        </p>
      ) : !relations.length ? (
        <p>
          {t(
            "Sem relações declaradas nos metadados disponibilizados por esta fonte.",
          )}
        </p>
      ) : (
        <>
          <p className="filter-note">
            {t(
              "As ligações abrem referências externas; a existência e disponibilidade do destino não foram verificadas pela aplicação.",
            )}
          </p>
          <ul className="distribution-list">
            {relations.map((relation, index) => {
              const url =
                relation.scheme?.toLowerCase() === "doi"
                  ? doiLink(relation.identifier)
                  : safeLink(relation.identifier);
              return (
                <li
                  key={`${relation.relation}:${relation.identifier}:${index}`}
                >
                  <strong>
                    {relation.relation
                      ? (t(names[relation.relation]) ?? relation.relation)
                      : t("Tipo de relação não disponibilizado")}
                  </strong>
                  {relation.relation && (
                    <p>
                      {t("Tipo declarado: ")}
                      {relation.relation}
                    </p>
                  )}
                  <p>
                    {t("Destino: ")}
                    {relation.identifier}
                  </p>
                  <p>
                    {t("Fonte: ")}
                    {sourceName(source.source)} · {source.external_id}
                  </p>
                  <p>
                    {t("Esquema: ")}
                    {relation.scheme ?? t("não disponibilizado")}
                    {t(" · tipo de recurso:")}{" "}
                    {relation.resource_type ?? t("não disponibilizado")}
                  </p>
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer">
                      {t("Abrir referência externa")}
                      <span className="sr-only">
                        : {relation.identifier}
                        {t(" (nova janela)")}
                      </span>
                    </a>
                  ) : (
                    <p>
                      {t(
                        "Referência sem ligação HTTP/HTTPS resolúvel. O identificador foi conservado para consulta manual.",
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
