import { useEffect, useRef, useState } from "react";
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
  const [remote, setRemote] = useState<{
    items: NonNullable<Source["relations"]>;
    complete: boolean;
    cached: boolean;
    attribution: string;
    warnings: string[];
    directions: {
      direction: string;
      total: number | null;
      returned: number;
      error: string | null;
    }[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    setRemote(null);
    setError(false);
    setBusy(false);
    return () => controller.current?.abort();
  }, [source.external_id, source.doi]);
  async function consult() {
    if (busy) return;
    setBusy(true);
    setError(false);
    const request = new AbortController();
    controller.current = request;
    try {
      const response = await fetch(
        `/api/relations/openaire?pid=${encodeURIComponent(source.doi || source.external_id)}`,
        {
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
        },
      );
      if (!response.ok) throw new Error("Unavailable");
      const result = await response.json();
      if (!request.signal.aborted) setRemote(result);
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  const relations = remote?.items ?? source.relations ?? [];
  return (
    <section
      className="scientific-relations"
      aria-label={t("Relações científicas · {0}", sourceName(source.source))}
    >
      <h4>{t("Relações científicas")}</h4>
      <p>
        {t(
          "Relações fornecidas pelas fontes. A direção é indicada quando a ligação chega a este dataset. Semelhança de títulos não cria uma relação.",
        )}
      </p>
      {source.source === "openaire" && (
        <div className="relation-consult">
          <p>
            {t(
              "Consulte ligações de entrada e de saída no OpenAIRE ScholeXplorer. A consulta é feita apenas ao carregar no botão e não altera os metadados guardados.",
            )}
          </p>
          <button type="button" onClick={consult} disabled={busy}>
            {busy
              ? t("A consultar relações…")
              : remote || error
                ? t("Consultar novamente no OpenAIRE")
                : t("Consultar relações no OpenAIRE")}
          </button>
          {error && (
            <p role="alert">
              {t(
                "Não foi possível consultar as relações. Os metadados guardados foram conservados; tente novamente.",
              )}
            </p>
          )}
          {remote && (
            <div aria-live="polite">
              <p>
                {remote.attribution}
                {remote.cached ? t(" · consulta em cache") : ""}
              </p>
              {remote.directions.map((d) => (
                <p key={d.direction}>
                  {d.direction === "incoming"
                    ? t("Ligações de entrada")
                    : t("Ligações de saída")}
                  :{" "}
                  {d.error
                    ? t("Fonte indisponível")
                    : t(
                        "{0} apresentadas de {1} indexadas",
                        d.returned,
                        d.total,
                      )}
                </p>
              ))}
              {remote.warnings.map((w) => (
                <p key={w} className="metadata-note">
                  {t(w)}
                </p>
              ))}
              {!remote.complete && (
                <p>
                  {t(
                    "Consulta parcial: os resultados apresentados não representam o grafo completo.",
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {!remote && source.relations_warning && (
        <p role="status" className="metadata-note">
          {t(source.relations_warning)}
        </p>
      )}
      {source.relations_supported === false && !remote ? (
        <p>
          {source.source === "openaire"
            ? t(
                "Os metadados guardados não incluem relações entre recursos para",
              )
            : t(
                "Esta integração não disponibiliza relações entre recursos para",
              )}{" "}
          {sourceName(source.source)}
          {t(". Isto não demonstra que o dataset não tem relações.")}
        </p>
      ) : !relations.length &&
        (source.relations_warning || (remote && !remote.complete)) ? (
        <p>
          {t(
            "Não é possível concluir se existem relações com os metadados recebidos.",
          )}
        </p>
      ) : !relations.length ? (
        <p>
          {remote
            ? t(
                "Sem relações indexadas para este identificador nas duas direções consultadas.",
              )
            : t(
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
                    {relation.direction === "incoming"
                      ? t("Recurso de origem: ")
                      : t("Destino: ")}
                    {relation.identifier}
                  </p>
                  {relation.source_identifier && relation.target_identifier && (
                    <p>
                      {t(
                        "Direção: {0} → {1}",
                        relation.source_identifier,
                        relation.target_identifier,
                      )}
                    </p>
                  )}
                  {relation.title && <p>{relation.title}</p>}
                  {relation.providers?.length ? (
                    <p>
                      {t(
                        "Fornecedores da ligação: {0}",
                        relation.providers.join(" · "),
                      )}
                    </p>
                  ) : null}
                  {relation.subtype && (
                    <p>{t("Subtipo declarado: {0}", relation.subtype)}</p>
                  )}
                  <p>
                    {t("Fonte: ")}
                    {remote ? (
                      "OpenAIRE ScholeXplorer"
                    ) : (
                      <>
                        {sourceName(source.source)} · {source.external_id}
                      </>
                    )}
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
