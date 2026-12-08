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
import { type Dataset } from "./metadata";
import DatasetDetail from "./DatasetDetail";
import Comparison from "./Comparison";
import ResearchShortlist from "./ResearchShortlist";
import ResearchDossier from "./ResearchDossier";
import GlobalLibrary from "./GlobalLibrary";
import CollectionAssistant from "./CollectionAssistant";
import CollectionArchive from "./CollectionArchive";
import { ShareCollection, SharedCollections } from "./CollectionSharing";
import ReferenceLibrary from "./ReferenceLibrary";
import {
  SearchHistory,
  SaveSearch,
  type SearchCriteria,
} from "./SearchHistory";

export interface Collection {
  id: string;
  name: string;
  description?: string;
  item_count: number;
}
export interface ItemAnnotation {
  note: string | null;
  tags: string[];
  decision: "review" | "candidate" | "excluded";
  decision_reason: string | null;
}
export interface CollectionDetail extends Collection {
  items: Dataset[];
  item_annotations?: Record<string, ItemAnnotation>;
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
  createAndSave: (name: string, dataset: Dataset) => Promise<boolean>;
  rename: (name: string, description: string) => Promise<boolean>;
  saveAnnotation: (id: string, annotation: ItemAnnotation) => Promise<boolean>;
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
        createAndSave: (name, dataset) =>
          change(async () => {
            const created = await collectionRequest<Collection>(
              "/api/collections",
              "POST",
              { name },
            );
            setCollections((current) => [...current, created]);
            setActiveId(created.id);
            let latest: CollectionDetail | null = null;
            for (const ref of dataset.sources) {
              const value = await collectionRequest<CollectionDetail>(
                `/api/collections/${created.id}/items`,
                "POST",
                { source: ref.source, external_id: ref.external_id },
              );
              latest = value;
            }
            if (!latest)
              throw new Error(
                t("Esta referência não tem uma fonte que possa ser guardada."),
              );
            ++revision.current;
            setDetail(latest);
            update(latest);
            setFeedback(t("Coleção criada e referência guardada."));
          }),
        rename: (name, description) =>
          change(async () => {
            const value = await collectionRequest<Collection>(
              `/api/collections/${activeId}`,
              "PATCH",
              { name, description },
            );
            update(value);
            setDetail((current) => (current ? { ...current, ...value } : null));
            setFeedback(t("Dados do dossiê atualizados."));
          }),
        saveAnnotation: (id, annotation) =>
          change(async () => {
            const value = await collectionRequest<ItemAnnotation>(
              `/api/collections/${activeId}/items/${id}`,
              "PATCH",
              annotation,
            );
            setDetail((current) =>
              current
                ? {
                    ...current,
                    item_annotations: {
                      ...current.item_annotations,
                      [id]: value,
                    },
                  }
                : null,
            );
            setFeedback(t("Notas da referência guardadas."));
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
            setFeedback(t("Referência guardada na coleção."));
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
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const active = state.collections.find((c) => c.id === state.activeId);
  return active ? (
    <button disabled={state.busy} onClick={() => state.save(dataset)}>
      {t("Guardar referência em ")}
      {active.name}
      <span className="sr-only">: {dataset.title ?? dataset.id}</span>
    </button>
  ) : creating ? (
    <form
      className="inline-save-collection"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await state.createAndSave(name.trim(), dataset)) setCreating(false);
      }}
    >
      <label>
        {t("Nome da nova coleção")}
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          minLength={2}
          maxLength={120}
          required
          autoFocus
        />
      </label>
      <button disabled={state.busy}>{t("Criar e guardar")}</button>
      <button
        type="button"
        className="secondary-action"
        onClick={() => setCreating(false)}
      >
        {t("Cancelar")}
      </button>
    </form>
  ) : (
    <button type="button" onClick={() => setCreating(true)}>
      {t("Criar coleção e guardar referência")}
    </button>
  );
}

