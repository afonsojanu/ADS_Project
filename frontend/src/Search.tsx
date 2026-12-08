import { t, useLanguage, getLocale, languageName } from "./i18n";
import { useEffect, useMemo, useState } from "react";
import { type Dataset, safeLink, sourceName } from "./metadata";
import ResultTable from "./ResultTable";
import { unifyLoadedPages, type LoadedPage } from "./unifiedResults";
import ResearchShortlist from "./ResearchShortlist";
import DatasetDetail from "./DatasetDetail";
import { SaveSearch } from "./SearchHistory";
import { SaveDataset, useCollections } from "./Collections";
import {
  datasetDescription,
  descriptionExcerpt,
  descriptionRanges,
  matchesDescription,
  parseDescriptionQuery,
  type FilterMode,
} from "./descriptionFilter";
import {
  ArrowRight,
  Search as SearchIcon,
  Database,
  FileText,
} from "lucide-react";

interface SourceStatus {
  source: string;
  total: number | null;
  total_relation: string | null;
  has_next: boolean;
  cached: boolean;
  stale?: boolean;
  fetched_at?: number | null;
  error: string | null;
  retry_after_seconds?: number | null;
}
interface SearchResult {
  history_token?: string | null;
  items: Dataset[];
  sources: SourceStatus[];
  complete: boolean;
  returned_count: number;
}
interface SearchPlan {
  query: string;
  alternatives: string[];
  subject: string;
  access: string;
  sort: string;
  model: string;
}

const searchIdentity = (value: {
  q: string;
  source: string;
  page_size?: number;
  filters: Record<string, string>;
}) =>
  JSON.stringify([value.q, value.source, value.page_size ?? 12, value.filters]);

