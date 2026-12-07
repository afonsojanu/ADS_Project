import { t, useLanguage, getLocale } from "./i18n";
import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  Database,
  Link2,
} from "lucide-react";
import Relations from "./Relations";
import SuitabilityPanel from "./SuitabilityPanel";
import { PrepareDistribution } from "./Preparation";
import { useEffect, useId, useRef, useState } from "react";
import {
  type Dataset,
  type Source,
  plainText,
  safeLink,
  sourceName,
  doiLink,
} from "./metadata";

export default function DatasetDetail({
  dataset,
  onClose,
  refresh = true,
  researchContext,
}: {
  dataset: Dataset;
  onClose: () => void;
  refresh?: boolean;
  researchContext?: { collectionId: string; datasetId: string };
}) {
  useLanguage();
  const [records, setRecords] = useState<Source[]>(dataset.sources);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (!refresh) {
      setRecords(dataset.sources);
      setLoading(false);
      setWarnings([]);
      return;
    }
    setRecords(dataset.sources);
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setWarnings([]);
    const pending = dataset.sources.map(async (ref) => {
      if (!["openaire", "zenodo"].includes(ref.source))
        throw new Error(t("Fonte desconhecida"));
      const response = await fetch(
        `/api/sources/${ref.source}/datasets/${encodeURIComponent(ref.external_id)}`,
        { signal: controller.signal },
      );
      if (!response.ok) throw new Error(t("Fonte indisponível"));
      const record = (await response.json()) as Source;
      if (!disposed)
        setRecords((current) =>
          current.map((value, index) =>
            index === dataset.sources.indexOf(ref) ? record : value,
          ),
        );
      return record;
    });
    Promise.allSettled(pending)
      .then((results) => {
        if (disposed) return;
        const missing: string[] = [];
        setRecords(
          results.map((result, index) => {
            if (result.status === "fulfilled") return result.value;
            missing.push(sourceName(dataset.sources[index].source));
            return dataset.sources[index];
          }),
        );
        setWarnings(missing);
        setLoading(false);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [dataset, refresh]);
  return (
    <section className="dataset-detail" aria-labelledby={titleId}>
      <button className="detail-back" onClick={onClose}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t("Voltar aos resultados")}
      </button>
      <div className="detail-intro">
        <p className="eyebrow">{t("CONHECER O DATASET")}</p>
        <h3 id={titleId} tabIndex={-1} ref={heading}>
          {dataset.title ??
            dataset.sources.find((s) => s.title)?.title ??
            t("Dataset sem título disponibilizado")}
        </h3>
        <p>
          {t(
            "Da origem aos ficheiros: o contexto para decidir o que utilizar.",
          )}
        </p>
        <div className="detail-source-chips">
          {dataset.sources.map((ref) => (
            <span key={`${ref.source}:${ref.external_id}`}>
              <Database size={14} aria-hidden="true" />
              {sourceName(ref.source)}
            </span>
          ))}
        </div>
      </div>
      <p className="filter-note">
        {t(
          "Metadados apresentados por fonte para conservar a proveniência e tornar diferenças visíveis.",
        )}
      </p>
      {!refresh && (
        <p className="metadata-note">
          {t(
            "Metadados guardados na coleção; não foram atualizados nas fontes.",
          )}
        </p>
      )}
      {loading && (
        <p role="status" className="detail-refresh">
          {t("A consultar a ficha nas fontes…")}{" "}
          {t(
            "Pode consultar os metadados disponíveis enquanto a atualização decorre.",
          )}
        </p>
      )}
      {!!warnings.length && (
        <p role="status" className="metadata-note">
          {t("Não foi possível atualizar: ")}
          {warnings.join(", ")}
          {t(
            ". Nessas fontes são apresentados os metadados obtidos na pesquisa.",
          )}
        </p>
      )}
      <SuitabilityPanel sources={records} />
      {records.map((ref) => {
        const description = plainText(ref.description);
        const files = ref.distributions ?? [];
        return (
          <article
            className="detail-card source-dossier"
            key={`${ref.source}:${ref.external_id}`}
          >
            <header className="source-dossier-header">
              <div>
                <p className="eyebrow">
                  {t("ORIGEM · ")}
                  {sourceName(ref.source)}
                </p>
                <h4>{ref.title ?? t("Título não disponibilizado")}</h4>
              </div>
              <div className="dataset-links">
                {ref.landing_urls
                  .filter((url) => safeLink(url))
                  .map((url) => (
                    <a
                      key={url}
                      href={safeLink(url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("Abrir registo original · ")}
                      {sourceName(ref.source)}
                      <ArrowUpRight size={15} aria-hidden="true" />
                      <span className="sr-only">{t(" (nova janela)")}</span>
                    </a>
                  ))}
              </div>
            </header>
            <dl className="detail-key-facts">
              <div>
                <dt>{t("Licença")}</dt>
                <dd>{ref.license ?? t("Não disponibilizada")}</dd>
              </div>
              <div>
                <dt>{t("Acesso declarado")}</dt>
                <dd>{ref.access ?? t("Não disponibilizado")}</dd>
              </div>
              <div>
                <dt>{t("Ficheiros disponibilizados")}</dt>
                <dd>
                  {files.length
                    ? t("{0} ficheiro(s)", files.length)
                    : t("Não disponibilizados")}
                </dd>
              </div>
            </dl>
            <div className="dossier-context">
              <div>
                <h5>{t("Sobre estes dados")}</h5>
                <p className="full-description">
                  {description.length > 700
                    ? description.slice(0, 700)
                    : description}
                </p>
                {description.length > 700 && (
                  <details className="detail-disclosure">
                    <summary>{t("Continuar a ler a descrição")}</summary>
                    <p className="full-description">{description.slice(700)}</p>
                  </details>
                )}
              </div>
              <dl className="dossier-context-facts">
                <dt>{t("Autores")}</dt>
                <dd>{ref.authors?.join(" · ") || t("Não disponibilizados")}</dd>
                <dt>{t("Temas")}</dt>
                <dd>
                  {ref.subjects?.join(" · ") || t("Não disponibilizados")}
                </dd>
                <dt>{t("Versão")}</dt>
                <dd>{ref.version ?? t("Não disponibilizada")}</dd>
              </dl>
            </div>
            <section
              className="dossier-files"
              aria-label={t("Ficheiros · {0}", sourceName(ref.source))}
            >
              <div className="dossier-section-heading">
                <FileText size={20} aria-hidden="true" />
                <div>
                  <h4>{t("Ficheiros e preparação")}</h4>
                  <p>
                    {t(
                      "Consulte o que a fonte disponibiliza antes de preparar os dados.",
                    )}
                  </p>
                </div>
              </div>
              {files.length ? (
                <ul className="distribution-list dossier-file-list">
                  {files.map((file, index) => (
                    <li key={`${file.name}:${index}`}>
                      <div className="dossier-file-title">
                        <FileText size={17} aria-hidden="true" />
                        <strong>
                          {file.name ?? t("Ficheiro sem nome disponibilizado")}
                        </strong>
                      </div>
                      <p>
                        {file.size_bytes != null
                          ? `${file.size_bytes.toLocaleString(getLocale())} bytes`
                          : t("Tamanho não disponibilizado")}{" "}
                        {t("· acesso: ")}
                        {file.access ?? t("não disponibilizado")}
                      </p>
                      <div className="dossier-file-actions">
                        <PrepareDistribution
                          source={ref}
                          file={file}
                          researchContext={researchContext}
                        />
                        {file.access === "open" &&
                        safeLink(file.download_url) ? (
                          <a
                            href={safeLink(file.download_url)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t("Consultar ficheiro na origem")}
                            <span className="sr-only">
                              : {file.name}
                              {t(" (nova janela)")}
                            </span>
                          </a>
                        ) : (
                          <p>
                            {t(
                              "Sem ligação pública de ficheiro disponibilizada.",
                            )}
                          </p>
                        )}
                      </div>
                      {file.checksum && (
                        <details className="detail-disclosure">
                          <summary>{t("Ver checksum do ficheiro")}</summary>
                          <p>Checksum: {file.checksum}</p>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="dossier-empty">
                  <FileText size={24} aria-hidden="true" />
                  <p>
                    {t(
                      "Sem distribuições de ficheiros disponibilizadas por esta fonte. Consulte o registo original.",
                    )}
                  </p>
                </div>
              )}
              <p className="filter-note">
                {t(
                  "Verifique a licença e as condições de acesso antes de reutilizar os dados. Acesso aberto não substitui autorização de reutilização.",
                )}
              </p>
            </section>
            <div className="dossier-relations">
              <Link2 size={20} aria-hidden="true" />
              <Relations source={ref} />
            </div>
            <details className="detail-disclosure dossier-identifiers">
              <summary>{t("Identificadores e detalhes técnicos")}</summary>
              <dl>
                <dt>{t("Identificador da fonte")}</dt>
                <dd>{ref.external_id}</dd>
                <dt>DOI</dt>
                <dd>
                  {doiLink(ref.doi) ? (
                    <a href={doiLink(ref.doi)} target="_blank" rel="noreferrer">
                      {ref.doi}
                    </a>
                  ) : (
                    t("Não disponibilizado")
                  )}
                </dd>
              </dl>
            </details>
          </article>
        );
      })}
    </section>
  );
}
