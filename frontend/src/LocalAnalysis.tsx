import { useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { getLocale, languageName, t, useLanguage } from "./i18n";
import type { Dataset } from "./metadata";

type EvidenceField =
  | "title"
  | "doi"
  | "license"
  | "access"
  | "subjects"
  | "formats"
  | "description"
  | "sources";

interface Analysis {
  goal: string;
  focus_fields: EvidenceField[];
  assessments: {
    dataset_id: string;
    title: string;
    evidence: { field: EvidenceField; value: string }[];
    question: string;
    question_source: "model" | "fallback";
  }[];
  model: string;
  generated_at: string;
  basis: "saved_metadata";
}

interface Availability {
  status: "ready" | "unavailable" | "disabled" | "model_missing";
  model: string;
}

const fieldLabels: Record<EvidenceField, string> = {
  title: "Título",
  doi: "DOI",
  license: "Licença",
  access: "Acesso declarado",
  subjects: "Temas",
  formats: "Formato declarado",
  description: "Descrição",
  sources: "Origem",
};

export default function LocalAnalysis({
  collectionId,
  datasets,
}: {
  collectionId: string;
  datasets: Dataset[];
}) {
  useLanguage();
  const [goal, setGoal] = useState("");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [checking, setChecking] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const selection = datasets.map((dataset) => dataset.id).join(":");

  async function checkAvailability(signal?: AbortSignal) {
    setChecking(true);
    try {
      const response = await fetch("/api/ai/status", { signal });
      if (!response.ok) throw new Error("Unavailable");
      const value = (await response.json()) as Availability;
      if (!signal?.aborted) setAvailability(value);
    } catch {
      if (!signal?.aborted)
        setAvailability({ status: "unavailable", model: "" });
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void checkAvailability(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    request.current?.abort();
    setAnalysis(null);
    setError("");
    setBusy(false);
  }, [selection, collectionId]);

  async function run() {
    const next = new AbortController();
    request.current?.abort();
    request.current = next;
    setError("");
    setAnalysis(null);
    setBusy(true);
    try {
      const response = await fetch(
        `/api/collections/${collectionId}/analysis`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-ADS-Request": "1",
          },
          body: JSON.stringify({
            dataset_ids: datasets.map((dataset) => dataset.id),
            goal: goal.trim(),
            language: languageName(),
          }),
          signal: AbortSignal.any([next.signal, AbortSignal.timeout(100000)]),
        },
      );
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        throw new Error(
          detail.message ?? t("Não foi possível concluir a análise local."),
        );
      }
      const result = (await response.json()) as Analysis;
      if (!next.signal.aborted) setAnalysis(result);
    } catch (reason) {
      if (!next.signal.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : t("Não foi possível concluir a análise local."),
        );
    } finally {
      if (!next.signal.aborted) setBusy(false);
    }
  }

  const ready = availability?.status === "ready";
  return (
    <section className="local-analysis" aria-labelledby="local-analysis-title">
      <div className="local-analysis-heading">
        <div>
          <div className="local-analysis-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div>
            <h4 id="local-analysis-title">{t("Leitura assistida")}</h4>
            <p>
              {t(
                "Sugestões de critérios e perguntas para orientar a comparação dos metadados guardados.",
              )}
            </p>
          </div>
        </div>
        <span className={`local-analysis-status ${ready ? "is-ready" : ""}`}>
          {checking
            ? t("A verificar o modelo local")
            : ready
              ? t("Modelo local disponível")
              : t("Modelo local indisponível")}
        </span>
      </div>

      <form
        className="local-analysis-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy && goal.trim().length >= 10) void run();
        }}
      >
        <label htmlFor="analysis-goal">
          {t("Qual é o objetivo do estudo?")}
        </label>
        <div className="local-analysis-input-row">
          <textarea
            id="analysis-goal"
            value={goal}
            rows={2}
            minLength={10}
            maxLength={500}
            onChange={(event) => setGoal(event.target.value)}
            placeholder={t(
              "Ex.: identificar dados de precipitação reutilizáveis para treinar um modelo de previsão",
            )}
          />
          <button
            type="submit"
            disabled={!ready || busy || goal.trim().length < 10}
          >
            {busy ? t("A analisar…") : t("Analisar seleção")}
            {!busy && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </div>
        <p className="local-analysis-scope">
          {t(
            "São analisados apenas os metadados destas referências. Nenhum ficheiro é descarregado nem enviado para um serviço de IA externo.",
          )}
        </p>
      </form>

      {!ready && availability && (
        <p className="local-analysis-unavailable" role="status">
          {availability.status === "model_missing"
            ? t(
                "O serviço local está ativo, mas o modelo ainda não foi instalado.",
              )
            : t(
                "A análise fica disponível quando o modelo estiver ativo neste computador. A comparação de metadados continua disponível acima.",
              )}
          <button
            type="button"
            onClick={() => void checkAvailability()}
            disabled={checking}
          >
            <RotateCcw size={14} aria-hidden="true" /> {t("Verificar modelo")}
          </button>
        </p>
      )}
      {busy && (
        <div className="local-analysis-progress" role="status">
          <span />
          {t(
            "A ler os metadados selecionados. A primeira análise pode demorar um pouco mais.",
          )}
        </div>
      )}
      {error && (
        <p className="local-analysis-error" role="alert">
          {error}
          <button type="button" onClick={() => void run()} disabled={busy}>
            <RotateCcw size={14} aria-hidden="true" /> {t("Tentar novamente")}
          </button>
        </p>
      )}

      {analysis && (
        <div className="local-analysis-report" aria-live="polite">
          <div className="local-analysis-report-top">
            <span>{t("Leitura da seleção")}</span>
            <time dateTime={analysis.generated_at}>
              {new Date(analysis.generated_at).toLocaleString(getLocale(), {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </time>
          </div>
          <p className="local-analysis-summary">
            {t(
              "Para este objetivo, compare os campos sugeridos e confirme na origem aquilo que os metadados não mostram.",
            )}
          </p>
          <div
            className="local-analysis-focus"
            aria-label={t("Critérios sugeridos")}
          >
            {analysis.focus_fields.map((field) => (
              <span key={field}>{t(fieldLabels[field])}</span>
            ))}
          </div>
          <div className="local-analysis-assessments">
            {analysis.assessments.map((item, index) => (
              <article key={item.dataset_id}>
                <div className="local-analysis-item-title">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h5>{item.title}</h5>
                </div>
                <div className="local-analysis-evidence">
                  <strong>{t("Metadados guardados")}</strong>
                  <dl>
                    {item.evidence.map((fact) => (
                      <div key={fact.field}>
                        <dt>{t(fieldLabels[fact.field])}</dt>
                        <dd>
                          {fact.value === "—" ? t("Não indicado") : fact.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <p className="local-analysis-verify">
                  <strong>
                    {t(
                      item.question_source === "model"
                        ? "Pergunta para a fonte"
                        : "Pergunta de verificação",
                    )}
                  </strong>{" "}
                  {item.question}
                </p>
              </article>
            ))}
          </div>
          <p className="local-analysis-disclaimer">
            {t(
              "A IA sugere critérios e perguntas. Os valores acima vêm dos metadados guardados; confirme conteúdo e reutilização nas fontes originais.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
