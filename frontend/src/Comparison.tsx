import { t, useLanguage, getLocale } from "./i18n";
import { useRef, useState } from "react";
import { type Dataset, type Source, plainText, sourceName } from "./metadata";
import { valuesDiffer } from "./comparisonValues";
import DatasetDetail from "./DatasetDetail";
import LocalAnalysis from "./LocalAnalysis";
import { ArrowRight } from "lucide-react";
import type { ItemAnnotation } from "./Collections";

const missing = "Não disponibilizado";
const fields: { label: string; value: (source: Source) => string }[] = [
  { label: "Título", value: (s) => s.title || t(missing) },
  { label: "DOI", value: (s) => s.doi || t(missing) },
  { label: "Versão", value: (s) => s.version || t(missing) },
  { label: "Temas", value: (s) => s.subjects?.join(" · ") || t(missing) },
  { label: "Autores", value: (s) => s.authors?.join(" · ") || t(missing) },
  {
    label: "Formato declarado",
    value: (s) =>
      s.distributions?.map((d) => d.format || t(missing)).join(" · ") ||
      t(missing),
  },
  { label: "Licença", value: (s) => s.license || t(missing) },
  { label: "Acesso declarado", value: (s) => s.access || t(missing) },
  {
    label: "Ficheiros",
    value: (s) =>
      s.distributions
        ?.map((d) => d.name || t("Nome não disponibilizado"))
        .join(" · ") || t(missing),
  },
  {
    label: "Tamanho dos ficheiros",
    value: (s) =>
      s.distributions
        ?.map((d) =>
          d.size_bytes == null
            ? t(missing)
            : `${d.size_bytes.toLocaleString(getLocale())} bytes`,
        )
        .join(" · ") || t(missing),
  },
  {
    label: "Descrição",
    value: (s) => (s.description ? plainText(s.description) : t(missing)),
  },
];

