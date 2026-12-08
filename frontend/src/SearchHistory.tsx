import { useEffect, useRef, useState } from "react";
import { t, useLanguage, getLocale } from "./i18n";
import { collectionRequest, useCollections } from "./Collections";
import { safeLink, sourceName } from "./metadata";
import { useNavigation } from "./Navigation";
import SavedSearchCheck from "./SavedSearchCheck";
import type { DescriptionRefinement } from "./descriptionFilter";

export interface SearchCriteria {
  q: string;
  source: string;
  page: number;
  page_size: number;
  subject: string;
  license: string;
  access: string;
  format: string;
  sort: string;
  refinement?: DescriptionRefinement;
}
export interface SavedSearch {
  id: string;
  created_at: string;
  snapshot: {
    queried_at: string;
    criteria: SearchCriteria;
    complete: boolean;
    returned_count: number;
    scope: string;
    sources: {
      source: string;
      total: number | null;
      error: string | null;
      cached: boolean;
      fetched_at: number | null;
    }[];
    index: {
      id: string;
      title: string;
      doi: string | null;
      version: string | null;
      license?: string | null;
      access?: string | null;
      references: {
        source: string;
        external_id: string;
        url: string | null;
        license?: string | null;
        access?: string | null;
        formats?: string[];
      }[];
    }[];
    refinement?: DescriptionRefinement;
  };
}
function criterionValue(key: string, value: string | number) {
  if (key === "source")
    return value === "all" ? t("OpenAIRE e Zenodo") : sourceName(String(value));
  if (key === "sort")
    return t(
      (
        {
          relevance: "Relevância",
          newest: "Mais recentes",
          oldest: "Mais antigos",
        } as Record<string, string>
      )[value] ?? String(value),
    );
  if (key === "access")
    return t(
      (
        {
          open: "Aberto",
          closed: "Fechado",
          restricted: "Restrito",
          embargoed: "Sob embargo",
        } as Record<string, string>
      )[value] ?? String(value),
    );
  return String(value);
}
export function SaveSearch({
  token,
  refinement,
  onSaved,
}: {
  token: string;
  refinement?: DescriptionRefinement;
  onSaved?: () => void;
}) {
  useLanguage();
  const state = useCollections();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [saved, setSaved] = useState("");
  const changing = useRef(false);
  const active = state.collections.find((c) => c.id === state.activeId);
  useEffect(() => {
    setError("");
    setSaved("");
  }, [
    token,
    refinement?.query,
    refinement?.mode,
    refinement?.visible_ids.join("\u0000"),
    state.activeId,
  ]);
  async function save() {
    if (changing.current || !active) return;
    const destination = active;
    changing.current = true;
    setBusy(true);
    setError("");
    try {
      await collectionRequest(
        `/api/collections/${destination.id}/searches`,
        "POST",
        { receipt: token, ...(refinement ? { refinement } : {}) },
      );
      setSaved(destination.name);
      await state.refresh();
      onSaved?.();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : t("Não foi possível guardar a pesquisa."),
      );
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="save-search">
      {active ? (
        <button type="button" disabled={busy || !!saved} onClick={save}>
          {t(
            saved
              ? "Pesquisa guardada"
              : busy
                ? "A guardar pesquisa…"
                : "Guardar pesquisa em",
          )}
          {!saved && !busy && ` ${active.name}`}
        </button>
      ) : (
        <a
          className="primary-button"
          href="/colecoes"
          onClick={() => state.setPendingSearch({ token, refinement })}
        >
          {t("Criar coleção e guardar pesquisa")}
        </a>
      )}
      <small>
        {t(
          "Apenas critérios e índice de referências. Sem download dos ficheiros.",
        )}
      </small>
      {saved && (
        <p role="status">
          {t("Pesquisa guardada em")} {saved}.
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}
    </div>
  );
}
export function SearchHistory() {
  useLanguage();
  const state = useCollections(),
    navigation = useNavigation();
  const [items, setItems] = useState<SavedSearch[]>([]),
    [offset, setOffset] = useState(0),
    [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    collectionRequest<SavedSearch[]>(
      `/api/collections/${state.activeId}/searches?offset=${offset}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((values) => {
        if (!controller.signal.aborted) setItems(values);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [state.activeId, state.detail, offset, reload]);
  function exportIndex(item: SavedSearch) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(item, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `ADS_pesquisa_${item.id}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    try {
      await collectionRequest(
        `/api/collections/${state.activeId}/searches/${id}`,
        "DELETE",
      );
      setRemoveId(null);
      setReload((n) => n + 1);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : t("Não foi possível retirar a pesquisa."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="search-history" aria-labelledby="search-history-title">
      <div className="research-section-heading">
        <div>
          <h3 id="search-history-title">{t("Histórico de pesquisas")}</h3>
          <p>
            {t(
              "O que procurou, os critérios aplicados e as referências encontradas naquele momento.",
            )}
          </p>
        </div>
        <button
          className="secondary-action"
          onClick={() => setReload((n) => n + 1)}
          disabled={loading}
        >
          {t("Atualizar histórico")}
        </button>
      </div>
      <p className="metadata-note">
        {t(
          "Cada registo conserva uma página de resultados por fonte. Repetir a pesquisa cria uma nova consulta; não altera o índice guardado.",
        )}
      </p>
      {loading && <p role="status">{t("A carregar histórico…")}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {!loading && !error && !items.length && (
        <p>
          {t(
            "Ainda não há pesquisas nesta página. Na pesquisa, escolha Guardar pesquisa para conservar critérios e referências.",
          )}
        </p>
      )}
      {!loading &&
        items.map((item) => (
          <article className="history-entry" key={item.id}>
            <div className="history-entry-heading">
              <h4>{item.snapshot.criteria.q}</h4>
              <time dateTime={item.snapshot.queried_at}>
                {new Date(item.snapshot.queried_at).toLocaleString(getLocale())}
              </time>
            </div>
            <dl className="history-criteria">
              {Object.entries(item.snapshot.criteria)
                .filter(([, v]) => v !== "")
                .map(([key, v]) => (
                  <div key={key}>
                    <dt>
                      {t(
                        (
                          {
                            q: "Pesquisa",
                            source: "Fonte",
                            page: "Página",
                            page_size: "Resultados por fonte",
                            subject: "Tema",
                            license: "Licença",
                            access: "Acesso",
                            format: "Formato",
                            sort: "Ordenação",
                          } as Record<string, string>
                        )[key] ?? key,
                      )}
                    </dt>
                    <dd>{criterionValue(key, v)}</dd>
                  </div>
                ))}
            </dl>
            {item.snapshot.refinement && (
              <div className="history-refinement">
                <strong>{t("Filtro local da descrição")}</strong>
                <p>
                  “{item.snapshot.refinement.query}” ·{" "}
                  {t(
                    item.snapshot.refinement.mode === "all"
                      ? "Todas as expressões"
                      : "Qualquer expressão",
                  )}
                </p>
                <p>
                  {t("Seleção nesta página:")}{" "}
                  {item.snapshot.refinement.visible_ids.length} /{" "}
                  {item.snapshot.index.length}
                </p>
                <p className="metadata-note">
                  {t(
                    "A seleção foi feita no navegador sobre as descrições apresentadas. O índice original da pesquisa permanece disponível abaixo.",
                  )}
                </p>
                <ul>
                  {item.snapshot.index
                    .filter((entry) =>
                      item.snapshot.refinement!.visible_ids.includes(entry.id),
                    )
                    .map((entry) => (
                      <li key={entry.id}>
                        {entry.title || t("Título não disponibilizado")}
                      </li>
                    ))}
                </ul>
              </div>
            )}
            <p
              className={
                item.snapshot.complete ? "history-complete" : "metadata-note"
              }
            >
              {t(
                item.snapshot.complete
                  ? "As fontes responderam nesta execução."
                  : "Execução parcial: uma ou mais fontes não responderam.",
              )}
            </p>
            <ul className="history-source-status">
              {item.snapshot.sources.map((s) => (
                <li key={s.source}>
                  <strong>{sourceName(s.source)}</strong>:{" "}
                  {s.error
                    ? t(
                        s.error === "SOURCE_TIMEOUT"
                          ? "O tempo de resposta foi excedido nesta execução."
                          : s.error === "SOURCE_RATE_LIMIT"
                            ? "A fonte limitou os pedidos nesta execução."
                            : "Não foi possível consultar a fonte nesta execução.",
                      )
                    : `${s.total ?? "?"} ${t("resultados declarados pela fonte")}`}
                  {s.cached ? ` · ${t("Resposta em cache")}` : ""}
                  {s.fetched_at && (
                    <small>
                      {" "}
                      · {t("Recolhido em")}{" "}
                      {new Date(s.fetched_at * 1000).toLocaleString(
                        getLocale(),
                      )}
                    </small>
                  )}
                </li>
              ))}
            </ul>
            <details>
              <summary>
                {t("Ver índice guardado")} ({item.snapshot.index.length})
              </summary>
              <div
                className="research-table-scroll"
                tabIndex={0}
                role="region"
                aria-label={t("Índice de referências guardadas")}
              >
                <table>
                  <caption>
                    {t("Referências desta página, sem ficheiros de dados")}
                  </caption>
                  <thead>
                    <tr>
                      <th>{t("Dataset")}</th>
                      <th>{t("DOI / versão")}</th>
                      <th>{t("Origem")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.snapshot.index.map((entry, index) => (
                      <tr key={`${entry.id}-${index}`}>
                        <td>
                          {entry.title || t("Título não disponibilizado")}
                        </td>
                        <td>
                          {entry.doi ?? "—"}
                          <br />
                          {entry.version ?? "—"}
                        </td>
                        <td>
                          {entry.references.map((ref) => (
                            <div key={`${ref.source}:${ref.external_id}`}>
                              {safeLink(ref.url) ? (
                                <a
                                  href={safeLink(ref.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {sourceName(ref.source)}
                                </a>
                              ) : (
                                sourceName(ref.source)
                              )}
                              <small>{ref.external_id}</small>
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
            <div className="history-actions">
              <SavedSearchCheck item={item} />
              <button
                onClick={() => {
                  state.setReplay({
                    ...item.snapshot.criteria,
                    refinement: item.snapshot.refinement,
                  });
                  navigation.navigate("/pesquisa");
                }}
              >
                {t("Repetir pesquisa")}
              </button>
              <button
                className="secondary-action"
                onClick={() => exportIndex(item)}
              >
                {t("Exportar índice JSON")}
              </button>
              {removeId !== item.id ? (
                <button
                  className="secondary-action"
                  onClick={() => setRemoveId(item.id)}
                >
                  {t("Retirar do histórico")}
                </button>
              ) : (
                <>
                  <button disabled={busy} onClick={() => remove(item.id)}>
                    {t("Confirmar remoção da pesquisa")}
                  </button>
                  <button disabled={busy} onClick={() => setRemoveId(null)}>
                    {t("Cancelar")}
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      <div className="history-actions">
        <button
          disabled={offset === 0 || loading}
          onClick={() => setOffset((n) => Math.max(0, n - 10))}
        >
          {t("Pesquisas anteriores")}
        </button>
        <span>
          {t("Página")} {offset / 10 + 1}
        </span>
        <button
          disabled={items.length < 10 || loading}
          onClick={() => setOffset((n) => n + 10)}
        >
          {t("Mais pesquisas guardadas")}
        </button>
      </div>
    </section>
  );
}
