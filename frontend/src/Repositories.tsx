import { useEffect, useRef, useState } from "react";
import { safeLink } from "./metadata";
import { ArrowUpRight, LibraryBig, Globe2 } from "lucide-react";

interface Repository {
  id: string;
  name: string;
  doi: string | null;
  url: string | null;
  description: string | null;
  subjects: string[];
  access: string[];
  catalogue_url: string;
}
interface RepositoryPage {
  items: Repository[];
  total: number;
  has_next: boolean;
}

export default function Repositories() {
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<string | null>(null);
  const cachedList = useRef<{ search: typeof search; retry: number } | null>(
    null,
  );
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState({ q: "", page: 1 });
  const [result, setResult] = useState<RepositoryPage | null>(null);
  const [selected, setSelected] = useState<Repository | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened) return;
    if (
      !detailId &&
      cachedList.current?.search === search &&
      cachedList.current.retry === retry
    ) {
      setSelected(null);
      setError("");
      setLoading(false);
      requestAnimationFrame(() =>
        document
          .getElementById(`repository-${returnFocus.current}`)
          ?.focus({ preventScroll: true }),
      );
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setError("");
    setSelected(null);
    const path = detailId
      ? `/api/repositories/${encodeURIComponent(detailId)}`
      : `/api/repositories?${new URLSearchParams({ q: search.q, page: String(search.page), page_size: "12" })}`;
    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok)
          throw new Error(
            "Não foi possível consultar o catálogo. Tente novamente.",
          );
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          if (detailId) setSelected(data);
          else {
            setResult(data);
            cachedList.current = { search, retry };
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Não foi possível consultar o catálogo. Tente novamente.");
        else if (!disposed)
          setError("A consulta demorou demasiado. Tente novamente.");
      })
      .finally(() => {
        clearTimeout(timer);
        if (!disposed) setLoading(false);
      });
    let disposed = false;
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, detailId, opened, retry]);
  useEffect(() => {
    if (selected) detailHeading.current?.focus();
  }, [selected]);
  function back() {
    setDetailId(null);
  }

  return (
    <section
      className="workspace"
      id="repositorios"
      aria-labelledby="repositories-title"
    >
      <p className="eyebrow">CATÁLOGO re3data</p>
      <h2 id="repositories-title">Encontre um repositório.</h2>
      <p>
        Pesquisa por nome no índice completo do re3data. Este catálogo descreve
        repositórios; a pesquisa de datasets usa OpenAIRE e Zenodo.
      </p>
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          setDetailId(null);
          setOpened(true);
          setSearch({ q: query.trim(), page: 1 });
        }}
      >
        <label htmlFor="repository-query">Nome do repositório</label>
        <div>
          <input
            id="repository-query"
            value={query}
            maxLength={200}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Por exemplo, Zenodo"
          />
          <button type="submit">Pesquisar repositórios</button>
        </div>
      </form>
      {!opened && (
        <div className="repository-intro">
          <div className="repository-compass" aria-hidden="true">
            <Globe2 size={66} strokeWidth={1} />
            <span>re3data</span>
          </div>
          <div>
            <p className="eyebrow">ONDE OS DADOS VIVEM</p>
            <h3>Há mais do que um lugar para descobrir.</h3>
            <p>
              Procure um repositório pelo nome ou consulte o catálogo sem
              preencher o campo. Abra a ficha para conhecer as áreas e as
              condições de acesso declaradas.
            </p>
            <p className="filter-note">
              Os resultados identificam repositórios. Para encontrar datasets no
              OpenAIRE e no Zenodo, use a pesquisa de datasets.
            </p>
            <a className="quiet-link" href="/pesquisa">
              Pesquisar datasets <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
      {loading && (
        <p className="action-feedback" role="status">
          A consultar o catálogo…
        </p>
      )}
      {error && (
        <div className="action-error" role="alert">
          <p>{error}</p>
          <button onClick={() => setRetry((value) => value + 1)}>
            Tentar novamente
          </button>
          {detailId && <button onClick={back}>Voltar aos repositórios</button>}
        </div>
      )}
      {!loading && !error && selected && (
        <article className="detail-card repository-detail">
          <button onClick={back}>Voltar aos repositórios</button>
          <p className="eyebrow">FICHA DO REPOSITÓRIO</p>
          <h3 ref={detailHeading} tabIndex={-1}>
            {selected.name}
          </h3>
          <p>{selected.description ?? "Descrição não disponibilizada."}</p>
          <dl>
            <dt>Áreas</dt>
            <dd>{selected.subjects.join(" · ") || "Não disponibilizadas"}</dd>
            <dt>Acesso aos dados declarado pelo repositório</dt>
            <dd>{selected.access.join(" · ") || "Não disponibilizado"}</dd>
          </dl>
          <p>As condições de cada dataset podem ser diferentes.</p>
          {safeLink(selected.url) && (
            <a href={safeLink(selected.url)} target="_blank" rel="noreferrer">
              Visitar {selected.name}
            </a>
          )}
          <p>
            <a
              href={safeLink(selected.catalogue_url)}
              target="_blank"
              rel="noreferrer"
            >
              Ficha no re3data
            </a>
          </p>
        </article>
      )}
      {!loading && !error && !detailId && result && (
        <>
          <p aria-live="polite">
            {result.total} repositórios encontrados · página {search.page}
          </p>
          {!result.items.length && (
            <div className="empty-state">
              <LibraryBig size={30} aria-hidden="true" />
              <h3>Experimente um nome mais abrangente.</h3>
              <p>Nenhum repositório encontrado com este nome.</p>
              <p>
                Também pode pesquisar sem preencher o campo para percorrer o
                catálogo.
              </p>
            </div>
          )}
          <div className="catalogue-grid">
            {result.items.map((item) => (
              <article className="detail-card repository-card" key={item.id}>
                <span className="repository-card-icon" aria-hidden="true">
                  <LibraryBig size={23} />
                </span>
                <p className="eyebrow">REPOSITÓRIO · re3data</p>
                <h3>{item.name}</h3>
                <p>{item.doi ?? "DOI não disponibilizado"}</p>
                <button
                  id={`repository-${item.id}`}
                  onClick={() => {
                    returnFocus.current = item.id;
                    setDetailId(item.id);
                  }}
                >
                  Consultar {item.name}
                </button>
              </article>
            ))}
          </div>
          <div className="pagination">
            <button
              disabled={search.page === 1}
              onClick={() => setSearch({ ...search, page: search.page - 1 })}
            >
              Página anterior
            </button>
            <button
              disabled={!result.has_next}
              onClick={() => setSearch({ ...search, page: search.page + 1 })}
            >
              Página seguinte
            </button>
          </div>
        </>
      )}
    </section>
  );
}
