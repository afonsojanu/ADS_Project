import Relations from "./Relations";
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
}: {
  dataset: Dataset;
  onClose: () => void;
  refresh?: boolean;
}) {
  const [records, setRecords] = useState<Source[]>([]);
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
    const controller = new AbortController();
    let disposed = false;
    const timer = setTimeout(() => controller.abort(), 20000);
    setLoading(true);
    setWarnings([]);
    const pending = dataset.sources.map(async (ref) => {
      if (!["openaire", "zenodo"].includes(ref.source))
        throw new Error("Fonte desconhecida");
      const response = await fetch(
        `/api/sources/${ref.source}/datasets/${encodeURIComponent(ref.external_id)}`,
        { signal: controller.signal },
      );
      if (!response.ok) throw new Error("Fonte indisponível");
      return response.json() as Promise<Source>;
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
      <button onClick={onClose}>Voltar aos resultados</button>
      <h3 id={titleId} tabIndex={-1} ref={heading}>
        {dataset.title ??
          dataset.sources.find((s) => s.title)?.title ??
          "Dataset sem título disponibilizado"}
      </h3>
      <p>
        Metadados apresentados por fonte para conservar a proveniência e tornar
        diferenças visíveis.
      </p>
      {!refresh && (
        <p className="metadata-note">
          Metadados guardados na coleção; não foram atualizados nas fontes.
        </p>
      )}
      {loading && <p role="status">A consultar a ficha nas fontes…</p>}
      {!!warnings.length && (
        <p role="status" className="metadata-note">
          Não foi possível atualizar: {warnings.join(", ")}. Nessas fontes são
          apresentados os metadados obtidos na pesquisa.
        </p>
      )}
      {!loading &&
        records.map((ref) => (
          <article
            className="detail-card"
            key={`${ref.source}:${ref.external_id}`}
          >
            <p className="eyebrow">ORIGEM · {sourceName(ref.source)}</p>
            <h4>{ref.title ?? "Título não disponibilizado"}</h4>
            <p className="full-description">{plainText(ref.description)}</p>
            <dl>
              <dt>Identificador da fonte</dt>
              <dd>{ref.external_id}</dd>
              <dt>DOI</dt>
              <dd>
                {doiLink(ref.doi) ? (
                  <a href={doiLink(ref.doi)} target="_blank" rel="noreferrer">
                    {ref.doi}
                  </a>
                ) : (
                  "Não disponibilizado"
                )}
              </dd>
              <dt>Versão</dt>
              <dd>{ref.version ?? "Não disponibilizada"}</dd>
              <dt>Autores</dt>
              <dd>{ref.authors?.join(" · ") || "Não disponibilizados"}</dd>
              <dt>Temas</dt>
              <dd>{ref.subjects?.join(" · ") || "Não disponibilizados"}</dd>
              <dt>Licença</dt>
              <dd>{ref.license ?? "Não disponibilizada"}</dd>
              <dt>Acesso declarado</dt>
              <dd>{ref.access ?? "Não disponibilizado"}</dd>
            </dl>
            <Relations source={ref} />
            <h4>Distribuições</h4>
            {ref.distributions?.length ? (
              <ul className="distribution-list">
                {ref.distributions.map((file, index) => (
                  <li key={`${file.name}:${index}`}>
                    <strong>
                      {file.name ?? "Ficheiro sem nome disponibilizado"}
                    </strong>
                    <p>
                      {file.size_bytes != null
                        ? `${file.size_bytes.toLocaleString("pt-PT")} bytes`
                        : "Tamanho não disponibilizado"}{" "}
                      · acesso: {file.access ?? "não disponibilizado"}
                    </p>
                    <PrepareDistribution source={ref} name={file.name} />
                    {file.checksum && <p>Checksum: {file.checksum}</p>}
                    {file.access === "open" && safeLink(file.download_url) ? (
                      <a
                        href={safeLink(file.download_url)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Consultar ficheiro na origem
                        <span className="sr-only">
                          : {file.name} (nova janela)
                        </span>
                      </a>
                    ) : (
                      <p>Sem ligação pública de ficheiro disponibilizada.</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                Sem distribuições de ficheiros disponibilizadas por esta fonte.
                Consulte o registo original.
              </p>
            )}
            <p>
              Verifique a licença e as condições de acesso antes de reutilizar
              os dados. Acesso aberto não substitui autorização de reutilização.
            </p>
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
                    Abrir registo original · {sourceName(ref.source)}
                    <span className="sr-only"> (nova janela)</span>
                  </a>
                ))}
            </div>
          </article>
        ))}
    </section>
  );
}
