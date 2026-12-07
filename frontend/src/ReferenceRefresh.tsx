import { useState } from "react";
import { t, useLanguage } from "./i18n";
import { sourceName, type Dataset, type Source } from "./metadata";
import { referenceChanges, type MetadataChange } from "./referenceDiff";

const labels: Record<MetadataChange["field"], string> = {
  title: "Título",
  doi: "DOI",
  version: "Versão",
  license: "Licença",
  access: "Acesso",
  description: "Descrição",
  files: "Ficheiros declarados",
};

interface CheckedSource {
  saved: Source;
  current?: Source;
  error?: string;
  changes?: MetadataChange[];
}

export default function ReferenceRefresh({ item }: { item: Dataset }) {
  useLanguage();
  const [results, setResults] = useState<CheckedSource[]>([]);
  const [busy, setBusy] = useState(false);
  const [checkedAt, setCheckedAt] = useState("");

  async function check() {
    setBusy(true);
    setResults([]);
    const next: CheckedSource[] = [];
    for (const saved of item.sources) {
      try {
        const url = `/api/sources/${saved.source}/datasets/${encodeURIComponent(saved.external_id)}`;
        const response = await fetch(url, {
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok)
          throw new Error(t("A fonte não respondeu a esta consulta."));
        const current = (await response.json()) as Source;
        if (
          current.source !== saved.source ||
          current.external_id !== saved.external_id
        )
          throw new Error(t("A fonte devolveu outra referência."));
        next.push({
          saved,
          current,
          changes: referenceChanges(saved, current),
        });
      } catch {
        next.push({
          saved,
          error: t("Não foi possível verificar esta fonte agora."),
        });
      }
    }
    setCheckedAt(new Date().toISOString());
    setResults(next);
    setBusy(false);
  }

  return (
    <section
      className="reference-refresh"
      aria-label={t("Alterações na origem")}
    >
      <div className="reference-refresh-heading">
        <div>
          <h5>{t("O que mudou na origem?")}</h5>
          <p>
            {t(
              "Compare o registo guardado com uma consulta atual. O histórico da coleção não é alterado.",
            )}
          </p>
        </div>
        <button type="button" disabled={busy} onClick={check}>
          {t(busy ? "A verificar…" : "Verificar alterações")}
        </button>
      </div>
      {checkedAt && (
        <p className="reference-refresh-date" role="status">
          {t("Consulta efetuada em")} {new Date(checkedAt).toLocaleString()}.
        </p>
      )}
      {results.map(({ saved, error, changes }) => (
        <div
          className="reference-refresh-source"
          key={`${saved.source}:${saved.external_id}`}
        >
          <strong>
            {sourceName(saved.source)} · {saved.external_id}
          </strong>
          {error ? (
            <p role="alert">{error}</p>
          ) : !changes?.length ? (
            <p>{t("Nenhuma alteração detetada nos campos comparados.")}</p>
          ) : (
            <dl>
              {changes.map((change) => (
                <div key={change.field}>
                  <dt>{t(labels[change.field])}</dt>
                  <dd>
                    <span>
                      {t("Guardado")}: {change.before || t("Não indicado")}
                    </span>
                    <span>
                      {t("Atual")}: {change.after || t("Não indicado")}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ))}
    </section>
  );
}
