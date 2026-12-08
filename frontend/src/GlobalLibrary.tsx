import { useEffect, useState } from "react";
import { collectionRequest } from "./Collections";
import { t, useLanguage } from "./i18n";
import { sourceName } from "./metadata";

interface LibraryFilters {
  q: string;
  source: string;
  decision: string;
  license: string;
  access: string;
  sort: string;
}
const emptyFilters: LibraryFilters = {
  q: "",
  source: "all",
  decision: "all",
  license: "",
  access: "all",
  sort: "recent",
};

interface Entry {
  collection_id: string;
  collection_name: string;
  dataset_id: string;
  title: string | null;
  doi: string | null;
  license: string | null;
  access: string | null;
  sources: string[];
  note: string | null;
  tags: string[];
  decision: "candidate" | "review" | "excluded";
}

export default function GlobalLibrary({
  onOpen,
}: {
  onOpen: (collectionId: string, datasetId: string) => void;
}) {
  useLanguage();
  const [draft, setDraft] = useState<LibraryFilters>(emptyFilters);
  const [filters, setFilters] = useState<LibraryFilters>(emptyFilters);
  const [items, setItems] = useState<Entry[]>([]);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError(false);
    const params = new URLSearchParams({ ...filters, offset: String(offset) });
    collectionRequest<{ items: Entry[]; has_more: boolean }>(
      `/api/collections/library?${params}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        setItems((previous) =>
          offset ? [...previous, ...result.items] : result.items,
        );
        setMore(result.has_more);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [filters, offset]);
  function field(key: keyof LibraryFilters, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  return (
    <section className="global-library" aria-labelledby="global-library-title">
      <div className="global-library-heading">
        <div>
          <p className="eyebrow">{t("TODAS AS COLEÇÕES")}</p>
          <h3 id="global-library-title">{t("Biblioteca completa")}</h3>
          <p>
            {t(
              "Encontre referências, DOI, notas e etiquetas em todos os seus estudos.",
            )}
          </p>
        </div>
      </div>
      <form
        className="global-library-filters"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setOffset(0);
          setFilters({
            ...draft,
            q: draft.q.trim(),
            license: draft.license.trim(),
          });
        }}
      >
        <label>
          {t("Pesquisar na biblioteca")}
          <input
            value={draft.q}
            maxLength={120}
            onChange={(event) => field("q", event.target.value)}
            placeholder={t("Título, DOI, nota ou etiqueta")}
          />
        </label>
        <label>
          {t("Fonte")}
          <select
            value={draft.source}
            onChange={(event) => field("source", event.target.value)}
          >
            <option value="all">{t("Todas")}</option>
            <option value="openaire">OpenAIRE</option>
            <option value="zenodo">Zenodo</option>
          </select>
        </label>
        <label>
          {t("Decisão")}
          <select
            value={draft.decision}
            onChange={(event) => field("decision", event.target.value)}
          >
            <option value="all">{t("Todas")}</option>
            <option value="candidate">{t("Candidato")}</option>
            <option value="review">{t("Por avaliar")}</option>
            <option value="excluded">{t("Excluído")}</option>
          </select>
        </label>
        <label>
          {t("Licença contém")}
          <input
            value={draft.license}
            maxLength={100}
            onChange={(event) => field("license", event.target.value)}
            placeholder="CC BY"
          />
        </label>
        <label>
          {t("Acesso")}
          <select
            value={draft.access}
            onChange={(event) => field("access", event.target.value)}
          >
            <option value="all">{t("Todos")}</option>
            <option value="open">{t("Aberto")}</option>
            <option value="restricted">{t("Restrito")}</option>
            <option value="closed">{t("Fechado")}</option>
            <option value="embargoed">{t("Sob embargo")}</option>
            <option value="missing">{t("Não indicado")}</option>
          </select>
        </label>
        <label>
          {t("Ordenar")}
          <select
            value={draft.sort}
            onChange={(event) => field("sort", event.target.value)}
          >
            <option value="recent">{t("Mais recentes")}</option>
            <option value="title">{t("Título")}</option>
          </select>
        </label>
        <button type="submit" disabled={busy}>
          {t("Aplicar filtros")}
        </button>
      </form>
      {busy && <p role="status">{t("A procurar na biblioteca…")}</p>}
      {error && (
        <p role="alert">{t("Não foi possível consultar a biblioteca.")}</p>
      )}
      {!busy && !error && !items.length && (
        <p>{t("Não foram encontradas referências nesta pesquisa.")}</p>
      )}
      <ol className="global-library-results">
        {items.map((item) => (
          <li key={`${item.collection_id}:${item.dataset_id}`}>
            <div>
              <span>{item.collection_name}</span>
              <strong>
                {item.title || item.doi || t("Referência sem título")}
              </strong>
              {item.doi && <small>DOI: {item.doi}</small>}
              <small>
                {t("Licença")}: {item.license || t("Não indicada")} ·{" "}
                {t("Acesso")}: {item.access || t("Não indicado")}
              </small>
              <small>
                {t("Fontes")}:{" "}
                {item.sources.map(sourceName).join(", ") || t("Não indicado")} ·{" "}
                {t("Decisão")}:{" "}
                {t(
                  {
                    candidate: "Candidato",
                    review: "Por avaliar",
                    excluded: "Excluído",
                  }[item.decision],
                )}
              </small>
              {item.note && <p>{item.note}</p>}
              {!!item.tags.length && <small>{item.tags.join(" · ")}</small>}
            </div>
            <button onClick={() => onOpen(item.collection_id, item.dataset_id)}>
              {t("Abrir referência")}
            </button>
          </li>
        ))}
      </ol>
      {more && (
        <button
          disabled={busy}
          onClick={() => setOffset((value) => value + 50)}
        >
          {t("Mostrar mais referências")}
        </button>
      )}
    </section>
  );
}
