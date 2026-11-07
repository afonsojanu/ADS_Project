import { AccountBanner, useAuth } from "./Auth";
import { t, useLanguage } from "./i18n";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { type Dataset, sourceName } from "./metadata";
import DatasetDetail from "./DatasetDetail";
import Comparison from "./Comparison";
import {
  SearchHistory,
  SaveSearch,
  type SearchCriteria,
} from "./SearchHistory";

export interface Collection {
  id: string;
  name: string;
  item_count: number;
}
export interface CollectionDetail extends Collection {
  items: Dataset[];
  metadata_scope: string;
}

export async function collectionRequest<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json", "X-ADS-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      error.message ??
        t("Não foi possível guardar a alteração. Tente novamente."),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

interface State {
  pendingSearch: string | null;
  setPendingSearch: (token: string | null) => void;
  replay: SearchCriteria | null;
  setReplay: (criteria: SearchCriteria | null) => void;
  pending: Dataset | null;
  setPending: (dataset: Dataset | null) => void;
  collections: Collection[];
  activeId: string;
  detail: CollectionDetail | null;
  busy: boolean;
  error: string;
  feedback: string;
  setActiveId: (id: string) => void;
  refresh: () => Promise<boolean>;
  create: (name: string) => Promise<boolean>;
  rename: (name: string) => Promise<boolean>;
  remove: () => Promise<boolean>;
  removeItem: (id: string) => Promise<boolean>;
  save: (dataset: Dataset) => Promise<boolean>;
}
const Context = createContext<State | null>(null);
export function useCollections() {
  const value = useContext(Context);
  if (!value) throw new Error("Collections provider missing");
  return value;
}

