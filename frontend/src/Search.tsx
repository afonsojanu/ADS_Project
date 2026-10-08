import { useEffect, useState } from "react";
import { type Dataset, plainText, safeLink, sourceName } from "./metadata";
import DatasetDetail from "./DatasetDetail";
import { SaveDataset } from "./Collections";

interface SourceStatus {
  source: string;
  total: number | null;
  total_relation: string | null;
  has_next: boolean;
  cached: boolean;
  error: string | null;
  retry_after_seconds?: number | null;
}
interface SearchResult {
  items: Dataset[];
  sources: SourceStatus[];
  complete: boolean;
  returned_count: number;
}

export default function Search() {
  const emptyFilters = {
    subject: "",
    license: "",
    access: "",
    format: "",
    sort: "relevance",
  };
  const [filters, setFilters] = useState(emptyFilters);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [request, setRequest] = useState<{
    q: string;
    source: string;
    page: number;
    filters: typeof emptyFilters;
  } | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<Dataset | null>(null);
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setError("");
    setResult(null);
    setSelected(null);
    const params = new URLSearchParams({
      q: request.q,
      source: request.source,
      page: String(request.page),
      page_size: "12",
      ...request.filters,
    });
    fetch(`/api/datasets?${params}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            response.status === 503
              ? "As fontes selecionadas estão indisponíveis. Tente novamente mais tarde."
              : "Não foi possível concluir a pesquisa. Tente novamente.",
          );
        return response.json() as Promise<SearchResult>;
      })
      .then((data) => {
        if (!disposed && !controller.signal.aborted) setResult(data);
      })
      .catch((reason) => {
        if (!disposed)
          setError(
            controller.signal.aborted
              ? "A pesquisa demorou demasiado. Tente novamente."
              : reason instanceof Error
                ? reason.message
                : "Não foi possível concluir a pesquisa.",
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
  return (
    <section className="workspace" id="pesquisa" aria-labelledby="search-title">
      <p className="eyebrow">DESCOBERTA DE DATASETS</p>
      <h2 id="search-title">O próximo projeto começa aqui.</h2>
      <p>
        Pesquise metadados de investigação no OpenAIRE e no Zenodo. Cada
        resultado conserva a sua origem.
      </p>
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim())
            setRequest({
              q: query.trim(),
              source,
              page: 1,
              filters: { ...filters },
            });
          else setError("Introduza um termo de pesquisa.");
        }}
      >
        <label htmlFor="dataset-query">O que procura?</label>
        <div>
          <input
            id="dataset-query"
            value={query}
            maxLength={200}
            required
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Por exemplo, climate, saúde ou transportes"
          />
          <label className="source-choice" htmlFor="dataset-source">
            Fonte
            <select
              id="dataset-source"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                if (e.target.value !== "zenodo")
                  setFilters({ ...filters, license: "", format: "" });
              }}
            >
              <option value="all">OpenAIRE e Zenodo</option>
              <option value="openaire">OpenAIRE</option>
              <option value="zenodo">Zenodo</option>
            </select>
          </label>
          <button type="submit">Pesquisar datasets</button>
        </div>
        <fieldset className="filters">
          <legend>Refinar a pesquisa</legend>
          <label>
            Tema nos metadados
            <input
              value={filters.subject}
              maxLength={200}
              onChange={(e) =>
                setFilters({ ...filters, subject: e.target.value })
              }
              placeholder="Palavra-chave"
            />
          </label>
          <label>
            Acesso
            <select
              value={filters.access}
              onChange={(e) =>
                setFilters({ ...filters, access: e.target.value })
              }
            >
              <option value="">Qualquer acesso</option>
              <option value="open">Aberto</option>
              <option value="restricted">Restrito</option>
              <option value="closed">Fechado</option>
              <option value="embargoed">Em embargo</option>
            </select>
          </label>
          <label>
            Licença específica (Zenodo)
            <select
              disabled={source !== "zenodo"}
              value={filters.license}
              onChange={(e) =>
                setFilters({ ...filters, license: e.target.value })
              }
            >
              <option value="">Qualquer licença</option>
              <option value="cc-by-4.0">CC BY 4.0</option>
              <option value="cc0-1.0">CC0 1.0</option>
              <option value="cc-by-sa-4.0">CC BY-SA 4.0</option>
            </select>
          </label>
          <label>
            Formato de ficheiro (Zenodo)
            <select
              disabled={source !== "zenodo"}
              value={filters.format}
              onChange={(e) =>
                setFilters({ ...filters, format: e.target.value })
              }
            >
              <option value="">Qualquer formato</option>
              {["csv", "tsv", "json", "parquet", "xlsx"].map((format) => (
                <option key={format} value={format}>
                  {format.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ordenação em cada fonte
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            >
              <option value="relevance">Relevância</option>
              <option value="newest">Mais recentes</option>
              <option value="oldest">Mais antigos</option>
            </select>
          </label>
          <button type="button" onClick={() => setFilters(emptyFilters)}>
            Limpar filtros
          </button>
        </fieldset>
        <p className="filter-note">
          Os filtros são enviados às fontes antes da paginação. OpenAIRE filtra
          temas e acesso; licença específica e formato estão disponíveis ao
          selecionar Zenodo. Metadados ausentes podem impedir a correspondência.
          A ordenação é por fonte, não um ranking conjunto.
        </p>
      </form>
      {!request && !error && (
        <p>
          Introduza um tema para começar. Os dados serão consultados nas fontes
          selecionadas.
        </p>
      )}
      {loading && <p role="status">A pesquisar datasets…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          {request && (
            <button onClick={() => setRetry(retry + 1)}>
              Tentar novamente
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
      {result && request && !selected && (
        <>
          <div className="result-summary" aria-live="polite">
            <h3>Resultados para “{request.q}”</h3>
            <p>
              Critérios aplicados:{" "}
              {request.source === "all"
                ? "OpenAIRE e Zenodo"
                : sourceName(request.source)}{" "}
              ·{" "}
              {Object.entries(request.filters)
                .filter(([key, value]) => value && key !== "sort")
                .map(
                  ([key, value]) =>
                    `${({ subject: "tema", license: "licença", access: "acesso", format: "formato" } as Record<string, string>)[key]}: ${value}`,
                )
                .join(" · ") || "sem filtros adicionais"}{" "}
              · ordenação:{" "}
              {request.filters.sort === "relevance"
                ? "relevância"
                : request.filters.sort === "newest"
                  ? "mais recentes"
                  : "mais antigos"}
            </p>
            <p>
              {result.returned_count} datasets nesta página · página{" "}
              {request.page}
            </p>
            <p>
              Até 12 registos por fonte e página, agregados quando a identidade
              é compatível. Os totais abaixo pertencem a cada fonte e podem
              incluir o mesmo dataset.
            </p>
            <div className="source-statuses">
              {result.sources.map((status) => (
                <p
                  key={status.source}
                  className={status.error ? "source-warning" : ""}
                >
                  <strong>{sourceName(status.source)}</strong>:{" "}
                  {status.error
                    ? status.error === "SOURCE_RATE_LIMIT"
                      ? `limite de pedidos atingido; aguarde ${status.retry_after_seconds ?? 60} segundos. Os outros resultados continuam disponíveis.`
                      : status.error === "SOURCE_TIMEOUT"
                        ? "a fonte excedeu o tempo de resposta; os outros resultados continuam disponíveis."
                        : "não foi possível consultar esta fonte; os outros resultados continuam disponíveis."
                    : `${status.total_relation === "gte" ? "pelo menos " : ""}${status.total?.toLocaleString("pt-PT")} registos na fonte${status.cached ? " · consulta em cache (até 5 minutos)" : ""}`}
                </p>
              ))}
            </div>
          </div>
          {!result.complete && (
            <p role="status">Pesquisa parcial. Uma das fontes não respondeu.</p>
          )}
          {!result.items.length && (
            <p>
              {result.complete
                ? "Não foram encontrados datasets nesta página. Experimente outro termo."
                : "Não há resultados nesta página das fontes que responderam. A pesquisa está incompleta."}
            </p>
          )}
          <div className="dataset-grid">
            {result.items.map((item) => (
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
                    "Título não disponibilizado"}
                </h3>
                <button
                  id={`view-${item.id}`}
                  onClick={() => setSelected(item)}
                >
                  Ver ficha
                  <span className="sr-only">
                    :{" "}
                    {item.title ??
                      item.sources.find((s) => s.title)?.title ??
                      item.id}
                  </span>
                </button>
                <p className="dataset-description">
                  {plainText(
                    item.description ??
                      item.sources.find((s) => s.description)?.description ??
                      null,
                  ).slice(0, 320)}
                </p>
                <dl>
                  <dt>Identificador</dt>
                  <dd>
                    {item.doi ??
                      item.sources.map((s) => s.external_id).join(" · ")}
                  </dd>
                  <dt>Acesso</dt>
                  <dd>
                    {item.conflicts.includes("access")
                      ? "As fontes indicam condições diferentes"
                      : (item.access ?? "Não disponibilizado")}
                  </dd>
                  <dt>Licença</dt>
                  <dd>
                    {item.conflicts.includes("license")
                      ? "As fontes indicam licenças diferentes"
                      : (item.license ?? "Não disponibilizada")}
                  </dd>
                </dl>
                {!!item.conflicts.length && (
                  <p className="metadata-note">
                    Há diferenças entre metadados das fontes. Consulte os
                    registos originais antes de decidir.
                  </p>
                )}
                {!!item.possible_matches.length && (
                  <p className="metadata-note">
                    Existe outro resultado com título igual nesta página. Os
                    registos foram mantidos separados.
                  </p>
                )}
                <div className="dataset-links">
                  <SaveDataset dataset={item} />
                  {item.sources.map((ref) => {
                    const url = ref.landing_urls.map(safeLink).find(Boolean);
                    return url ? (
                      <a
                        key={`${ref.source}:${ref.external_id}`}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Consultar origem · {sourceName(ref.source)}
                        <span className="sr-only">
                          : {ref.title ?? ref.external_id} (nova janela)
                        </span>
                      </a>
                    ) : null;
                  })}
                </div>
              </article>
            ))}
          </div>
          <div className="pagination">
            <button
              disabled={request.page === 1}
              onClick={() => setRequest({ ...request, page: request.page - 1 })}
            >
              Resultados anteriores
            </button>
            <button
              disabled={!result.sources.some((s) => s.has_next)}
              onClick={() => setRequest({ ...request, page: request.page + 1 })}
            >
              Resultados seguintes
            </button>
          </div>
        </>
      )}
    </section>
  );
}
