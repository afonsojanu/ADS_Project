import { useEffect, useState } from "react";
import { collectionRequest } from "./Collections";
import { t, useLanguage } from "./i18n";
import { type Dataset, safeLink, sourceName } from "./metadata";

interface Member {
  account_id: string;
  name: string;
  username: string;
  role: "viewer";
}

export function ShareCollection({ collectionId }: { collectionId: string }) {
  useLanguage();
  const [members, setMembers] = useState<Member[]>([]);
  const [username, setUsername] = useState("");
  const [preview, setPreview] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setMembers([]);
    setPreview(null);
    setError("");
  }, [collectionId]);
  useEffect(() => {
    const controller = new AbortController();
    collectionRequest<Member[]>(
      `/api/collections/${collectionId}/members`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) setMembers(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(t("Não foi possível carregar as pessoas convidadas."));
      });
    return () => controller.abort();
  }, [collectionId, revision]);
  async function lookup() {
    setBusy(true);
    setError("");
    setPreview(null);
    try {
      const target = await collectionRequest<Member>(
        `/api/collections/${collectionId}/members/lookup?username=${encodeURIComponent(username.trim())}`,
      );
      setPreview(target);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : t("Conta não encontrada."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function invite() {
    if (!preview) return;
    setBusy(true);
    setError("");
    try {
      await collectionRequest(
        `/api/collections/${collectionId}/members`,
        "POST",
        { username: preview.username, account_id: preview.account_id },
      );
      setUsername("");
      setPreview(null);
      setRevision((value) => value + 1);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : t("Não foi possível convidar esta pessoa."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function revoke(accountId: string) {
    setBusy(true);
    setError("");
    try {
      await collectionRequest(
        `/api/collections/${collectionId}/members/${accountId}`,
        "DELETE",
      );
      setRevision((value) => value + 1);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : t("Não foi possível retirar o acesso."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="collection-sharing" aria-labelledby="sharing-title">
      <h3 id="sharing-title">{t("Partilhar para consulta")}</h3>
      <p>
        {t(
          "Convide uma conta existente pelo nome de utilizador. A pessoa pode consultar metadados e decisões, sem editar nem descarregar preparações.",
        )}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void lookup();
        }}
      >
        <label htmlFor="share-username">{t("Nome de utilizador")}</label>
        <div>
          <input
            id="share-username"
            value={username}
            disabled={busy}
            minLength={3}
            maxLength={30}
            required
            onChange={(event) => {
              setUsername(event.target.value);
              setPreview(null);
            }}
          />
          <button disabled={busy}>{t("Procurar conta")}</button>
        </div>
      </form>
      {preview && (
        <div className="sharing-preview">
          <p>
            {t("Vai partilhar com")}{" "}
            <strong>
              {preview.name} · @{preview.username}
            </strong>
          </p>
          <button type="button" disabled={busy} onClick={() => void invite()}>
            {t("Confirmar partilha só de leitura")}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {!!members.length && (
        <ul>
          {members.map((member) => (
            <li key={member.account_id}>
              <span>
                {member.name} · @{member.username}
              </span>
              <button
                disabled={busy}
                onClick={() => void revoke(member.account_id)}
              >
                {t("Retirar acesso")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface SharedCollection {
  id: string;
  name: string;
  description: string;
}
interface SharedDetail extends SharedCollection {
  items: {
    dataset: Dataset;
    note: string | null;
    tags: string[];
    decision: string;
    decision_reason: string | null;
  }[];
  searches: {
    snapshot: {
      criteria: Record<string, string | number>;
      queried_at: string;
      returned_count?: number;
    };
  }[];
}

const decisionLabels: Record<string, string> = {
  candidate: "Candidato",
  review: "Por avaliar",
  excluded: "Excluído",
};

export function SharedCollections() {
  useLanguage();
  const [collections, setCollections] = useState<SharedCollection[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [detail, setDetail] = useState<SharedDetail | null>(null);
  const [error, setError] = useState("");
  const [comparison, setComparison] = useState<string[]>([]);
  useEffect(() => {
    collectionRequest<SharedCollection[]>("/api/shared-collections")
      .then(setCollections)
      .catch(() =>
        setError(t("Não foi possível carregar as coleções partilhadas.")),
      );
  }, []);
  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setDetail(null);
    setComparison([]);
    collectionRequest<SharedDetail>(
      `/api/shared-collections/${active}`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (!controller.signal.aborted) setDetail(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(t("O acesso a esta coleção já não está disponível."));
      });
    return () => controller.abort();
  }, [active]);
  const compared =
    detail?.items.filter(({ dataset }) => comparison.includes(dataset.id)) ??
    [];
  function toggleComparison(id: string) {
    setComparison((selected) =>
      selected.includes(id)
        ? selected.filter((value) => value !== id)
        : selected.length < 2
          ? [...selected, id]
          : [selected[1], id],
    );
  }
  return (
    <section
      className="shared-collections"
      aria-labelledby="shared-collections-title"
    >
      <h3 id="shared-collections-title">{t("Partilhadas comigo")}</h3>
      {error && <p role="alert">{error}</p>}
      {!collections.length && !error && (
        <p>{t("Ainda não tem coleções partilhadas.")}</p>
      )}
      <div className="shared-collection-list">
        {collections.map((collection) => (
          <button
            key={collection.id}
            aria-pressed={active === collection.id}
            onClick={() => setActive(collection.id)}
          >
            {collection.name}
          </button>
        ))}
      </div>
      {detail && (
        <div className="shared-collection-detail">
          <h4>{detail.name}</h4>
          {detail.description && <p>{detail.description}</p>}
          <p>
            {t(
              "Vista de consulta: decisões e referências guardadas, sem acesso aos ficheiros de preparação.",
            )}
          </p>
          <p>
            {detail.items.length} {t("referências guardadas")} ·{" "}
            {detail.searches.length} {t("pesquisas guardadas")}
          </p>
          {compared.length === 2 && (
            <section
              className="shared-comparison"
              aria-label={t("Comparação de metadados")}
            >
              <h5>{t("Comparação de metadados")}</h5>
              <div className="shared-comparison-grid">
                {compared.map(({ dataset, decision }) => (
                  <div key={dataset.id}>
                    <strong>
                      {dataset.title ||
                        dataset.doi ||
                        t("Referência sem título")}
                    </strong>
                    <p>
                      {t("Decisão")}: {t(decisionLabels[decision] ?? decision)}
                    </p>
                    <p>DOI: {dataset.doi || t("Não indicado")}</p>
                    <p>
                      {t("Licença")}: {dataset.license || t("Não indicada")}
                    </p>
                    <p>
                      {t("Acesso")}: {dataset.access || t("Não indicado")}
                    </p>
                    <p>
                      {t("Fontes")}:{" "}
                      {dataset.sources
                        .map((source) => sourceName(source.source))
                        .join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <ul>
            {detail.items.map(
              ({ dataset, note, tags, decision, decision_reason }) => (
                <li key={dataset.id}>
                  <strong>
                    {dataset.title || dataset.doi || t("Referência sem título")}
                  </strong>
                  <small>
                    {t("Decisão")}: {t(decisionLabels[decision] ?? decision)} ·
                    DOI: {dataset.doi || t("Não indicado")}
                  </small>
                  <small>
                    {t("Licença")}: {dataset.license || t("Não indicada")} ·{" "}
                    {t("Acesso")}: {dataset.access || t("Não indicado")}
                  </small>
                  <label className="shared-compare-choice">
                    <input
                      type="checkbox"
                      checked={comparison.includes(dataset.id)}
                      onChange={() => toggleComparison(dataset.id)}
                    />
                    {t("Comparar metadados")}
                  </label>
                  {decision_reason && <p>{decision_reason}</p>}
                  {note && <p>{note}</p>}
                  {!!tags.length && <small>{tags.join(" · ")}</small>}
                  <details>
                    <summary>
                      {t("Metadados por fonte")} · {dataset.sources.length}
                    </summary>
                    {dataset.sources.map((source) => (
                      <div
                        className="shared-source"
                        key={`${source.source}:${source.external_id}`}
                      >
                        <strong>{sourceName(source.source)}</strong>
                        <small>
                          {t("Licença")}: {source.license || t("Não indicada")}{" "}
                          · {t("Acesso")}: {source.access || t("Não indicado")}
                        </small>
                        {!!source.distributions?.length && (
                          <small>
                            {t("Formatos declarados")}:{" "}
                            {[
                              ...new Set(
                                source.distributions
                                  .map((file) => file.format)
                                  .filter(Boolean),
                              ),
                            ].join(", ") || t("Não indicado")}
                          </small>
                        )}
                        {source.landing_urls
                          .filter((url) => safeLink(url))
                          .map((url) => (
                            <a
                              key={url}
                              href={safeLink(url)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {t("Abrir na origem")} ·{" "}
                              {sourceName(source.source)}
                            </a>
                          ))}
                      </div>
                    ))}
                  </details>
                </li>
              ),
            )}
          </ul>
          <h5>
            {t("Pesquisas guardadas")}: {detail.searches.length}
          </h5>
          {detail.searches.map((entry, index) => (
            <div className="shared-search" key={index}>
              <strong>
                {entry.snapshot.criteria.q || t("Pesquisa sem termo")}
              </strong>
              <small>
                {new Date(entry.snapshot.queried_at).toLocaleString()} ·{" "}
                {entry.snapshot.returned_count ?? 0} {t("resultados indexados")}
              </small>
              <small>
                {Object.entries(entry.snapshot.criteria)
                  .filter(
                    ([key, value]) =>
                      !["q", "page", "page_size"].includes(key) &&
                      value &&
                      value !== "all",
                  )
                  .map(([key, value]) => `${key}: ${value}`)
                  .join(" · ") || t("Sem filtros adicionais")}
              </small>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