export default function Search() {
  useLanguage();
  const collections = useCollections();
  const emptyFilters = {
    subject: "",
    license: "",
    access: "",
    format: "",
    sort: "relevance",
  };
  const [filters, setFilters] = useState(emptyFilters);
  const [query, setQuery] = useState("");
  const [researchGoal, setResearchGoal] = useState("");
  const [plan, setPlan] = useState<SearchPlan | null>(null);
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState("");
  const [source, setSource] = useState("all");
  const [request, setRequest] = useState<{
    q: string;
    source: string;
    page: number;
    page_size?: number;
    filters: typeof emptyFilters;
  } | null>(null);
  const [completedRequest, setCompletedRequest] =
    useState<typeof request>(null);
  const [failedSources, setFailedSources] = useState<SourceStatus[]>([]);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loadedIndex, setLoadedIndex] = useState<{
    identity: string;
    pages: LoadedPage[];
  } | null>(null);
  const [resultScope, setResultScope] = useState<"loaded" | "page">("loaded");
  const [view, setView] = useState<"list" | "table">(() =>
    matchMedia("(max-width: 700px)").matches ? "list" : "table",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<Dataset | null>(null);
  const [descriptionQuery, setDescriptionQuery] = useState("");
  const [descriptionMode, setDescriptionMode] = useState<FilterMode>("all");
  const [pageSize, setPageSize] = useState(12);
  useEffect(() => {
    if (!collections.replay) return;
    const {
      q,
      source,
      page,
      page_size,
      subject,
      license,
      access,
      format,
      sort,
      refinement,
    } = collections.replay;
    const restored = { subject, license, access, format, sort };
    setQuery(q);
    setSource(source);
    setFilters(restored);
    setPageSize(page_size);
    setDescriptionQuery(refinement?.query ?? "");
    setDescriptionMode(refinement?.mode ?? "all");
    setRequest({ q, source, page, page_size, filters: restored });
    collections.setReplay(null);
  }, [collections.replay]);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setError("");
    setFailedSources([]);
    setSelected(null);
    const params = new URLSearchParams({
      q: request.q,
      source: request.source,
      page: String(request.page),
      page_size: String(request.page_size ?? 12),
      ...request.filters,
    });
    fetch(`/api/datasets?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          if (response.status === 503) {
            const failure = await response.json().catch(() => null);
            if (!disposed && Array.isArray(failure?.sources))
              setFailedSources(failure.sources);
          }
          throw new Error(
            response.status === 503
              ? t(
                  "As fontes selecionadas estão indisponíveis. Tente novamente mais tarde.",
                )
              : t("Não foi possível concluir a pesquisa. Tente novamente."),
          );
        }
        return response.json() as Promise<SearchResult>;
      })
      .then((data) => {
        if (!disposed && !controller.signal.aborted) {
          setResult(data);
          setCompletedRequest(request);
          const identity = searchIdentity(request);
          setLoadedIndex((current) => ({
            identity,
            pages: [
              ...(current?.identity === identity
                ? current.pages.filter((page) => page.page !== request.page)
                : []),
              { page: request.page, items: data.items },
            ]
              .sort((a, b) => a.page - b.page)
              .slice(-20),
          }));
        }
      })
      .catch((reason) => {
        if (!disposed)
          setError(
            controller.signal.aborted
              ? t("A pesquisa demorou demasiado. Tente novamente.")
              : reason instanceof Error
                ? reason.message
                : t("Não foi possível concluir a pesquisa."),
          );
      })
      .finally(() => {
        clearTimeout(timer);
        if (!disposed) setLoading(false);
      });
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [request, retry]);
  const changed =
    request &&
    (query.trim() !== request.q ||
      source !== request.source ||
      pageSize !== (request.page_size ?? 12) ||
      JSON.stringify(filters) !== JSON.stringify(request.filters));
  const localTerms = parseDescriptionQuery(descriptionQuery);
  const filterActive = localTerms.length > 0;
  const unified = useMemo(
    () =>
      loadedIndex &&
      completedRequest &&
      loadedIndex.identity === searchIdentity(completedRequest)
        ? unifyLoadedPages(loadedIndex.pages)
        : null,
    [loadedIndex, completedRequest],
  );
  const displayedItems =
    resultScope === "loaded"
      ? (unified?.items ?? result?.items ?? [])
      : (result?.items ?? []);
  const visibleItems = useMemo(
    () =>
      displayedItems.filter((item) =>
        matchesDescription(item, descriptionQuery, descriptionMode),
      ),
    [displayedItems, descriptionQuery, descriptionMode],
  );
  const withoutDescription = displayedItems.filter(
    (item) => !datasetDescription(item),
  ).length;
  const refinement = filterActive
    ? {
        query: descriptionQuery.trim(),
        mode: descriptionMode,
        visible_ids: (result?.items ?? [])
          .filter((item) =>
            matchesDescription(item, descriptionQuery, descriptionMode),
          )
          .map((item) => item.id),
      }
    : undefined;
  async function suggestSearch() {
    setPlanning(true);
    setPlanError("");
    setPlan(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 95000);
    try {
      const response = await fetch("/api/ai/search-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ADS-Request": "1" },
        body: JSON.stringify({
          goal: researchGoal.trim(),
          language: languageName(),
        }),
        signal: controller.signal,
      });
      if (!response.ok)
        throw new Error(
          t(
            "Não foi possível gerar uma sugestão local. Confirme se o Ollama está ativo e tente novamente.",
          ),
        );
      setPlan((await response.json()) as SearchPlan);
    } catch {
      setPlanError(
        t(
          "Não foi possível gerar uma sugestão local. Confirme se o Ollama está ativo e tente novamente.",
        ),
      );
    } finally {
      clearTimeout(timer);
      setPlanning(false);
    }
  }
  return (
    <section className="workspace" id="pesquisa" aria-labelledby="search-title">
      <p className="eyebrow">{t("DESCOBERTA DE DATASETS")}</p>
      <h2 id="search-title">{t("Pesquisa federada")}</h2>
      {!request && (
        <div className="search-suggestions">
          <span>{t("Um ponto de partida")}</span>
          {["climate", "biodiversity", "transport"].map((term) => (
            <button
              type="button"
              key={term}
              onClick={() => {
                setQuery(term);
                setLoadedIndex(null);
                setRequest({
                  q: term,
                  source,
                  page: 1,
                  page_size: pageSize,
                  filters: { ...filters },
                });
                setDescriptionQuery("");
              }}
            >
              {term} ↗
            </button>
          ))}
        </div>
      )}
      <details className="search-assistant">
        <summary className="search-assistant-intro">
          <span>
            <small className="eyebrow">
              {t("Assistência local · opcional")}
            </small>
            <strong>{t("Comece pelo objetivo de investigação.")}</strong>
          </span>
          <span>{t("Sugerir termos com Ollama")}</span>
        </summary>
        <p className="search-assistant-description">
          {t(
            "Descreva o que procura. O modelo local sugere termos e filtros; pode revê-los antes de pesquisar as fontes.",
          )}
        </p>
        <label htmlFor="research-goal">{t("Objetivo da pesquisa")}</label>
        <div className="search-assistant-input">
          <textarea
            id="research-goal"
            value={researchGoal}
            minLength={10}
            maxLength={500}
            onChange={(event) => setResearchGoal(event.target.value)}
            placeholder={t(
              "Ex.: Encontrar dados abertos sobre temperatura e precipitação em Portugal para estudar alterações climáticas.",
            )}
          />
          <button
            type="button"
            disabled={planning || researchGoal.trim().length < 10}
            onClick={suggestSearch}
          >
            {planning ? t("A preparar sugestão…") : t("Sugerir pesquisa")}
          </button>
        </div>
        {planError && (
          <p role="alert" className="action-error">
            {planError}
          </p>
        )}
        {plan && (
          <div className="search-plan" role="status">
            <div>
              <strong>{t("Proposta de pesquisa")}</strong>
              <span>{t("Gerada localmente · confirme os critérios")}</span>
            </div>
            <p>
              <b>{t("Termos")}</b> {plan.query}
            </p>
            {plan.alternatives.length > 0 && (
              <p>
                <b>{t("Alternativas")}</b> {plan.alternatives.join(" · ")}
              </p>
            )}
            <p>
              <b>{t("Filtros sugeridos")}</b>{" "}
              {[
                plan.subject && `${t("tema")}: ${plan.subject}`,
                plan.access && `${t("acesso")}: ${plan.access}`,
                plan.sort !== "relevance" && `${t("ordenação")}: ${plan.sort}`,
              ]
                .filter(Boolean)
                .join(" · ") || t("sem filtros adicionais")}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery(plan.query);
                setSource("all");
                setFilters({
                  subject: plan.subject,
                  license: "",
                  access: plan.access,
                  format: "",
                  sort: plan.sort,
                });
                document.getElementById("dataset-query")?.focus();
              }}
            >
              {t("Aplicar à pesquisa")}
            </button>
            <small>
              {t(
                "Nenhuma pesquisa é executada até selecionar “Pesquisar datasets”.",
              )}
            </small>
          </div>
        )}
      </details>
      <form
        className="search-form"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) {
            setDescriptionQuery("");
            setLoadedIndex(null);
            setRequest({
              q: query.trim(),
              source,
              page: 1,
              page_size: pageSize,
              filters: { ...filters },
            });
          } else setError(t("Introduza um termo de pesquisa."));
        }}
      >
        <label htmlFor="dataset-query">{t("O que procura?")}</label>
        <div>
          <input
            id="dataset-query"
            value={query}
            maxLength={200}
            required
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Por exemplo, climate, saúde ou transportes")}
          />
          <label className="source-choice" htmlFor="dataset-source">
            {t("Fonte")}
            <select
              id="dataset-source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                if (e.target.value !== "zenodo")
                  setFilters({ ...filters, license: "", format: "" });
              }}
            >
              <option value="all">{t("OpenAIRE e Zenodo")}</option>
              <option value="openaire">OpenAIRE</option>
              <option value="zenodo">Zenodo</option>
            </select>
          </label>
          <button type="submit">{t("Pesquisar datasets")}</button>
        </div>
        <label className="search-page-size">
          {t("Resultados por fonte e página")}
          <select
            value={pageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
          >
            <option value={12}>12</option>
            <option value={24}>24</option>
            <option value={50}>50</option>
          </select>
        </label>
        <details>
          <summary>
            {t("Refinar a pesquisa ·")}{" "}
            {
              Object.entries(filters).filter(
                ([key, value]) => key !== "sort" && value,
              ).length
            }{" "}
            {t("filtros selecionados")}
          </summary>
          <fieldset className="filters">
            <legend>{t("Refinar a pesquisa")}</legend>
            <label>
              {t("Tema nos metadados")}
              <input
                value={filters.subject}
                maxLength={200}
                onChange={(e) =>
                  setFilters({ ...filters, subject: e.target.value })
                }
                placeholder={t("Palavra-chave")}
              />
            </label>
            <label>
              {t("Acesso")}
              <select
                value={filters.access}
                onChange={(e) =>
                  setFilters({ ...filters, access: e.target.value })
                }
              >
                <option value="">{t("Qualquer acesso")}</option>
                <option value="open">{t("Aberto")}</option>
                <option value="restricted">{t("Restrito")}</option>
                <option value="closed">{t("Fechado")}</option>
                <option value="embargoed">{t("Em embargo")}</option>
              </select>
            </label>
            <label>
              {t("Licença específica (Zenodo)")}
              <select
                disabled={source !== "zenodo"}
                value={filters.license}
                onChange={(e) =>
                  setFilters({ ...filters, license: e.target.value })
                }
              >
                <option value="">{t("Qualquer licença")}</option>
                <option value="cc-by-4.0">CC BY 4.0</option>
                <option value="cc0-1.0">CC0 1.0</option>
                <option value="cc-by-sa-4.0">CC BY-SA 4.0</option>
              </select>
            </label>
            <label>
              {t("Formato de ficheiro (Zenodo)")}
              <select
                disabled={source !== "zenodo"}
                value={filters.format}
                onChange={(e) =>
                  setFilters({ ...filters, format: e.target.value })
                }
              >
                <option value="">{t("Qualquer formato")}</option>
                {["csv", "tsv", "json", "parquet", "xlsx"].map((format) => (
                  <option key={format} value={format}>
                    {format.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Ordenação em cada fonte")}
              <select
                value={filters.sort}
                onChange={(e) =>
                  setFilters({ ...filters, sort: e.target.value })
                }
              >
                <option value="relevance">{t("Relevância")}</option>
                <option value="newest">{t("Mais recentes")}</option>
                <option value="oldest">{t("Mais antigos")}</option>
              </select>
            </label>
            <button type="button" onClick={() => setFilters(emptyFilters)}>
              {t("Limpar filtros")}
            </button>
          </fieldset>
          <p className="filter-note">
            {t(
              "Os filtros são enviados às fontes antes da paginação. OpenAIRE filtra temas e acesso; licença específica e formato estão disponíveis ao selecionar Zenodo. Metadados ausentes podem impedir a correspondência. A ordenação é por fonte, não um ranking conjunto.",
            )}
          </p>
        </details>
      </form>
      {changed && (
        <p className="metadata-note">
          {t(
            "Alterou os critérios. Selecione “Pesquisar datasets” para atualizar os resultados.",
          )}
        </p>
      )}
      <aside className="selection-banner" aria-label={t("A sua seleção")}>
        <Database size={23} aria-hidden="true" />
        <div>
          <strong>
            {collections.collections.find((c) => c.id === collections.activeId)
              ?.name ?? t("Nenhuma coleção selecionada")}
          </strong>
          <p>
            {collections.activeId
              ? t(
                  "Guarde os resultados nesta coleção e compare-os antes de decidir.",
                )
              : t(
                  "Pode criar uma coleção ao guardar qualquer resultado desta pesquisa.",
                )}
          </p>
        </div>
        <a href="/colecoes">
          {collections.activeId ? t("Ver coleção") : t("Criar coleção")}{" "}
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      </aside>
      {collections.feedback && (
        <p className="action-feedback" role="status">
          {collections.feedback}
        </p>
      )}
      {collections.error && (
        <p className="action-error" role="alert">
          {t(collections.error)} <a href="/colecoes">{t("Gerir coleções")}</a>
        </p>
      )}
      {loading && (
        <div className="search-loading">
          <p role="status">{t("A pesquisar datasets…")}</p>
          <div className="skeleton-grid" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div className="skeleton-card" key={i}>
                <i />
                <i />
                <i />
                <i />
              </div>
            ))}
          </div>
        </div>
      )}
      {error && (
        <div role="alert">
          <p>{t(error)}</p>
          {failedSources.map((status) => (
            <p key={status.source}>
              <strong>{sourceName(status.source)}</strong>:{" "}
              {status.error === "SOURCE_TIMEOUT"
                ? t("A fonte excedeu o tempo de resposta.")
                : status.error === "SOURCE_RATE_LIMIT"
                  ? t(
                      "A fonte atingiu o limite de pedidos. Aguarde {0} segundos antes de repetir.",
                      status.retry_after_seconds ?? 60,
                    )
                  : t("A fonte não está disponível neste momento.")}
            </p>
          ))}
          {request && (
            <button onClick={() => setRetry(retry + 1)}>
              {t("Tentar novamente")}
            </button>
          )}
        </div>
      )}
      {selected && (
        <DatasetDetail
          dataset={selected}
          onClose={() => {
            const id = selected.id;
            setSelected(null);
            requestAnimationFrame(() =>
              document.getElementById(`view-${id}`)?.focus(),
            );
          }}
        />
      )}
      {result && completedRequest && !selected && (
        <>
          {(loading || error) && (
            <p className="metadata-note">
              {t(
                "Continuam visíveis os resultados da última pesquisa concluída. Estes resultados ainda não correspondem à nova consulta.",
              )}
            </p>
          )}
          <div className="result-summary" aria-live="polite">
            {result.history_token && !result.items.length && (
              <SaveSearch
                token={result.history_token}
                refinement={refinement}
              />
            )}

            <h3>
              {t("Resultados para “")}
              {completedRequest.q}”
            </h3>
            <p>
              {t("Critérios aplicados:")}{" "}
              {completedRequest.source === "all"
                ? t("OpenAIRE e Zenodo")
                : sourceName(completedRequest.source)}{" "}
              ·{" "}
              {Object.entries(completedRequest.filters)
                .filter(([key, value]) => value && key !== "sort")
                .map(
                  ([key, value]) =>
                    `${({ subject: t("tema"), license: t("licença"), access: t("acesso"), format: "formato" } as Record<string, string>)[key]}: ${value}`,
                )
                .join(" · ") || t("sem filtros adicionais")}{" "}
              {t("· ordenação:")}{" "}
              {completedRequest.filters.sort === "relevance"
                ? t("relevância")
                : completedRequest.filters.sort === "newest"
                  ? t("mais recentes")
                  : t("mais antigos")}
            </p>
            <p>
              {result.returned_count}
              {t(" datasets nesta página · página")} {completedRequest.page}
            </p>
            <p>
              {t(
                "Até {0} registos por fonte e página. Os totais abaixo pertencem a cada fonte e podem incluir o mesmo dataset.",
                completedRequest.page_size ?? 12,
              )}
            </p>
            {unified && loadedIndex && (
              <div className="unified-search-summary" aria-live="polite">
                <div>
                  <strong>{t("Índice unificado da consulta")}</strong>
                  <p>
                    {t(
                      "{0} datasets distintos nas {1} páginas carregadas · {2} registos de origem associados · {3} correspondências por identificador reunidas.",
                      unified.items.length,
                      loadedIndex.pages.length,
                      unified.sourceRecords,
                      unified.mergedRecords,
                    )}
                  </p>
                  {unified.possibleMatches > 0 && (
                    <p>
                      {t(
                        "{0} resultados têm títulos iguais sem identidade confirmada; continuam separados.",
                        unified.possibleMatches,
                      )}
                    </p>
                  )}
                  <small>
                    {t(
                      "Este é um índice das páginas consultadas, não o total global das fontes. O DOI e a versão confirmam a reunião; títulos iguais apenas sugerem uma possível correspondência.",
                    )}
                    {loadedIndex.pages.length === 20 &&
                      ` ${t("São mantidas as 20 páginas mais recentes nesta sessão.")}`}
                  </small>
                </div>
                <div role="group" aria-label={t("Âmbito dos resultados")}>
                  <button
                    type="button"
                    aria-pressed={resultScope === "loaded"}
                    onClick={() => setResultScope("loaded")}
                  >
                    {t("Páginas carregadas")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={resultScope === "page"}
                    onClick={() => setResultScope("page")}
                  >
                    {t("Página atual")}
                  </button>
                </div>
              </div>
            )}
            <div className="source-statuses">
              {result.sources.map((status) => (
                <p
                  key={status.source}
                  className={status.error ? "source-warning" : ""}
                >
                  <strong>{sourceName(status.source)}</strong>:{" "}
                  {status.stale
                    ? t(
                        "Consulta de {1}: {0} registos indicados pela fonte. A fonte está indisponível agora; confirme os metadados na origem antes de os usar.",
                        status.total?.toLocaleString(getLocale()) ?? "0",
                        status.fetched_at
                          ? new Date(status.fetched_at * 1000).toLocaleString(
                              getLocale(),
                            )
                          : t("data desconhecida"),
                      )
                    : status.error
                      ? status.error === "SOURCE_RATE_LIMIT"
                        ? t(
                            "limite de pedidos atingido; aguarde {0} segundos. Os outros resultados continuam disponíveis.",
                            status.retry_after_seconds ?? 60,
                          )
                        : status.error === "SOURCE_TIMEOUT"
                          ? t(
                              "a fonte excedeu o tempo de resposta; os outros resultados continuam disponíveis.",
                            )
                          : t(
                              "não foi possível consultar esta fonte; os outros resultados continuam disponíveis.",
                            )
                      : t(
                          "{0}{1} registos na fonte{2}",
                          status.total_relation === "gte"
                            ? t("pelo menos ")
                            : "",
                          status.total?.toLocaleString(getLocale()),
                          status.cached
                            ? t(" · consulta em cache (até 5 minutos)")
                            : "",
                        )}
                </p>
              ))}
            </div>
          </div>
          {!result.complete && (
            <p role="status">
              {result.sources.some((status) => status.stale)
                ? t(
                    "Pesquisa parcial. Alguns resultados são de uma consulta anterior.",
                  )
                : t("Pesquisa parcial. Uma das fontes não respondeu.")}
            </p>
          )}
          {!displayedItems.length && (
            <div className="empty-state">
              <SearchIcon size={30} aria-hidden="true" />
              <h3>{t("Vamos afinar a descoberta.")}</h3>
              <p>
                {result.complete
                  ? t(
                      "Não foram encontrados datasets nesta página. Experimente outro termo.",
                    )
                  : t(
                      "Não há resultados nesta página das fontes que responderam. A pesquisa está incompleta.",
                    )}
              </p>
              <p>
                {t(
                  "Use um termo mais abrangente ou limpe os filtros. As condições de acesso e os formatos podem não constar dos metadados.",
                )}
              </p>
            </div>
          )}
          {!!displayedItems.length && (
            <section
              className="description-filter"
              aria-labelledby="description-filter-title"
            >
              <div className="description-filter-heading">
                <div>
                  <span className="eyebrow">{t("REFINAR ESTA PÁGINA")}</span>
                  <h3 id="description-filter-title">
                    {t("Procurar nas descrições")}
                  </h3>
                  <p>
                    {t(
                      "Encontre palavras ou expressões nas descrições dos resultados já carregados.",
                    )}
                  </p>
                </div>
                <span className="description-filter-count" aria-live="polite">
                  {visibleItems.length} / {displayedItems.length}
                </span>
              </div>
              <div className="description-filter-controls">
                <label htmlFor="description-query">
                  {t("Texto na descrição")}
                </label>
                <input
                  id="description-query"
                  type="search"
                  value={descriptionQuery}
                  maxLength={200}
                  onChange={(event) => setDescriptionQuery(event.target.value)}
                  placeholder={t("Ex.: clima “dados de satélite”")}
                />
                <fieldset>
                  <legend>{t("Correspondência")}</legend>
                  <label>
                    <input
                      type="radio"
                      name="description-mode"
                      checked={descriptionMode === "all"}
                      onChange={() => setDescriptionMode("all")}
                    />
                    {t("Todas as expressões")}
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="description-mode"
                      checked={descriptionMode === "any"}
                      onChange={() => setDescriptionMode("any")}
                    />
                    {t("Qualquer expressão")}
                  </label>
                </fieldset>
                {descriptionQuery && (
                  <button
                    className="secondary-action"
                    type="button"
                    onClick={() => setDescriptionQuery("")}
                  >
                    {t("Limpar filtro local")}
                  </button>
                )}
              </div>
              <p className="metadata-note">
                {t(
                  resultScope === "loaded"
                    ? "O filtro atua nas páginas carregadas nesta sessão. Carregue mais páginas para ampliar o índice; não são descarregados ficheiros."
                    : "O filtro atua apenas nos resultados desta página. Mude de página para examinar mais resultados; não são descarregados ficheiros.",
                )}{" "}
                {withoutDescription > 0 &&
                  t(
                    "{0} resultados sem descrição não podem corresponder ao filtro.",
                    withoutDescription,
                  )}
              </p>
              {result.history_token && (
                <div className="description-filter-save">
                  <SaveSearch
                    token={result.history_token}
                    refinement={refinement}
                  />
                </div>
              )}
            </section>
          )}
          {filterActive && !visibleItems.length && (
            <div className="empty-state" role="status">
              <h3>{t("Nenhuma descrição corresponde neste índice.")}</h3>
              <p>
                {t(
                  "Experimente termos mais gerais, escolha «Qualquer expressão» ou carregue outra página.",
                )}
              </p>
            </div>
          )}
          {!!visibleItems.length && (
            <ResearchShortlist
              items={visibleItems}
              goal={researchGoal}
              onOpen={setSelected}
            />
          )}
          {!!visibleItems.length && (
            <div className="results-toolbar">
              <strong>{t("Visualização dos resultados")}</strong>
              <div role="group" aria-label={t("Visualização dos resultados")}>
                <button
                  aria-pressed={view === "list"}
                  onClick={() => setView("list")}
                >
                  {t("Lista")}
                </button>
                <button
                  aria-pressed={view === "table"}
                  onClick={() => setView("table")}
                >
                  {t("Tabela")}
                </button>
              </div>
            </div>
          )}
          {view === "table" ? (
            <ResultTable
              items={visibleItems}
              onOpen={setSelected}
              descriptionQuery={filterActive ? descriptionQuery : undefined}
              descriptionMode={descriptionMode}
              scope={resultScope}
            />
          ) : (
            <div className="dataset-grid results-list">
              {visibleItems.map((item) => (
                <article className="detail-card dataset-card" key={item.id}>
                  <div className="dataset-tags">
                    {item.sources.map((ref) => (
                      <span key={`${ref.source}:${ref.external_id}`}>
                        {sourceName(ref.source)}
                      </span>
                    ))}
                  </div>
                  <h3>
                    {item.title ??
                      item.sources.find((s) => s.title)?.title ??
                      t("Título não disponibilizado")}
                  </h3>
                  <dl className="result-key-facts">
                    <div>
                      {" "}
                      <dt>{t("Acesso")}</dt>
                      <dd>
                        {item.conflicts.includes("access")
                          ? t("As fontes indicam condições diferentes")
                          : (item.access ?? t("Não disponibilizado"))}
                      </dd>
                    </div>
                    <div>
                      {" "}
                      <dt>{t("Licença")}</dt>
                      <dd>
                        {item.conflicts.includes("license")
                          ? t("As fontes indicam licenças diferentes")
                          : (item.license ?? t("Não disponibilizada"))}
                      </dd>
                    </div>
                  </dl>
                  <p className="dataset-description">
                    {(() => {
                      const description =
                        datasetDescription(item) ??
                        t("Descrição não disponibilizada.");
                      const ranges = filterActive
                        ? descriptionRanges(
                            description,
                            descriptionQuery,
                            descriptionMode,
                          )
                        : [];
                      const excerpt = descriptionExcerpt(description, ranges);
                      return (
                        <>
                          {excerpt.leading && "…"}
                          {excerpt.parts.map((part, index) =>
                            part.highlighted ? (
                              <mark key={index}>{part.text}</mark>
                            ) : (
                              <span key={index}>{part.text}</span>
                            ),
                          )}
                          {excerpt.trailing && "…"}
                        </>
                      );
                    })()}
                  </p>
                  <div className="dataset-file-facts">
                    <FileText size={16} aria-hidden="true" />
                    <span>
                      {[
                        ...new Set(
                          item.sources.flatMap((ref) =>
                            (ref.distributions ?? []).flatMap((file) =>
                              file.format
                                ? [file.format.toUpperCase()]
                                : /\.(csv|tsv|json|parquet|xlsx|zip|gz|txt|nc|h5)$/i.test(
                                      file.name ?? "",
                                    )
                                  ? [
                                      t(
                                        "{0} (nome do ficheiro)",
                                        file
                                          .name!.split(".")
                                          .at(-1)!
                                          .toUpperCase(),
                                      ),
                                    ]
                                  : [],
                            ),
                          ),
                        ),
                      ].join(" · ") || t("Formato não disponibilizado")}
                    </span>
                  </div>
                  <dl className="result-file-counts">
                    {" "}
                    <dt>{t("Ficheiros por fonte")}</dt>
                    <dd>
                      {item.sources
                        .map((ref) => {
                          const files = ref.distributions ?? [];
                          const size =
                            files.length &&
                            files.every(
                              (file) =>
                                typeof file.size_bytes === "number" &&
                                file.size_bytes >= 0,
                            )
                              ? files.reduce(
                                  (total, file) => total + file.size_bytes!,
                                  0,
                                )
                              : null;
                          return `${sourceName(ref.source)}: ${files.length ? t("{0} ficheiro(s){1}", files.length, size !== null ? ` · ${(size / 1048576).toLocaleString(getLocale(), { maximumFractionDigits: 2 })} MiB` : t(" · dimensão não disponibilizada")) : t("não disponibilizados")}`;
                        })
                        .join("; ")}
                    </dd>
                  </dl>
                  <details className="result-identifiers">
                    <summary>{t("Identificadores do resultado")}</summary>
                    <dl>
                      {" "}
                      <dt>{t("Identificador")}</dt>
                      <dd>
                        {item.doi ??
                          item.sources.map((s) => s.external_id).join(" · ")}
                      </dd>
                    </dl>
                  </details>
                  {!!item.conflicts.length && (
                    <p className="metadata-note">
                      {t(
                        "Há diferenças entre metadados das fontes. Consulte os registos originais antes de decidir.",
                      )}
                    </p>
                  )}
                  {!!item.possible_matches.length && (
                    <p className="metadata-note">
                      {t(
                        "Existe outro resultado com título igual no índice carregado. Os registos foram mantidos separados.",
                      )}
                    </p>
                  )}
                  <div className="result-actions">
                    <button
                      id={`view-${item.id}`}
                      onClick={() => setSelected(item)}
                    >
                      {t("Ver ficha")}
                      <ArrowRight size={17} aria-hidden="true" />
                      <span className="sr-only">
                        :{" "}
                        {item.title ??
                          item.sources.find((s) => s.title)?.title ??
                          item.id}
                      </span>
                    </button>
                    <SaveDataset dataset={item} />
                  </div>
                  <div className="dataset-links">
                    {item.sources.map((ref) => {
                      const url = ref.landing_urls.map(safeLink).find(Boolean);
                      return url ? (
                        <a
                          key={`${ref.source}:${ref.external_id}`}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {t("Consultar origem · ")}
                          {sourceName(ref.source)}
                          <span className="sr-only">
                            : {ref.title ?? ref.external_id}
                            {t(" (nova janela)")}
                          </span>
                        </a>
                      ) : null;
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
          <div className="pagination">
            <button
              disabled={loading || !!error || completedRequest.page === 1}
              onClick={() =>
                setRequest({
                  ...completedRequest,
                  page: completedRequest.page - 1,
                })
              }
            >
              {t("Resultados anteriores")}
            </button>
            <button
              disabled={
                loading || !!error || !result.sources.some((s) => s.has_next)
              }
              onClick={() =>
                setRequest({
                  ...completedRequest,
                  page: completedRequest.page + 1,
                })
              }
            >
              {t("Resultados seguintes")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
