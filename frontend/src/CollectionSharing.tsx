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
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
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
  async function invite() {
    setBusy(true);
    setError("");
    try {
      await collectionRequest(
        `/api/collections/${collectionId}/members`,
        "POST",
        { username },
      );
      setUsername("");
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
          void invite();
        }}
      >
        <label htmlFor="share-username">{t("Nome de utilizador")}</label>
        <div>
          <input
            id="share-username"
            value={username}
            minLength={3}
            maxLength={30}
            required
            onChange={(event) => setUsername(event.target.value)}
          />
          <button disabled={busy}>{t("Convidar para consulta")}</button>
        </div>
      </form>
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
  searches: { snapshot: { criteria: { q: string }; queried_at: string } }[];
}

export function SharedCollections() {
  useLanguage();
  const [collections, setCollections] = useState<SharedCollection[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [detail, setDetail] = useState<SharedDetail | null>(null);
  const [error, setError] = useState("");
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
          <ul>
            {detail.items.map(
              ({ dataset, note, tags, decision, decision_reason }) => (
                <li key={dataset.id}>
                  <strong>
                    {dataset.title || dataset.doi || t("Referência sem título")}
                  </strong>
                  <small>
                    {t("Decisão")}: {t(decision)} · DOI:{" "}
                    {dataset.doi || t("Não indicado")}
                  </small>
                  {decision_reason && <p>{decision_reason}</p>}
                  {note && <p>{note}</p>}
                  {!!tags.length && <small>{tags.join(" · ")}</small>}
                  {dataset.sources
                    .flatMap((source) => source.landing_urls)
                    .filter(safeLink)
                    .slice(0, 1)
                    .map((url) => (
                      <a
                        key={url}
                        href={safeLink(url)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t("Abrir na origem")} ·{" "}
                        {sourceName(dataset.sources[0]?.source ?? "")}
                      </a>
                    ))}
                </li>
              ),
            )}
          </ul>
          <h5>
            {t("Pesquisas guardadas")}: {detail.searches.length}
          </h5>
          {detail.searches.map((entry, index) => (
            <p key={index}>{entry.snapshot.criteria.q}</p>
          ))}
        </div>
      )}
    </section>
  );
}
