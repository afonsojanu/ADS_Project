import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, FileText, Search, X } from "lucide-react";
import { getLocale, t, useLanguage } from "./i18n";
import {
  type Dataset,
  doiLink,
  plainText,
  safeLink,
  sourceName,
} from "./metadata";
import { collectionBibtex } from "./citations";
import type { ItemAnnotation } from "./Collections";
import ReferenceRefresh from "./ReferenceRefresh";
import DecisionHistory from "./DecisionHistory";

const emptyAnnotation: ItemAnnotation = {
  note: null,
  tags: [],
  decision: "review",
  decision_reason: null,
};
const decisionLabels = {
  review: "Por avaliar",
  candidate: "Candidato",
  excluded: "Excluído",
} as const;

interface Props {
  collectionId: string;
  collectionName: string;
  studyObjective?: string;
  items: Dataset[];
  annotations: Record<string, ItemAnnotation>;
  onOpen: (item: Dataset) => void;
  onRemove: (id: string) => void;
  onSaveAnnotation: (id: string, value: ItemAnnotation) => Promise<boolean>;
  busy: boolean;
}

function DossierNote({
  annotation,
  busy,
  onSave,
}: {
  annotation: ItemAnnotation;
  busy: boolean;
  onSave: (value: ItemAnnotation) => Promise<boolean>;
}) {
  const [note, setNote] = useState(annotation.note ?? "");
  const [tagsText, setTagsText] = useState(annotation.tags.join(", "));
  const [decision, setDecision] = useState(annotation.decision ?? "review");
  const [decisionReason, setDecisionReason] = useState(
    annotation.decision_reason ?? "",
  );
  const [error, setError] = useState("");
  return (
    <form
      className="library-dossier-note"
      onSubmit={async (event) => {
        event.preventDefault();
        const tags = tagsText
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean);
        if (
          tags.length > 12 ||
          tags.some((tag) => tag.length > 32) ||
          new Set(tags.map((tag) => tag.toLocaleLowerCase())).size !==
            tags.length
        ) {
          setError(
            t("Use até 12 etiquetas distintas, com 32 caracteres cada."),
          );
          return;
        }
        if (decision === "excluded" && !decisionReason.trim()) {
          setError(t("Indique porque excluiu esta referência."));
          return;
        }
        setError("");
        await onSave({
          note: note.trim() || null,
          tags,
          decision,
          decision_reason: decisionReason.trim() || null,
        });
      }}
    >
      <h5>{t("Notas do dossiê")}</h5>
      <label>
        {t("Decisão de seleção")}
        <select
          value={decision}
          onChange={(event) =>
            setDecision(event.target.value as ItemAnnotation["decision"])
          }
        >
          {Object.entries(decisionLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Fundamento da decisão")}
        <textarea
          value={decisionReason}
          maxLength={2000}
          onChange={(event) => setDecisionReason(event.target.value)}
          placeholder={t("Evidência a favor, dúvidas ou motivo de exclusão")}
        />
      </label>
      <label>
        {t("Decisão e contexto")}
        <textarea
          value={note}
          maxLength={5000}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t(
            "Porque guardou esta referência? O que falta verificar?",
          )}
        />
      </label>
      <label>
        {t("Etiquetas")}
        <input
          value={tagsText}
          maxLength={396}
          onChange={(event) => setTagsText(event.target.value)}
          placeholder={t("Ex.: clima, por rever")}
        />
      </label>
      <p>
        {t(
          "Separe as etiquetas por vírgulas. Só são guardados textos e metadados.",
        )}
      </p>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={busy}>
        {t("Guardar notas")}
      </button>
    </form>
  );
}

