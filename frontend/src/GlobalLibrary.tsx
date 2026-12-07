import { useEffect, useState } from "react";
import { collectionRequest } from "./Collections";
import { t, useLanguage } from "./i18n";

interface Entry {
  collection_id: string;
  collection_name: string;
  dataset_id: string;
  title: string | null;
  doi: string | null;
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
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Entry[]>([]);
  const [offset, setOffset] = useState(0);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError(false);
    collectionRequest<{ items: Entry[]; has_more: boolean }>(
      `/api/collections/library?q=${encodeURIComponent(query)}&offset=${offset}`,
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
  }, [query, offset]);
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
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setOffset(0);
            setQuery(term.trim());
          }}
        >
          <label htmlFor="global-library-query">
            {t("Pesquisar na biblioteca")}
          </label>
          <div>
            <input
              id="global-library-query"
              value={term}
              maxLength={120}
              onChange={(event) => setTerm(event.target.value)}
              placeholder={t("Título, DOI, nota ou etiqueta")}
            />
            <button type="submit">{t("Pesquisar")}</button>
          </div>
        </form>
      </div>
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
