import { useState } from "react";
import { getLocale, t, useLanguage } from "./i18n";
import { confirmedSearchChanges, type IndexedReference } from "./searchChanges";
import type { SavedSearch } from "./SearchHistory";

interface CurrentPage {
  items: (IndexedReference & {
    sources: {
      source: string;
      external_id: string;
      license: string | null;
      access: string | null;
      distributions?: { name?: string | null; format?: string | null }[];
    }[];
  })[];
  complete: boolean;
  sources: {
    source: string;
    cached: boolean;
    fetched_at: number | null;
    error: string | null;
  }[];
}

export default function SavedSearchCheck({ item }: { item: SavedSearch }) {
  useLanguage();
  const [result, setResult] = useState<ReturnType<
    typeof confirmedSearchChanges
  > | null>(null);
  const [status, setStatus] = useState<CurrentPage["sources"]>([]);
  const [complete, setComplete] = useState(false);
  const [checkedAt, setCheckedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function check() {
    setBusy(true);
    setError("");
    setResult(null);
    const criteria = item.snapshot.criteria;
    const params = new URLSearchParams(
      Object.entries(criteria).map(([key, value]) => [key, String(value)]),
    );
    try {
      const response = await fetch(`/api/datasets?${params}`, {
        signal: AbortSignal.timeout(25000),
      });
      if (!response.ok)
        throw new Error(t("Não foi possível consultar novamente as fontes."));
      const current: CurrentPage = await response.json();
      const indexed = current.items.map((entry) => ({
        title: entry.title,
        doi: entry.doi,
        version: entry.version,
        license: entry.license,
        access: entry.access,
        references: entry.sources.map((source) => ({
          source: source.source,
          external_id: source.external_id,
          license: source.license,
          access: source.access,
          formats: [
            ...new Set(
              (source.distributions ?? [])
                .map((file) =>
                  (
                    file.format ||
                    (file.name?.includes(".")
                      ? file.name.split(".").pop()
                      : "") ||
                    ""
                  ).toLowerCase(),
                )
                .filter(Boolean),
            ),
          ]
            .sort()
            .slice(0, 20),
        })),
      }));
      setResult(
        confirmedSearchChanges(item.snapshot.index, indexed, current.complete),
      );
      setStatus(current.sources);
      setComplete(current.complete);
      setCheckedAt(new Date().toISOString());
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : t("A consulta falhou."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="saved-search-check">
      <button type="button" disabled={busy} onClick={() => void check()}>
        {busy
          ? t("A verificar novidades…")
          : t("Verificar novidades nesta pesquisa")}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div role="status">
          <strong>{t("Comparação com a página guardada")}</strong>
          <p className="saved-search-check-dates">
            {t("Índice guardado")}:{" "}
            {new Date(item.snapshot.queried_at).toLocaleString(getLocale())}
            {" · "}
            {t("Verificado")}: {new Date(checkedAt).toLocaleString(getLocale())}
          </p>
          <p>
            {result.added.length} {t("novas nesta página")} ·{" "}
            {result.changed.length} {t("com metadados ou fontes diferentes")}
            {complete && (
              <>
                {" · "}
                {result.absent.length} {t("já não presentes nesta página")}
              </>
            )}
          </p>
          {!complete && (
            <p>
              {t(
                "Consulta parcial: alterações e ausências não podem ser confirmadas enquanto uma fonte estiver indisponível.",
              )}
            </p>
          )}
          {status.some((source) => source.cached) && (
            <p>
              {t(
                "Uma fonte respondeu a partir da cache; os dados podem não ser atuais.",
              )}
            </p>
          )}
          {result.changed.map((entry, index) => (
            <section
              className="saved-search-change"
              key={`${entry.references[0]?.external_id ?? index}:${index}`}
            >
              <strong>
                {entry.title || entry.doi || t("Referência sem título")}
              </strong>
              <dl>
                {entry.changes.map((change, changeIndex) => (
                  <div key={`${change.field}:${change.source}:${changeIndex}`}>
                    <dt>
                      {t(change.field)}
                      {change.source ? ` · ${change.source}` : ""}
                    </dt>
                    <dd>
                      <span>
                        {t("Guardado")}: {change.before || "—"}
                      </span>
                      <span>
                        {t("Atual")}: {change.after || "—"}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          {result.added.map((entry, index) => (
            <p
              key={`added:${entry.references[0]?.external_id ?? index}:${index}`}
            >
              <strong>{t("Nova referência")}</strong> ·{" "}
              {entry.title || entry.doi || t("Referência sem título")}
            </p>
          ))}
          <small>
            {t(
              "A comparação abrange apenas a página e os filtros guardados. O índice original permanece intacto.",
            )}
          </small>
        </div>
      )}
    </div>
  );
}