function exportBibliography(items: Dataset[]) {
  const file = new Blob([collectionBibtex(items)], {
    type: "application/x-bibtex;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ads-referencias.bib";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportDecisionReport(
  collectionName: string,
  studyObjective: string | undefined,
  items: Dataset[],
  annotations: Record<string, ItemAnnotation>,
) {
  const sections = (["candidate", "review", "excluded"] as const).map(
    (decision) => {
      const records = items.filter(
        (item) => (annotations[item.id]?.decision ?? "review") === decision,
      );
      return `${t(decisionLabels[decision]).toUpperCase()} (${records.length})\n\n${
        records
          .map((item) => {
            const annotation = annotations[item.id] ?? emptyAnnotation;
            return `${titleOf(item)}\nDOI: ${item.doi ?? t("Não indicado")}\n${t("Fonte")}: ${item.sources.map((source) => sourceName(source.source)).join(", ")}\n${t("Fundamento")}: ${annotation.decision_reason ?? t("Por documentar")}\n${t("Notas")}: ${annotation.note ?? t("Sem notas")}`;
          })
          .join("\n") || t("Sem referências.")
      }`;
    },
  );
  const text = `${t("Registo de decisões da coleção")}\n${collectionName}\n\n${t("Objetivo do estudo")}: ${studyObjective || t("Por documentar")}\n\n${t("Índice de metadados. As decisões são do investigador; os ficheiros permanecem nas fontes originais.")}\n\n${sections.join("\n\n")}\n`;
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "ads-decisoes.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function titleOf(item: Dataset) {
  return (
    item.title ??
    item.sources.find((source) => source.title)?.title ??
    t("Título não disponibilizado")
  );
}

function authorsOf(item: Dataset) {
  return [...new Set(item.sources.flatMap((source) => source.authors ?? []))];
}

function fileSize(bytes: number | null | undefined) {
  if (bytes == null) return "";
  const unit = bytes >= 1048576 ? "MiB" : "KiB";
  const value = bytes / (unit === "MiB" ? 1048576 : 1024);
  return `${value.toLocaleString(getLocale(), { maximumFractionDigits: 1 })} ${unit}`;
}

export default function ReferenceLibrary({
  collectionId,
  collectionName,
  studyObjective,
  items,
  annotations,
  onOpen,
  onRemove,
  onSaveAnnotation,
  busy,
}: Props) {
  useLanguage();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return items;
    return items.filter((item) =>
      [
        titleOf(item),
        item.doi,
        annotations[item.id]?.note,
        ...(annotations[item.id]?.tags ?? []),
        ...authorsOf(item),
        ...item.sources.map((source) => source.source),
      ]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(needle)),
    );
  }, [items, query, annotations]);
  const selected =
    filtered.find((item) => item.id === selectedId) ?? filtered[0];
  useEffect(() => {
    if (selectedId && !items.some((item) => item.id === selectedId))
      setSelectedId(null);
  }, [items, selectedId]);

  return (
    <section className="reference-library" aria-labelledby="library-title">
      <div className="library-heading">
        <div>
          <p className="library-kicker">{t("BIBLIOTECA DE REFERÊNCIAS")}</p>
          <h3 id="library-title">{t("Referências da coleção")}</h3>
          <p>
            {t(
              "Registos e ligações guardados para voltar às fontes quando precisar. Nenhum ficheiro foi descarregado para a coleção.",
            )}
          </p>
        </div>
        <div className="library-heading-actions">
          <span className="library-count">
            {items.length}{" "}
            {t(items.length === 1 ? "referência" : "referências")}
          </span>
          {!!items.length && (
            <>
              <button
                type="button"
                onClick={() =>
                  exportDecisionReport(
                    collectionName,
                    studyObjective,
                    items,
                    annotations,
                  )
                }
              >
                {t("Exportar decisões")}
              </button>
              <button type="button" onClick={() => exportBibliography(items)}>
                {t("Exportar citações BibTeX")}
              </button>
            </>
          )}
        </div>
      </div>
      <div className="library-storage-note" role="note">
        <div>
          <strong>{t("Guardado na coleção")}</strong>
          <span>{t("Referências, metadados e ligações")}</span>
        </div>
        <div>
          <strong>{t("Consultado na origem")}</strong>
          <span>{t("Ficheiros e versões publicados pelo repositório")}</span>
        </div>
      </div>
      {items.length > 0 && (
        <>
          <label className="library-search">
            <Search size={18} aria-hidden="true" />
            <span className="sr-only">{t("Filtrar referências")}</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Filtrar por título, autor, DOI ou fonte")}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("Limpar filtro")}
              >
                <X size={16} />
              </button>
            )}
          </label>
          <div className="library-workbench">
            <div
              className="library-index"
              aria-label={t("Referências guardadas")}
            >
              <div className="library-index-head" aria-hidden="true">
                <span>{t("Referência")}</span>
                <span>{t("Origem")}</span>
              </div>
              {filtered.length ? (
                filtered.map((item, index) => (
                  <button
                    key={item.id}
                    className="library-record"
                    type="button"
                    aria-pressed={selected?.id === item.id}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span className="library-record-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="library-record-main">
                      <strong>{titleOf(item)}</strong>
                      <em
                        className={`library-decision is-${annotations[item.id]?.decision ?? "review"}`}
                      >
                        {t(
                          decisionLabels[
                            annotations[item.id]?.decision ?? "review"
                          ],
                        )}
                      </em>
                      <small>
                        {authorsOf(item).slice(0, 2).join(" · ") ||
                          item.doi ||
                          t("Autoria não indicada")}
                      </small>
                    </span>
                    <span className="library-record-source">
                      {item.sources
                        .map((source) => sourceName(source.source))
                        .join(" / ")}
                    </span>
                  </button>
                ))
              ) : (
                <p className="library-no-results">
                  {t("Nenhuma referência corresponde ao filtro.")}
                </p>
              )}
            </div>
            {selected && (
              <aside
                key={selected.id}
                className="library-inspector"
                aria-label={t("Detalhe da referência selecionada")}
              >
                <div className="library-inspector-top">
                  <span>{t("REGISTO GUARDADO")}</span>
                  <span>
                    {selected.sources.length}{" "}
                    {t(selected.sources.length === 1 ? "fonte" : "fontes")}
                  </span>
                </div>
                <h4>{titleOf(selected)}</h4>
                <p className="library-authors">
                  {authorsOf(selected).join(" · ") || t("Autoria não indicada")}
                </p>
                <dl className="library-facts">
                  <div>
                    <dt>DOI</dt>
                    <dd>
                      {selected.doi && doiLink(selected.doi) ? (
                        <a
                          href={doiLink(selected.doi)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {selected.doi}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      ) : (
                        (selected.doi ?? t("Não indicado"))
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Licença")}</dt>
                    <dd>
                      {selected.conflicts?.includes("license") ? (
                        <>
                          <strong>
                            {t("Licenças divergentes — confirmar nas fontes")}
                          </strong>
                          {selected.sources.map((source) => (
                            <span
                              key={`${source.source}:${source.external_id}`}
                              className="library-license-source"
                            >
                              {sourceName(source.source)}:{" "}
                              {source.license ?? t("Não indicada")}
                            </span>
                          ))}
                        </>
                      ) : (
                        (selected.license ??
                        selected.sources.find((source) => source.license)
                          ?.license ??
                        t("Não indicada"))
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Versão")}</dt>
                    <dd>
                      {selected.version ??
                        selected.sources.find((source) => source.version)
                          ?.version ??
                        t("Não indicada")}
                    </dd>
                  </div>
                </dl>
                {selected.description && (
                  <p className="library-abstract">
                    {plainText(selected.description)}
                  </p>
                )}
                <DossierNote
                  annotation={annotations[selected.id] ?? emptyAnnotation}
                  busy={busy}
                  onSave={(value) => onSaveAnnotation(selected.id, value)}
                />
                <DecisionHistory
                  collectionId={collectionId}
                  datasetId={selected.id}
                  annotation={annotations[selected.id] ?? emptyAnnotation}
                />
                <div className="library-access">
                  <h5>{t("Aceder à fonte")}</h5>
                  {selected.sources
                    .flatMap((source) =>
                      source.landing_urls.map((url) => ({ source, url })),
                    )
                    .filter(({ url }) => safeLink(url))
                    .map(({ source, url }) => (
                      <a
                        key={`${source.source}:${url}`}
                        href={safeLink(url)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {sourceName(source.source)}{" "}
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    ))}
                  {!selected.sources.some((source) =>
                    source.landing_urls.some((url) => safeLink(url)),
                  ) && (
                    <p>
                      {t("Ligação ao registo original não disponibilizada.")}
                    </p>
                  )}
                </div>
                <div className="library-files">
                  <h5>{t("Ficheiros na origem")}</h5>
                  {selected.sources.flatMap((source) =>
                    (source.distributions ?? []).map((file) => ({
                      source,
                      file,
                    })),
                  ).length ? (
                    selected.sources
                      .flatMap((source) =>
                        (source.distributions ?? []).map((file) => ({
                          source,
                          file,
                        })),
                      )
                      .map(({ source, file }, index) => (
                        <div
                          className="library-file"
                          key={`${source.source}:${file.name ?? "file"}:${index}`}
                        >
                          <FileText size={16} aria-hidden="true" />
                          <span>
                            <strong>
                              {file.name ?? t("Ficheiro sem nome")}
                            </strong>
                            <small>
                              {sourceName(source.source)}
                              {file.format ? ` · ${file.format}` : ""}
                              {file.size_bytes != null
                                ? ` · ${fileSize(file.size_bytes)}`
                                : ""}
                            </small>
                          </span>
                          {file.access === "open" &&
                          safeLink(file.download_url) ? (
                            <a
                              href={safeLink(file.download_url)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`${t("Abrir ficheiro na origem")}: ${file.name ?? t("Ficheiro sem nome")}`}
                            >
                              {t("Ver na origem")}
                              <ArrowUpRight size={15} aria-hidden="true" />
                            </a>
                          ) : (
                            <small>{t("Sem acesso direto")}</small>
                          )}
                        </div>
                      ))
                  ) : (
                    <p>
                      {t(
                        "Esta fonte não indicou ficheiros para acesso direto.",
                      )}
                    </p>
                  )}
                </div>
                <ReferenceRefresh key={selected.id} item={selected} />
                <div className="library-actions">
                  <button type="button" onClick={() => onOpen(selected)}>
                    {t("Ver ficha completa")}
                  </button>
                  <button
                    type="button"
                    className="library-remove"
                    disabled={busy}
                    onClick={() => onRemove(selected.id)}
                  >
                    {t("Retirar da coleção")}
                  </button>
                </div>
                <p className="library-caveat">
                  {t(
                    "As ligações apontam para o repositório original. A disponibilidade dos ficheiros pode mudar na fonte.",
                  )}
                </p>
              </aside>
            )}
          </div>
        </>
      )}
    </section>
  );
}
