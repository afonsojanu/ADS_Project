import { t, useLanguage } from "./i18n";
import { type Dataset, sourceName } from "./metadata";
import { SaveDataset } from "./Collections";
import {
  datasetDescription,
  descriptionExcerpt,
  descriptionRanges,
  type FilterMode,
} from "./descriptionFilter";
export default function ResultTable({
  items,
  onOpen,
  descriptionQuery,
  descriptionMode = "all",
  scope = "page",
}: {
  items: Dataset[];
  onOpen: (item: Dataset) => void;
  descriptionQuery?: string;
  descriptionMode?: FilterMode;
  scope?: "page" | "loaded";
}) {
  useLanguage();
  return (
    <div
      className="catalogue-table-scroll"
      role="region"
      aria-label={t("Resultados em tabela")}
      tabIndex={0}
    >
      <table className="results-table">
        <caption>
          {t(
            scope === "loaded"
              ? "Índice unificado das páginas carregadas. Consulte a ficha para verificar os metadados e as fontes."
              : "Índice dos resultados desta página. Consulte a ficha para verificar os metadados e as fontes.",
          )}
        </caption>
        <thead>
          <tr>
            {[
              "Dataset e identificador",
              "Fonte",
              "Acesso",
              "Licença",
              "Ações",
            ].map((label) => (
              <th key={label} scope="col">
                {t(label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">
                <strong>
                  {item.title ??
                    item.sources.find((s) => s.title)?.title ??
                    t("Título não disponibilizado")}
                </strong>
                <small>
                  {item.doi ??
                    item.sources.map((s) => s.external_id).join(" · ")}
                </small>
                {descriptionQuery &&
                  (() => {
                    const description = datasetDescription(item);
                    if (!description) return null;
                    const excerpt = descriptionExcerpt(
                      description,
                      descriptionRanges(
                        description,
                        descriptionQuery,
                        descriptionMode,
                      ),
                      180,
                    );
                    return (
                      <span className="table-description-excerpt">
                        {excerpt.leading && "…"}
                        {excerpt.parts.map((part, index) =>
                          part.highlighted ? (
                            <mark key={index}>{part.text}</mark>
                          ) : (
                            <span key={index}>{part.text}</span>
                          ),
                        )}
                        {excerpt.trailing && "…"}
                      </span>
                    );
                  })()}
                {!!(item.conflicts.length || item.possible_matches.length) && (
                  <small className="metadata-note">
                    {t("Consulte as diferenças na ficha.")}
                  </small>
                )}
              </th>
              <td>
                {[
                  ...new Set(item.sources.map((s) => sourceName(s.source))),
                ].join(" · ")}
              </td>
              <td>
                {item.conflicts.includes("access")
                  ? t("Condições diferentes")
                  : (item.access ?? t("Não disponibilizado"))}
              </td>
              <td>
                {item.conflicts.includes("license")
                  ? t("Licenças diferentes")
                  : (item.license ?? t("Não disponibilizada"))}
              </td>
              <td>
                <div className="table-actions">
                  <button id={`view-${item.id}`} onClick={() => onOpen(item)}>
                    {t("Ver ficha")}
                    <span className="sr-only">: {item.title ?? item.id}</span>
                  </button>
                  <SaveDataset dataset={item} compact />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
