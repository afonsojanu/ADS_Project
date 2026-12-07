import { useEffect, useState } from "react";
import { collectionRequest, type ItemAnnotation } from "./Collections";
import { getLocale, t, useLanguage } from "./i18n";

interface Revision {
  id: string;
  created_at: string;
  before: ItemAnnotation;
  after: ItemAnnotation;
}

const decisions = {
  review: "Por avaliar",
  candidate: "Candidato",
  excluded: "Excluído",
} as const;

export default function DecisionHistory({
  collectionId,
  datasetId,
  annotation,
}: {
  collectionId: string;
  datasetId: string;
  annotation: ItemAnnotation;
}) {
  useLanguage();
  const [values, setValues] = useState<Revision[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    collectionRequest<Revision[]>(
      `/api/collections/${collectionId}/items/${datasetId}/history`,
      "GET",
      undefined,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setValues(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [collectionId, datasetId, annotation]);
  return (
    <details className="decision-history">
      <summary>
        {t("Histórico das decisões")} <span>{values.length}</span>
      </summary>
      {error && (
        <p role="alert">{t("Não foi possível carregar o histórico.")}</p>
      )}
      {!error && !values.length && (
        <p>{t("Ainda não existem alterações registadas.")}</p>
      )}
      <ol>
        {values.map((entry) => (
          <li key={entry.id}>
            <time dateTime={entry.created_at}>
              {new Date(entry.created_at).toLocaleString(getLocale())}
            </time>
            {entry.before.decision !== entry.after.decision && (
              <p>
                {t("Decisão")}: {t(decisions[entry.before.decision])} →{" "}
                {t(decisions[entry.after.decision])}
              </p>
            )}
            {entry.before.decision_reason !== entry.after.decision_reason && (
              <p>
                {t("Fundamento")}:{" "}
                {entry.after.decision_reason || t("Removido")}
              </p>
            )}
            {entry.before.note !== entry.after.note && (
              <p>
                {t("Nota")}: {entry.after.note || t("Removida")}
              </p>
            )}
            {JSON.stringify(entry.before.tags) !==
              JSON.stringify(entry.after.tags) && (
              <p>
                {t("Etiquetas")}:{" "}
                {entry.after.tags.join(" · ") || t("Removidas")}
              </p>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}