export function CollectionsProvider({ children }: { children: ReactNode }) {
  useLanguage();
  const auth = useAuth();
  const storageKey = auth.user
    ? "ads_collection:" + auth.user.id
    : "ads_collection";
  const [pendingSearch, setPendingSearch] = useState<string | null>(null);
  const [replay, setReplay] = useState<SearchCriteria | null>(null);
  const [pending, setPending] = useState<Dataset | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [activeId, setActiveId] = useState(
    () => localStorage.getItem(storageKey) ?? "",
  );
  const [detail, setDetail] = useState<CollectionDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const revision = useRef(0);
  const mutation = useRef(0);
  const changing = useRef(false);
  const [reload, setReload] = useState(0);
  async function refresh() {
    const values = await collectionRequest<Collection[]>("/api/collections");
    setCollections(values);
    setReload((current) => current + 1);
    setActiveId((current) =>
      values.some((c) => c.id === current) ? current : (values[0]?.id ?? ""),
    );
  }
  useEffect(() => {
    const version = mutation.current;
    let disposed = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    collectionRequest<Collection[]>(
      "/api/collections",
      "GET",
      undefined,
      controller.signal,
    )
      .then((values) => {
        if (disposed || version !== mutation.current) return;
        setCollections(values);
        setActiveId((current) =>
          values.some((c) => c.id === current)
            ? current
            : (values[0]?.id ?? ""),
        );
      })
      .catch(() => {
        if (!disposed && version === mutation.current)
          setError(
            t("Não foi possível carregar as coleções. Pode tentar novamente."),
          );
      })
      .finally(() => clearTimeout(timer));
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const version = ++revision.current;
    localStorage.setItem(storageKey, activeId);
    setDetail(null);
    if (!activeId) return;
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 10000);
    collectionRequest<CollectionDetail>(
      `/api/collections/${activeId}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (!disposed && version === revision.current) setDetail(value);
      })
      .catch(() => {
        if (!disposed && version === revision.current)
          setError(t("Não foi possível abrir esta coleção."));
      })
      .finally(() => clearTimeout(timer));
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [activeId, reload]);
  async function change(action: () => Promise<void>) {
    if (changing.current) return false;
    changing.current = true;
    ++mutation.current;
    ++revision.current;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await action();
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : t("Não foi possível guardar a alteração."),
      );
      return false;
    } finally {
      changing.current = false;
      setBusy(false);
    }
  }
  function update(value: Collection) {
    setCollections((current) =>
      current.map((c) => (c.id === value.id ? value : c)),
    );
  }
  return (
    <Context.Provider
      value={{
        pendingSearch,
        setPendingSearch,
        replay,
        setReplay,
        pending,
        setPending,
        collections,
        activeId,
        detail,
        busy,
        error,
        feedback,
        setActiveId,
        refresh: () =>
          change(async () => {
            await refresh();
            setFeedback(t("Coleções atualizadas."));
          }),
        create: (name) =>
          change(async () => {
            const value = await collectionRequest<Collection>(
              "/api/collections",
              "POST",
              { name },
            );
            setCollections((current) => [...current, value]);
            setActiveId(value.id);
            setFeedback(t("Coleção criada."));
          }),
        rename: (name) =>
          change(async () => {
            const value = await collectionRequest<Collection>(
              `/api/collections/${activeId}`,
              "PATCH",
              { name },
            );
            update(value);
            setDetail((current) => (current ? { ...current, ...value } : null));
            setFeedback(t("Nome atualizado."));
          }),
        remove: () =>
          change(async () => {
            await collectionRequest(`/api/collections/${activeId}`, "DELETE");
            setDetail(null);
            const remaining = collections.filter(
              (item) => item.id !== activeId,
            );
            setCollections(remaining);
            setActiveId(remaining[0]?.id ?? "");
            setFeedback(t("Coleção eliminada."));
          }),
        removeItem: (id) =>
          change(async () => {
            await collectionRequest(
              `/api/collections/${activeId}/items/${id}`,
              "DELETE",
            );
            const value = await collectionRequest<CollectionDetail>(
              `/api/collections/${activeId}`,
            );
            setDetail(value);
            update(value);
            setFeedback(t("Dataset retirado da coleção."));
          }),
        save: (dataset) =>
          change(async () => {
            let saved = 0;
            for (const ref of dataset.sources) {
              try {
                const value = await collectionRequest<CollectionDetail>(
                  `/api/collections/${activeId}/items`,
                  "POST",
                  { source: ref.source, external_id: ref.external_id },
                );
                setDetail(value);
                update(value);
                saved++;
              } catch (reason) {
                if (saved)
                  throw new Error(
                    t(
                      "Dataset guardado, mas não foi possível guardar todas as referências. Pode tentar novamente.",
                    ),
                  );
                throw reason;
              }
            }
            setFeedback(t("Dataset guardado na coleção."));
          }),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function SaveDataset({ dataset }: { dataset: Dataset }) {
  useLanguage();
  const state = useCollections();
  const active = state.collections.find((c) => c.id === state.activeId);
  return active ? (
    <button disabled={state.busy} onClick={() => state.save(dataset)}>
      {t("Guardar em ")}
      {active.name}
      <span className="sr-only">: {dataset.title ?? dataset.id}</span>
    </button>
  ) : (
    <a href="/colecoes" onClick={() => state.setPending(dataset)}>
      {t("Criar uma coleção para guardar este dataset")}
    </a>
  );
}

export default function Collections() {
  useLanguage();
  const auth = useAuth();
  const state = useCollections();
  const [name, setName] = useState("");
  const [rename, setRename] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState<Dataset | null>(null);
  useEffect(() => {
    setRename(
      state.collections.find((c) => c.id === state.activeId)?.name ?? "",
    );
    setConfirm(false);
    setSelected(null);
  }, [state.activeId, state.collections]);
  return (
    <section
      className="workspace"
      id="colecoes"
      aria-labelledby="collections-title"
    >
      <p className="eyebrow">{t("AS SUAS ESCOLHAS")}</p>
      <h2 id="collections-title">{t("Coleções de datasets.")}</h2>
      <AccountBanner />
      <p>
        {t(
          auth.user
            ? "Guarde pesquisas, filtros e referências na sua conta. Os datasets selecionados para comparar ficam separados do histórico."
            : "Guarde pesquisas, filtros e referências nesta sessão do navegador. Os datasets selecionados para comparar ficam separados do histórico.",
        )}
      </p>
      {!auth.user && (
        <p className="filter-note">
          {t(
            "Sem conta: o acesso depende do cookie desta sessão, válido por 30 dias. Limpar cookies ou mudar de navegador não recupera estas coleções.",
          )}
        </p>
      )}
      {state.pendingSearch && (
        <aside className="saved-search-pending">
          <p>{t("Pesquisa pronta a guardar. Escolha ou crie uma coleção.")}</p>
          <SaveSearch
            token={state.pendingSearch}
            onSaved={() => state.setPendingSearch(null)}
          />
          <button
            className="secondary-action"
            onClick={() => state.setPendingSearch(null)}
          >
            {t("Cancelar")}
          </button>
        </aside>
      )}
      {state.pending && (
        <aside className="selection-banner">
          <div>
            <strong>
              {t("Dataset escolhido: ")}
              {state.pending.title ?? state.pending.id}
            </strong>
            <p>
              {state.activeId
                ? t("Confirme para o guardar na coleção selecionada.")
                : t(
                    "Crie uma coleção abaixo. Depois pode confirmar que quer guardar este dataset.",
                  )}
            </p>
          </div>
          {state.activeId && (
            <button
              disabled={state.busy}
              onClick={async () => {
                if (await state.save(state.pending!)) state.setPending(null);
              }}
            >
              {t("Guardar este dataset")}
            </button>
          )}
          <button
            className="secondary-action"
            disabled={state.busy}
            onClick={() => state.setPending(null)}
          >
            {t("Cancelar escolha")}
          </button>
        </aside>
      )}
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim())
            state.create(name.trim()).then((success) => {
              if (success) setName("");
            });
        }}
      >
        <label htmlFor="collection-name">{t("Nova coleção")}</label>
        <div>
          <input
            id="collection-name"
            value={name}
            required
            maxLength={256}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("Por exemplo, dados de clima")}
          />
          <button disabled={state.busy}>{t("Criar coleção")}</button>
        </div>
      </form>
      {state.error && (
        <div role="alert">
          <p>{t(state.error)}</p>
          <button disabled={state.busy} onClick={() => state.refresh()}>
            {t("Tentar carregar coleções")}
          </button>
        </div>
      )}
      {state.feedback && (
        <p className="action-feedback" role="status">
          {t(state.feedback)}
        </p>
      )}
      {!state.collections.length && (
        <div className="empty-state">
          <h3>{t("As boas escolhas começam com contexto.")}</h3>
          <p>
            {t(
              "Ainda não tem coleções. Crie uma para começar a guardar datasets.",
            )}
          </p>
          <p>
            {t(
              "Dê-lhe o nome do seu estudo. Depois, guarde alternativas na pesquisa e compare a licença, a origem e os metadados.",
            )}
          </p>
        </div>
      )}
      {!!state.collections.length && (
        <>
          <div className="collection-shelf" aria-label={t("As suas coleções")}>
            {state.collections.map((collection) => (
              <button
                type="button"
                className="collection-tile"
                key={collection.id}
                aria-pressed={state.activeId === collection.id}
                disabled={state.busy}
                onClick={() => state.setActiveId(collection.id)}
              >
                <span className="collection-tile-symbol" aria-hidden="true">
                  ▱
                </span>
                <strong>{collection.name}</strong>
                <span>
                  {collection.item_count} {t("datasets selecionados")}
                </span>
                <small>
                  {state.activeId === collection.id
                    ? t("Coleção selecionada")
                    : t("Abrir coleção →")}
                </small>
              </button>
            ))}
          </div>
          <label className="collection-choice" htmlFor="active-collection">
            {t("Coleção selecionada")}
          </label>
          <select
            id="active-collection"
            value={state.activeId}
            disabled={state.busy}
            onChange={(e) => state.setActiveId(e.target.value)}
          >
            {state.collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.item_count} datasets
              </option>
            ))}
          </select>
        </>
      )}
      {selected ? (
        <DatasetDetail
          dataset={selected}
          refresh={false}
          onClose={() => setSelected(null)}
        />
      ) : (
        state.detail && (
          <>
            <aside className="selection-banner">
              <div>
                <strong>
                  {state.detail.item_count} datasets · {state.detail.name}
                </strong>
                <p>
                  {state.detail.item_count < 2
                    ? t(
                        "Guarde pelo menos dois datasets para comparar alternativas.",
                      )
                    : t(
                        "Selecione os datasets na comparação. Consulte a ficha para escolher um CSV público do Zenodo.",
                      )}
                </p>
              </div>
              <a href="/pesquisa">{t("Adicionar datasets →")}</a>
            </aside>
            <p>{t(state.detail.metadata_scope)}</p>
            <SearchHistory key={state.activeId} />
            <Comparison key={state.activeId} items={state.detail.items} />
            {!state.detail.items.length && (
              <div className="empty-state">
                <h3>{t("O seu estudo já tem um lugar.")}</h3>
                <p>
                  {t(
                    "Ainda não selecionou datasets para comparar. Na pesquisa, use “Guardar em",
                  )}{" "}
                  {state.detail.name}”.
                </p>
                <a className="primary-button" href="/pesquisa">
                  {t("Encontrar datasets")}
                </a>
              </div>
            )}
            <div className="catalogue-grid">
              {state.detail.items.map((item) => (
                <article className="detail-card saved-dataset" key={item.id}>
                  <h3>
                    {item.title ??
                      item.sources.find((s) => s.title)?.title ??
                      t("Título não disponibilizado")}
                  </h3>
                  <p>{item.doi ?? t("DOI não disponibilizado")}</p>
                  <p>
                    {item.sources.map((s) => sourceName(s.source)).join(" · ")}
                  </p>
                  <div className="collection-actions">
                    <button onClick={() => setSelected(item)}>
                      {t("Ver ficha guardada")}
                      <span className="sr-only">: {item.title ?? item.id}</span>
                    </button>
                    <button
                      disabled={state.busy}
                      className="secondary-action"
                      onClick={() => state.removeItem(item.id)}
                    >
                      {t("Retirar dataset")}
                      <span className="sr-only">: {item.title ?? item.id}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )
      )}
      {!!state.collections.length && (
        <div className="collection-management">
          <p className="eyebrow">{t("GERIR A COLEÇÃO")}</p>{" "}
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (rename.trim()) state.rename(rename.trim());
            }}
          >
            <label htmlFor="rename-collection">{t("Nome da coleção")}</label>
            <div>
              <input
                id="rename-collection"
                value={rename}
                required
                maxLength={256}
                onChange={(e) => setRename(e.target.value)}
              />
              <button disabled={state.busy}>{t("Renomear coleção")}</button>
            </div>
          </form>
          {!confirm ? (
            <button
              className="secondary-action"
              disabled={state.busy}
              onClick={() => setConfirm(true)}
            >
              {t("Eliminar coleção")}
            </button>
          ) : (
            <div className="metadata-note">
              <p>{t("Eliminar esta coleção e retirar todos os seus itens?")}</p>
              <button
                disabled={state.busy}
                onClick={() => {
                  state.remove();
                  setConfirm(false);
                }}
              >
                {t("Confirmar eliminação")}
              </button>{" "}
              <button onClick={() => setConfirm(false)}>{t("Cancelar")}</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
