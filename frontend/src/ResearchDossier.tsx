import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { collectionRequest } from "./Collections";
import { getLocale, t, useLanguage } from "./i18n";
import { sourceName } from "./metadata";

interface Dossier {
  generated_at: string;
  scope: string;
  collection: {
    id: string;
    name: string;
    objective: string | null;
    created_at: string;
    updated_at: string;
  };
  searches: {
    id: string;
    created_at: string;
    snapshot: {
      criteria: {
        q: string;
        source: string;
        page: number;
        [key: string]: unknown;
      };
      complete: boolean;
      returned_count: number;
      sources: { source: string; error: string | null }[];
    };
  }[];
  references: {
    id: string;
    title: string | null;
    doi: string | null;
    version: string | null;
    sources: {
      source: string;
      external_id: string;
      license: string | null;
      access: string | null;
      landing_urls: string[];
    }[];
    decision: {
      decision: "candidate" | "review" | "excluded";
      decision_reason: string | null;
      note: string | null;
      tags: string[];
    };
  }[];
  preparations: {
    id: string;
    created_at: string;
    status: string;
    filename: string | null;
    origin: string | null;
    sha256: string | null;
    doi: string | null;
    license: string | null;
    row_count: number | null;
    column_count: number | null;
    cleaning_revision: number | null;
    split_revision: number | null;
  }[];
}

const decisions = {
  candidate: "Candidato",
  review: "Por avaliar",
  excluded: "Excluído",
} as const;

const filterLabels: Record<string, string> = {
  source: "Fonte",
  subject: "Assunto",
  license: "Licença",
  access: "Acesso",
  format: "Formato",
  sort: "Ordenação",
  page_size: "Resultados por página",
};

function searchFilters(
  criteria: Dossier["searches"][number]["snapshot"]["criteria"],
) {
  return Object.entries(criteria)
    .filter(
      ([key, value]) =>
        key !== "q" && key !== "page" && value !== "" && value !== null,
    )
    .map(([key, value]) => {
      const display =
        key === "source"
          ? value === "all"
            ? t("OpenAIRE e Zenodo")
            : sourceName(String(value))
          : key === "access" || key === "sort"
            ? t(String(value))
            : String(value);
      return `${t(filterLabels[key] ?? key)}: ${display}`;
    })
    .join(" · ");
}