export default function Collections() {
  useLanguage();
  const auth = useAuth();
  const state = useCollections();
  const [name, setName] = useState("");
  const [rename, setRename] = useState("");
  const [description, setDescription] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [selected, setSelected] = useState<Dataset | null>(null);
  const [pendingOpen, setPendingOpen] = useState<string | null>(null);
  const [view, setView] = useState<
    | "library"
    | "global"
    | "history"
    | "compare"
    | "shortlist"
    | "dossier"
    | "assistant"
  >("library");
  useEffect(() => {
    if (!pendingOpen || !state.detail || state.detail.id !== state.activeId)
      return;
    const item = state.detail.items.find((value) => value.id === pendingOpen);
    if (item) {
      setSelected(item);
      setPendingOpen(null);
    }
  }, [pendingOpen, state.detail]);
  useEffect(() => {
    setRename(
      state.collections.find((c) => c.id === state.activeId)?.name ?? "",
    );
    setConfirm(false);
    setSelected(null);
  }, [state.activeId, state.collections]);
  useEffect(() => {
    setDescription(state.detail?.description ?? "");
  }, [state.activeId, state.detail?.description]);
  const viewGroup = ["library", "global", "history"].includes(view)
    ? "discover"
    : ["shortlist", "compare", "assistant"].includes(view)
      ? "evaluate"
      : "document";
  return (
    <section
      className="workspace"
      id="colecoes"
      aria-labelledby="collections-title"
    >
      <p className="eyebrow">{t("O SEU ESPAÇO DE INVESTIGAÇÃO")}</p>
      <h2 id="collections-title">{t("Biblioteca de investigação")}</h2>
      <AccountBanner />
      {auth.user && <SharedCollections key={auth.user.id} />}
      {!auth.user && (
        <p className="collection-session-note">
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
              {t("Referência selecionada: ")}
              {state.pending.title ?? state.pending.id}
            </strong>
            <p>
              {state.activeId
                ? t(
                    "Confirme para guardar a referência na coleção. O ficheiro permanece na origem.",
                  )
                : t(
                    "Crie uma coleção abaixo. Depois confirme que quer guardar a referência, sem descarregar o ficheiro.",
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
              {t("Guardar referência")}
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
      <details
        className="collection-create"
        key={state.collections.length ? "has-collections" : "empty"}
        open={!state.collections.length}
      >
        <summary>
          {t("Nova coleção")} <span aria-hidden="true">+</span>
        </summary>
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
          <label htmlFor="collection-name">{t("Nome da nova coleção")}</label>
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
      </details>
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
        <div className="empty-state library-onboarding">
          <span className="eyebrow">{t("A SUA BIBLIOTECA")}</span>
          <h3>{t("Ainda não há coleções")}</h3>
          <p>
            {t(
              "Comece por dar um nome ao estudo. A coleção guarda um índice de pesquisas e referências para poder voltar aos datasets quando precisar.",
            )}
          </p>
          <ol>
            <li>
              <span>01</span>
              <strong>{t("Crie uma coleção")}</strong>
              <small>{t("Organize referências por tema ou projeto.")}</small>
            </li>
            <li>
              <span>02</span>
              <strong>{t("Pesquise e selecione")}</strong>
              <small>
                {t("Guarde os critérios e os registos que interessam.")}
              </small>
            </li>
            <li>
              <span>03</span>
              <strong>{t("Volte à origem")}</strong>
              <small>
                {t(
                  "Abra os ficheiros no repositório quando decidir utilizá-los.",
                )}
              </small>
            </li>
          </ol>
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
                  {collection.item_count}{" "}
                  {t(
                    collection.item_count === 1
                      ? "dataset selecionado"
                      : "datasets selecionados",
                  )}
                </span>
                <small>
                  {state.activeId === collection.id
                    ? t("Coleção selecionada")
                    : t("Abrir coleção →")}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      {selected ? (
        <DatasetDetail
          dataset={selected}
          refresh={false}
          researchContext={{
            collectionId: state.activeId,
            datasetId: selected.id,
          }}
          onClose={() => setSelected(null)}
        />
      ) : (
        state.detail && (
          <>
            {state.detail.description && (
              <p className="collection-study-description">
                <strong>{t("Objetivo do estudo")}</strong>
                {state.detail.description}
              </p>
            )}
            <div className="collection-navigation">
              <nav
                className="collection-workflow-tabs"
                aria-label={t("Etapas da coleção")}
              >
                <button
                  type="button"
                  aria-current={viewGroup === "discover" ? "step" : undefined}
                  onClick={() => setView("library")}
                >
                  {t("Explorar")}
                </button>
                <button
                  type="button"
                  aria-current={viewGroup === "evaluate" ? "step" : undefined}
                  onClick={() => setView("shortlist")}
                >
                  {t("Avaliar")}
                </button>
                <button
                  type="button"
                  aria-current={viewGroup === "document" ? "step" : undefined}
                  onClick={() => setView("dossier")}
                >
                  {t("Documentar")}
                </button>
                <a href="/pesquisa">{t("Adicionar referência")} ↗</a>
              </nav>
              <nav
                className="collection-view-tabs"
                aria-label={t("Vistas da coleção")}
              >
                {(viewGroup === "discover"
                  ? [
                      ["library", "Biblioteca"],
                      ["global", "Todas as coleções"],
                      ["history", "Histórico de pesquisas"],
                    ]
                  : viewGroup === "evaluate"
                    ? [
                        ["shortlist", "Triagem entre pesquisas"],
                        ["compare", "Comparar"],
                        ["assistant", "Perguntar à coleção"],
                      ]
                    : [["dossier", "Dossiê"]]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-current={view === id ? "page" : undefined}
                    onClick={() => setView(id as typeof view)}
                  >
                    {t(label)}{" "}
                    {id === "library" && (
                      <span>{state.detail?.item_count ?? 0}</span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
            {state.detail.metadata_scope.startsWith("Algumas") && (
              <p className="metadata-note" role="note">
                {t(state.detail.metadata_scope)}
              </p>
            )}
            {view === "history" && <SearchHistory key={state.activeId} />}
            {view === "global" && (
              <GlobalLibrary
                onOpen={(collectionId, datasetId) => {
                  setView("library");
                  setPendingOpen(datasetId);
                  state.setActiveId(collectionId);
                }}
              />
            )}
            {view === "dossier" && (
              <ResearchDossier
                key={state.activeId}
                collectionId={state.activeId}
              />
            )}
            {view === "assistant" && (
              <CollectionAssistant
                key={state.activeId}
                collectionId={state.activeId}
                onOpen={(datasetId) => {
                  const item = state.detail?.items.find(
                    (value) => value.id === datasetId,
                  );
                  if (item) setSelected(item);
                }}
              />
            )}
            {view === "shortlist" && !!state.detail.items.length && (
              <ResearchShortlist
                items={state.detail.items}
                goal={state.detail.description ?? ""}
                onOpen={setSelected}
                scope="collection"
              />
            )}
            {view === "shortlist" && !state.detail.items.length && (
              <p className="metadata-note">
                {t(
                  "Guarde referências de uma ou mais pesquisas para as avaliar em conjunto.",
                )}
              </p>
            )}
            {view === "compare" && (
              <Comparison
                key={state.activeId}
                collectionId={state.activeId}
                items={state.detail.items}
                annotations={state.detail.item_annotations}
              />
            )}
            {view === "library" && !state.detail.items.length && (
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
            {view === "library" && !!state.detail.items.length && (
              <ReferenceLibrary
                collectionId={state.activeId}
                collectionName={state.detail.name}
                studyObjective={state.detail.description}
                items={state.detail.items}
                annotations={state.detail.item_annotations ?? {}}
                onOpen={setSelected}
                onRemove={state.removeItem}
                onSaveAnnotation={state.saveAnnotation}
                busy={state.busy}
              />
            )}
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
              if (rename.trim())
                state.rename(rename.trim(), description.trim());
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
            </div>
            <label htmlFor="collection-description">
              {t("Descrição do estudo")}
            </label>
            <textarea
              id="collection-description"
              value={description}
              maxLength={2000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("Objetivo, critérios e decisões deste estudo")}
            />
            <button disabled={state.busy}>
              {t("Guardar dados do dossiê")}
            </button>
          </form>
          <CollectionArchive
            collectionId={state.activeId}
            onImported={async (id) => {
              const refreshed = await state.refresh();
              state.setActiveId(id);
              return refreshed;
            }}
          />
          {auth.user && (
            <ShareCollection
              key={state.activeId}
              collectionId={state.activeId}
            />
          )}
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
