import { useEffect, useState } from "react";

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

export function safeLink(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export default function Repositories() {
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
          else setResult(data);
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
  }, [search, detailId, opened]);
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
      {loading && <p role="status">A consultar o catálogo…</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          {detailId && (
            <button onClick={() => setDetailId(null)}>
              Voltar aos repositórios
            </button>
          )}
        </div>
      )}
      {!loading && !error && selected && (
        <article className="detail-card">
          <button onClick={() => setDetailId(null)}>
            Voltar aos repositórios
          </button>
          <h3>{selected.name}</h3>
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
            <p>Nenhum repositório encontrado com este nome.</p>
          )}
          <div className="catalogue-grid">
            {result.items.map((item) => (
              <article className="detail-card" key={item.id}>
                <h3>{item.name}</h3>
                <p>{item.doi ?? "DOI não disponibilizado"}</p>
                <button onClick={() => setDetailId(item.id)}>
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
