import { useState } from "react";
import { languageName, t, useLanguage } from "./i18n";

interface Answer {
  claims: {
    text: string;
    citations: {
      dataset_id: string;
      title: string;
      field: string;
      value: string;
      presence: "present" | "missing";
    }[];
  }[];
  collection_count: number;
  considered_count: number;
  detailed_count: number;
  model: string;
  overview: {
    total: number;
    decisions: { candidate: number; review: number; excluded: number };
    missing: { doi: number; license: number; access: number };
    conflicts: { license: number; access: number };
  };
}

const fieldLabels: Record<string, string> = {
  title: "Título",
  doi: "DOI",
  license: "Licença",
  access: "Acesso",
  subjects: "Temas",
  formats: "Formatos",
  description: "Descrição",
  sources: "Fontes",
  decision: "Decisão",
  reason: "Motivo da decisão",
  note: "Nota",
  tags: "Etiquetas",
};

export default function CollectionAssistant({
  collectionId,
  onOpen,
}: {
  collectionId: string;
  onOpen: (datasetId: string) => void;
}) {
  useLanguage();
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(value: string) {
    if (value.trim().length < 10) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(
        `/api/collections/${collectionId}/questions`,
        {
          method: "POST",
          signal: AbortSignal.timeout(100000),
          headers: { "Content-Type": "application/json", "X-ADS-Request": "1" },
          body: JSON.stringify({
            question: value.trim(),
            language: languageName(),
          }),
        },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          body.message || t("Não foi possível concluir a consulta local."),
        );
      }
      setResult(await response.json());
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : t("A consulta local falhou."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="collection-assistant"
      aria-labelledby="collection-assistant-title"
    >
      <div>
        <p className="eyebrow">{t("ASSISTÊNCIA LOCAL")}</p>
        <h3 id="collection-assistant-title">{t("Perguntar à coleção")}</h3>
        <p>
          {t(
            "O modelo recebe apenas os metadados e decisões guardados. A interpretação gerada pode conter erros; confirme as fontes originais.",
          )}
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <label htmlFor="collection-question">
          {t("O que pretende esclarecer?")}
        </label>
        <textarea
          id="collection-question"
          value={question}
          minLength={10}
          maxLength={400}
          required
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={t(
            "Por exemplo: que candidatos ainda têm a licença por confirmar?",
          )}
        />
        <button disabled={busy}>
          {busy ? t("A analisar…") : t("Consultar metadados guardados")}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div className="collection-assistant-answer" aria-live="polite">
          <h4>{t("Interpretação gerada, por verificar")}</h4>
          <ol className="collection-assistant-claims">
            {result.claims.map((claim, index) => (
              <li key={index}>
                <p>{claim.text}</p>
                <ul aria-label={t("Campos citados")}>
                  {claim.citations.map((citation, citationIndex) => (
                    <li
                      key={`${citation.dataset_id}:${citation.field}:${citationIndex}`}
                    >
                      <button onClick={() => onOpen(citation.dataset_id)}>
                        {citation.title || citation.dataset_id}
                      </button>
                      <span
                        className={
                          citation.presence === "missing" ? "is-missing" : ""
                        }
                      >
                        {t(fieldLabels[citation.field] || citation.field)}:{" "}
                        {citation.value || t("Campo não preenchido")}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <small>
            {t("Catálogo examinado")}: {result.considered_count}/
            {result.collection_count} · {t("Em detalhe")}:{" "}
            {result.detailed_count} · {result.model}
          </small>
          <div className="collection-assistant-overview">
            <h4>{t("Contagem verificada da coleção")}</h4>
            <p>
              {result.overview.total} {t("referências guardadas")} ·{" "}
              {result.overview.decisions.candidate} {t("candidatas")} ·{" "}
              {result.overview.decisions.review} {t("por rever")} ·{" "}
              {result.overview.decisions.excluded} {t("excluídas")}
            </p>
            <p>
              {t("Sem licença indicada")}: {result.overview.missing.license} ·{" "}
              {t("Sem acesso indicado")}: {result.overview.missing.access} ·{" "}
              {t("Sem DOI")}: {result.overview.missing.doi}
            </p>
            <small>
              {t(
                "O modelo recebe os campos principais de toda a coleção e mais detalhe de até oito referências relevantes. A resposta não examina ficheiros.",
              )}
            </small>
          </div>
          <p className="metadata-note">
            {t(
              "Os campos citados vêm dos metadados guardados; a ligação entre cada campo e a afirmação é proposta pelo modelo e exige confirmação na fonte original. Nenhum ficheiro é analisado.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