function saveText(dossier: Dossier) {
  const lines = [
    dossier.collection.name,
    `${t("Objetivo do estudo")}: ${dossier.collection.objective || t("Por documentar")}`,
    `${t("Gerado em")}: ${new Date(dossier.generated_at).toLocaleString(getLocale())}`,
    "",
    t(
      "As pesquisas guardadas contêm apenas o índice da página devolvida. Este dossiê não contém ficheiros dos datasets.",
    ),
    "",
    `${t("Pesquisas guardadas")} (${dossier.searches.length})`,
    ...dossier.searches.flatMap((search) => [
      `${new Date(search.created_at).toLocaleString(getLocale())} | ${search.snapshot.criteria.q} | ${t("Página")} ${search.snapshot.criteria.page}`,
      `${t("Filtros aplicados")}: ${searchFilters(search.snapshot.criteria) || t("Nenhum")}`,
      `${t("Resultados no índice")}: ${search.snapshot.returned_count} | ${t("Estado")}: ${search.snapshot.complete ? t("Completa") : t("Parcial")}`,
    ]),
    "",
    `${t("Referências selecionadas")} (${dossier.references.length})`,
    ...dossier.references.flatMap((item) => [
      item.title || t("Título não disponibilizado"),
      `${t("Decisão")}: ${t(decisions[item.decision.decision])} | DOI: ${item.doi || t("Não indicado")}`,
      `${t("Versão")}: ${item.version || t("Não indicada")}`,
      ...item.sources.map(
        (source) =>
          `${t("Fonte")}: ${sourceName(source.source)} ${source.external_id} | ${t("Licença")}: ${source.license || t("Não indicada")} | ${t("Acesso")}: ${source.access || t("Não indicado")}${source.landing_urls[0] ? ` | ${source.landing_urls[0]}` : ""}`,
      ),
      `${t("Fundamento")}: ${item.decision.decision_reason || t("Por documentar")}`,
      `${t("Notas")}: ${item.decision.note || t("Sem notas")}`,
      "",
    ]),
    `${t("Preparações associadas")} (${dossier.preparations.length})`,
    ...dossier.preparations.map(
      (preparation) =>
        `${preparation.filename || t("Ficheiro sem nome")} | ${preparation.status} | ${preparation.row_count ?? "?"} ${t("linhas")} | SHA-256: ${preparation.sha256 || t("Não disponível")}`,
    ),
  ];
  const url = URL.createObjectURL(
    new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "ads-dossie-investigacao.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ResearchDossier({
  collectionId,
}: {
  collectionId: string;
}) {
  useLanguage();
  const [data, setData] = useState<Dossier | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    setBusy(true);
    collectionRequest<Dossier>(
      `/api/collections/${collectionId}/dossier`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(t("Não foi possível carregar o dossiê."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [collectionId, revision]);

  return (
    <section
      className="research-dossier"
      aria-labelledby="research-dossier-title"
    >
      <header className="research-dossier-heading">
        <div>
          <p>{t("Registo de investigação")}</p>
          <h3 id="research-dossier-title">
            {data?.collection.name ?? t("Dossiê da coleção")}
          </h3>
          <span>
            {data?.collection.objective ||
              t("Adicione o objetivo do estudo na gestão da coleção.")}
          </span>
        </div>
        <div className="research-dossier-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => setRevision((value) => value + 1)}
          >
            <RefreshCw size={16} aria-hidden="true" /> {t("Atualizar vista")}
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => data && saveText(data)}
          >
            <Download size={16} aria-hidden="true" /> {t("Exportar dossiê")}
          </button>
        </div>
      </header>
      {busy && <p role="status">{t("A reunir o dossiê…")}</p>}
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <p className="research-dossier-scope">
            {t(
              "As pesquisas guardadas contêm apenas o índice da página devolvida. Este dossiê não contém ficheiros dos datasets.",
            )}
          </p>
          <div className="research-dossier-timeline">
            <section>
              <h4>
                {t("Pesquisas guardadas")} <span>{data.searches.length}</span>
              </h4>
              {data.searches.length ? (
                <ol>
                  {data.searches.map((search) => (
                    <li key={search.id}>
                      <strong>{search.snapshot.criteria.q}</strong>
                      <span>
                        {new Date(search.created_at).toLocaleString(
                          getLocale(),
                        )}{" "}
                        · {t("Página")} {search.snapshot.criteria.page} ·{" "}
                        {search.snapshot.returned_count}{" "}
                        {t("resultados no índice")}
                      </span>
                      <small>{searchFilters(search.snapshot.criteria)}</small>
                      <small>
                        {search.snapshot.complete
                          ? t("Todas as fontes responderam")
                          : t(
                              "Consulta parcial; verifique o estado no histórico",
                            )}
                      </small>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{t("Ainda não guardou pesquisas nesta coleção.")}</p>
              )}
            </section>
            <section>
              <h4>
                {t("Referências selecionadas")}{" "}
                <span>{data.references.length}</span>
              </h4>
              {data.references.length ? (
                <ol>
                  {data.references.map((item) => (
                    <li key={item.id}>
                      <strong>
                        {item.title || t("Título não disponibilizado")}
                      </strong>
                      <span>
                        {t(decisions[item.decision.decision])} ·{" "}
                        {item.sources
                          .map((source) => sourceName(source.source))
                          .join(" / ")}
                      </span>
                      <small>
                        {item.decision.decision_reason ||
                          t("Fundamento por documentar")}
                      </small>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{t("Ainda não guardou referências nesta coleção.")}</p>
              )}
            </section>
            <section>
              <h4>
                {t("Preparações associadas")}{" "}
                <span>{data.preparations.length}</span>
              </h4>
              {data.preparations.length ? (
                <ol>
                  {data.preparations.map((preparation) => (
                    <li key={preparation.id}>
                      <strong>
                        {preparation.filename || t("Ficheiro sem nome")}
                      </strong>
                      <span>
                        {preparation.status} · {preparation.row_count ?? "?"}{" "}
                        {t("linhas")}
                      </span>
                      <small>
                        {t("Origem")}: {preparation.origin || t("Não indicada")}
                      </small>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>
                  {t(
                    "Uma preparação iniciada a partir de uma referência guardada aparecerá aqui.",
                  )}
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </section>
  );
}