export default function Comparison({
  items,
  collectionId,
  annotations,
}: {
  items: Dataset[];
  collectionId: string;
  annotations?: Record<string, ItemAnnotation>;
}) {
  useLanguage();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [opened, setOpened] = useState(false);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [candidatesOnly, setCandidatesOnly] = useState(false);
  const [detail, setDetail] = useState<Dataset | null>(null);
  const eligible = candidatesOnly
    ? items.filter((item) => annotations?.[item.id]?.decision === "candidate")
    : items;
  const current = selected.filter((id) =>
    eligible.some((item) => item.id === id),
  );
  const datasets = eligible.filter((item) => current.includes(item.id));
  const priority = [
    "Licença",
    "Acesso declarado",
    "Formato declarado",
    "Ficheiros",
    "Tamanho dos ficheiros",
    "Temas",
    "Autores",
    "DOI",
    "Versão",
    "Título",
    "Descrição",
  ];
  const rows = [...fields]
    .sort((a, b) => priority.indexOf(a.label) - priority.indexOf(b.label))
    .map((field) => ({
      ...field,
      different: valuesDiffer(
        datasets.map((item) => item.sources),
        field.value,
      ),
    }));
  const differenceCount = rows.filter((row) => row.different).length;
  function toggle(id: string) {
    setSelected(
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
    setDetail(null);
  }
  return (
    <section className="comparison" aria-labelledby="comparison-title">
      <div className="comparison-intro">
        <div>
          <h3 id="comparison-title">{t("Comparar a seleção")}</h3>
          <p>
            {t(
              "Escolha entre dois e quatro datasets desta coleção. Cada valor conserva a sua fonte; não é atribuído um ranking automático.",
            )}
          </p>
        </div>
        <div className="comparison-selection-meter" aria-live="polite">
          <strong>{current.length}</strong>
          <span>{t("referências selecionadas")}</span>
          <small>{t("máximo de quatro")}</small>
        </div>
      </div>
      <fieldset className="comparison-choices">
        <legend>{t("Datasets para comparar")}</legend>
        {!!items.some(
          (item) => annotations?.[item.id]?.decision === "candidate",
        ) && (
          <label>
            <input
              type="checkbox"
              checked={candidatesOnly}
              onChange={(event) => {
                const next = event.target.checked;
                setCandidatesOnly(next);
                if (next)
                  setSelected((previous) =>
                    previous.filter(
                      (id) => annotations?.[id]?.decision === "candidate",
                    ),
                  );
                setOpened(false);
                setDetail(null);
              }}
            />
            {t("Mostrar apenas candidatos")}
          </label>
        )}
        {eligible.map((item) => (
          <label key={item.id}>
            <input
              type="checkbox"
              checked={current.includes(item.id)}
              disabled={!current.includes(item.id) && current.length >= 4}
              onChange={() => toggle(item.id)}
            />
            {item.title ?? item.sources.find((s) => s.title)?.title ?? item.id}
          </label>
        ))}
        {!items.length && (
          <p>{t("Guarde datasets na coleção para os comparar.")}</p>
        )}
      </fieldset>
      <button
        className="comparison-open"
        type="button"
        disabled={datasets.length < 2}
        onClick={() => {
          setOpened(true);
          setDetail(null);
        }}
      >
        {t("Comparar datasets (")}
        {datasets.length})
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      {opened && datasets.length < 2 && (
        <p role="status">
          {t(
            "Selecione pelo menos dois datasets para apresentar a comparação.",
          )}
        </p>
      )}
      {opened && datasets.length >= 2 && (
        <>
          <p className="metadata-note">
            {t(
              "Comparação dos metadados guardados. “Não disponibilizado” significa desconhecido; não significa “não aplicável”. Não são inferidos formatos, qualidade ou permissões a partir de nomes de ficheiros.",
            )}
          </p>
          <div className="comparison-toolbar">
            <div>
              <p>
                <strong>
                  {t("{0} campos com valores diferentes", differenceCount)}
                </strong>
                <span>
                  {t(
                    "Diferenças nos metadados apresentados, não uma avaliação da qualidade dos dados.",
                  )}
                </span>
              </p>
            </div>
            <label className="comparison-difference-toggle">
              <input
                type="checkbox"
                checked={onlyDifferences}
                onChange={(event) => setOnlyDifferences(event.target.checked)}
              />
              {t("Mostrar apenas diferenças")}
            </label>
          </div>
          {onlyDifferences && differenceCount === 0 && (
            <p role="status">
              {t(
                "Os valores apresentados coincidem. Campos desconhecidos continuam por confirmar.",
              )}
            </p>
          )}
          <LocalAnalysis collectionId={collectionId} datasets={datasets} />
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label={t(
              "Tabela de comparação; desloque horizontalmente se necessário",
            )}
          >
            <table style={{ minWidth: `${160 + datasets.length * 270}px` }}>
              <caption>
                {t("Metadados dos ")}
                {datasets.length}
                {t(" datasets selecionados")}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{t("Campo")}</th>
                  {datasets.map((item) => (
                    <th scope="col" key={item.id}>
                      {item.title ?? item.id}
                      <button
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setDetail(item);
                        }}
                      >
                        {t("Abrir ficha guardada")}
                        <span className="sr-only">
                          : {item.title ?? item.id}
                        </span>
                      </button>
                      <button
                        className="secondary-action"
                        onClick={() => toggle(item.id)}
                      >
                        {t("Retirar da comparação")}
                        <span className="sr-only">
                          : {item.title ?? item.id}
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{t("Proveniência")}</th>
                  {datasets.map((item) => (
                    <td key={item.id}>
                      {item.sources.map((s) => (
                        <p key={`${s.source}:${s.external_id}`}>
                          {sourceName(s.source)} · {s.external_id}
                        </p>
                      ))}
                    </td>
                  ))}
                </tr>
                {rows
                  .filter((field) => !onlyDifferences || field.different)
                  .map((field) => (
                    <tr
                      key={field.label}
                      className={
                        field.different ? "comparison-different-row" : undefined
                      }
                    >
                      <th scope="row">
                        {t(field.label)}
                        {field.different && (
                          <span className="comparison-difference-badge">
                            {t("Difere")}
                          </span>
                        )}
                      </th>
                      {datasets.map((item) => (
                        <td key={item.id}>
                          {item.sources.map((s) => (
                            <div
                              className="comparison-value"
                              key={`${s.source}:${s.external_id}`}
                            >
                              <span className="eyebrow">
                                {sourceName(s.source)}
                              </span>
                              {field.label === "Descrição" &&
                              field.value(s).length > 240 ? (
                                <div>
                                  <p>{field.value(s).slice(0, 240)}…</p>
                                  <details className="comparison-description">
                                    <summary>
                                      {t("Ler descrição completa")}
                                    </summary>
                                    <p>{field.value(s)}</p>
                                  </details>
                                </div>
                              ) : (
                                <p>{field.value(s)}</p>
                              )}
                            </div>
                          ))}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {detail && (
            <DatasetDetail
              dataset={detail}
              refresh={false}
              onClose={() => {
                setDetail(null);
                requestAnimationFrame(() => trigger.current?.focus());
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
