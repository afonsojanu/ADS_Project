import ConfirmAction from "./ConfirmAction";
import { useEffect, useRef, useState } from "react";
import { t, useLanguage, getLocale } from "./i18n";
import { preparationRequest, type Prepared } from "./Preparation";

type Task = "classification" | "regression" | "unsupervised";
export interface SuggestedCleaning {
  columns: string[];
  drop_duplicates: boolean;
  missing_policy: "keep" | "drop" | "constant";
  constant: string;
}
interface Context {
  task: Task;
  target: string | null;
}
interface Decision {
  id: string;
  choice: "accept" | "reject" | "defer";
  note: string;
}
interface Metrics {
  rows: number;
  columns: number;
  duplicate_rows: number;
  missing_cells: number;
}
interface Diagnosis {
  method: string;
  context: Context;
  cleaning_revision: number;
  split_revision: number;
  recommendations: {
    id: string;
    title: string;
    category: string;
    evidence: Record<string, unknown>;
    reason: string;
    risk: string;
    cleaning_plan: SuggestedCleaning | null;
  }[];
  evaluation: { before: Metrics; after: Metrics };
  scope: string;
  evaluation_limit: string;
}
interface Review {
  version: number;
  created_at: string;
  content: Diagnosis & { decisions: Decision[] };
}
export default function PreparationAdvice({
  current,
  disabled,
  onChoosePlan,
}: {
  current: Prepared;
  disabled: boolean;
  onChoosePlan: (plan: SuggestedCleaning) => void;
}) {
  useLanguage();
  const [context, setContext] = useState<Context>(() => ({
    task: (current.parameters.split?.task as Task) ?? "unsupervised",
    target: current.parameters.split?.target ?? null,
  }));
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null),
    [reviews, setReviews] = useState<Review[]>([]),
    [decisions, setDecisions] = useState<Decision[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState("");
  const [pendingContext, setPendingContext] = useState<Context | null>(null);
  const [savedDraft, setSavedDraft] = useState("");
  const reviewGeneration = useRef(0);
  const changing = useRef(false),
    controller = useRef<AbortController | null>(null);
  const cleanRevision = current.provenance.cleaning_revision ?? 0,
    splitRevision = current.provenance.split_revision ?? 0;
  const outdated =
    !!diagnosis &&
    (diagnosis.cleaning_revision !== cleanRevision ||
      diagnosis.split_revision !== splitRevision);
  const previous = reviews[0];
  const path = "/api/preparations/" + current.id;
  useEffect(() => {
    const signal = new AbortController();
    const generation = reviewGeneration.current;
    preparationRequest<Review[]>(path + "/reviews", { signal: signal.signal })
      .then((values) => {
        if (!signal.signal.aborted && generation === reviewGeneration.current)
          setReviews(values);
      })
      .catch(() => {
        if (!signal.signal.aborted && generation === reviewGeneration.current)
          setError(t("Não foi possível carregar as decisões guardadas."));
      });
    return () => {
      signal.abort();
      controller.current?.abort();
    };
  }, [current.id]);
  function changeContext(next: Context) {
    if (
      decisions.some((d) => d.choice !== "defer" || d.note.trim()) &&
      JSON.stringify(decisions) !== savedDraft
    ) {
      setPendingContext(next);
      return;
    }
    applyContext(next);
  }
  function applyContext(next: Context) {
    setPendingContext(null);
    setSavedDraft("");
    setContext(next);
    setDiagnosis(null);
    setDecisions([]);
    setFeedback("");
  }
  async function run(action: "diagnose" | "save" | "export" | "reload") {
    if (
      changing.current ||
      (disabled && action !== "export" && action !== "reload")
    )
      return;
    if (action === "save" || action === "reload") ++reviewGeneration.current;
    changing.current = true;
    setBusy(true);
    setError("");
    setFeedback("");
    const signal = new AbortController();
    controller.current = signal;
    try {
      if (action === "export") {
        const plan = await preparationRequest<unknown>(path + "/plan", {
          signal: signal.signal,
        });
        if (signal.signal.aborted) return;
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(plan, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = "ADS_plano_preparacao.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setFeedback(t("Plano exportado sem ficheiros de dados."));
      } else if (action === "reload") {
        const values = await preparationRequest<Review[]>(path + "/reviews", {
          signal: signal.signal,
        });
        if (signal.signal.aborted) return;
        setReviews(values);
        setFeedback(
          t("Revisões atualizadas; as decisões por guardar foram conservadas."),
        );
      } else if (action === "diagnose") {
        const value = await preparationRequest<Diagnosis>(path + "/advice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(context),
          signal: signal.signal,
        });
        if (signal.signal.aborted) return;
        const sameRevision =
          diagnosis?.cleaning_revision === value.cleaning_revision &&
          diagnosis?.split_revision === value.split_revision;
        setDiagnosis(value);
        setDecisions(
          value.recommendations.map((r) => {
            const existing = decisions.find((d) => d.id === r.id);
            return {
              id: r.id,
              choice: sameRevision && existing ? existing.choice : "defer",
              note: existing?.note ?? "",
            };
          }),
        );
        if (decisions.length)
          setFeedback(
            t(
              "As notas foram conservadas. Se os dados mudaram, confirme novamente as decisões.",
            ),
          );
      } else if (diagnosis) {
        const value = await preparationRequest<Review>(path + "/reviews", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          signal: signal.signal,
          body: JSON.stringify({
            context: diagnosis.context,
            expected_version: reviews[0]?.version ?? 0,
            expected_cleaning_revision: diagnosis.cleaning_revision,
            expected_split_revision: diagnosis.split_revision,
            decisions,
          }),
        });
        if (signal.signal.aborted) return;
        setReviews((values) => [value, ...values]);
        setSavedDraft(JSON.stringify(decisions));
        setFeedback(t("Decisões guardadas. Os dados não foram alterados."));
      }
    } catch (e) {
      if (!signal.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : t("Não foi possível concluir a assistência."),
        );
    } finally {
      changing.current = false;
      if (!signal.signal.aborted) setBusy(false);
    }
  }
  function updateDecision(id: string, patch: Partial<Decision>) {
    setDecisions((values) =>
      values.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
    setFeedback("");
  }
  const blocked = busy || disabled;
  return (
    <section className="preparation-advice" aria-labelledby="advice-title">
      {pendingContext && (
        <ConfirmAction
          onCancel={() => setPendingContext(null)}
          onConfirm={() => applyContext(pendingContext)}
        />
      )}
      <div className="research-section-heading">
        <div>
          <h3 id="advice-title">{t("Preparação assistida")}</h3>
          <p>
            {t(
              "Diagnosticar, ponderar e decidir. Cada recomendação explica a evidência e o risco; a decisão continua a ser sua.",
            )}
          </p>
        </div>
        <button
          className="secondary-action"
          disabled={busy}
          onClick={() => run("export")}
        >
          {t("Exportar plano JSON")}
        </button>
      </div>
      <p className="advice-method">
        {t(
          "Abordagem semiautomática com decisão humana, inspirada em Mladenovic, Lindauer e Doerr (2026), secções 4, 5 e 7.2.3.",
        )}{" "}
        <a
          href="https://hal.science/hal-05562201v1"
          target="_blank"
          rel="noreferrer"
        >
          {t("Consultar artigo")}
        </a>
      </p>
      <fieldset className="advice-context" disabled={blocked}>
        <legend>{t("Contexto da preparação")}</legend>
        <label htmlFor="advice-task">
          {t("Tarefa para orientar as recomendações")}
          <select
            id="advice-task"
            value={context.task}
            onChange={(e) =>
              changeContext({
                task: e.target.value as Task,
                target:
                  e.target.value === "unsupervised" ? null : context.target,
              })
            }
          >
            <option value="unsupervised">{t("Não supervisionada")}</option>
            <option value="classification">{t("Classificação")}</option>
            <option value="regression">{t("Regressão")}</option>
          </select>
        </label>
        {context.task !== "unsupervised" && (
          <label htmlFor="advice-target">
            {t("Coluna alvo do diagnóstico")}
            <select
              id="advice-target"
              value={context.target ?? ""}
              onChange={(e) =>
                changeContext({ ...context, target: e.target.value || null })
              }
            >
              <option value="">{t("Escolha uma coluna")}</option>
              {current.provenance.profile.columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>
      <div className="history-actions">
        <button
          className="secondary-action"
          disabled={busy}
          onClick={() => run("reload")}
        >
          {t("Atualizar revisões")}
        </button>
        <button
          disabled={
            blocked || (context.task !== "unsupervised" && !context.target)
          }
          onClick={() => run("diagnose")}
        >
          {t("Analisar e recomendar")}
        </button>
        {previous && (
          <span>
            {t("Última revisão guardada:")} {previous.version}
          </span>
        )}
      </div>
      {disabled && (
        <p className="metadata-note">
          {t(
            "Os ficheiros expiraram. Pode consultar decisões e exportar o plano; um novo diagnóstico exige reimportar os dados.",
          )}
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {feedback && <p role="status">{t(feedback)}</p>}
      {outdated && (
        <p role="alert" className="metadata-note">
          {t(
            "A preparação mudou. Atualize o diagnóstico antes de guardar novas decisões.",
          )}
        </p>
      )}
      {diagnosis && (
        <>
          <div className="advice-evaluation">
            <h4>{t("Antes e depois da limpeza guardada")}</h4>
            <div
              className="research-table-scroll"
              role="region"
              tabIndex={0}
              aria-label={t("Indicadores descritivos antes e depois")}
            >
              <table>
                <thead>
                  <tr>
                    <th>{t("Indicador")}</th>
                    <th>{t("Original")}</th>
                    <th>{t("Resultado guardado")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      "rows",
                      "columns",
                      "duplicate_rows",
                      "missing_cells",
                    ] as const
                  ).map((key) => (
                    <tr key={key}>
                      <th scope="row">
                        {t(
                          {
                            rows: "Linhas",
                            columns: "Colunas",
                            duplicate_rows: "Linhas duplicadas",
                            missing_cells: "Células vazias",
                          }[key],
                        )}
                      </th>
                      <td>{diagnosis.evaluation.before[key]}</td>
                      <td>{diagnosis.evaluation.after[key]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{t(diagnosis.scope)}</p>
            <p>{t(diagnosis.evaluation_limit)}</p>
          </div>
          <div className="advice-recommendations">
            {diagnosis.recommendations.map((r) => {
              const decision = decisions.find((d) => d.id === r.id)!;
              return (
                <article key={r.id} className="advice-recommendation">
                  <div className="advice-category">
                    {t(
                      (
                        {
                          cleaning: "Limpeza",
                          integration: "Organização dos dados",
                          preprocessing: "Pré-processamento",
                          feature_engineering: "Seleção de atributos",
                        } as Record<string, string>
                      )[r.category] ?? r.category,
                    )}
                  </div>
                  <h4>{t(r.title)}</h4>
                  <p>{t(r.reason)}</p>
                  <p className="advice-risk">
                    <strong>{t("Antes de decidir:")}</strong> {t(r.risk)}
                  </p>
                  <details>
                    <summary>{t("Ver evidência do diagnóstico")}</summary>
                    <pre>{JSON.stringify(r.evidence, null, 2)}</pre>
                  </details>
                  <label htmlFor={"decision-" + r.id}>
                    {t("Decisão")}: {t(r.title)}
                    <select
                      id={"decision-" + r.id}
                      value={decision.choice}
                      disabled={blocked || outdated}
                      onChange={(e) =>
                        updateDecision(r.id, {
                          choice: e.target.value as Decision["choice"],
                        })
                      }
                    >
                      <option value="defer">{t("Rever mais tarde")}</option>
                      <option value="accept">
                        {t("Aceitar recomendação")}
                      </option>
                      <option value="reject">
                        {t("Rejeitar recomendação")}
                      </option>
                    </select>
                  </label>
                  <label htmlFor={"note-" + r.id}>
                    {t("Justificação da decisão")}: {t(r.title)}
                    <textarea
                      id={"note-" + r.id}
                      rows={2}
                      maxLength={500}
                      value={decision.note}
                      disabled={blocked || outdated}
                      onChange={(e) =>
                        updateDecision(r.id, { note: e.target.value })
                      }
                    />
                  </label>
                  {r.cleaning_plan && decision.choice === "accept" && (
                    <button
                      disabled={blocked || outdated}
                      className="secondary-action"
                      onClick={() => {
                        onChoosePlan(r.cleaning_plan!);
                        setFeedback(
                          t(
                            "Opções sugeridas carregadas. Pré-visualize e confirme na limpeza para alterar os dados.",
                          ),
                        );
                      }}
                    >
                      {t("Usar opções sugeridas na limpeza")}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <button
            disabled={blocked || outdated || reviews.length >= 20}
            onClick={() => run("save")}
          >
            {t("Guardar decisões da revisão")}
          </button>
          <p className="filter-note">
            {t(
              "Aceitar uma recomendação não aplica transformações. A limpeza só muda depois da pré-visualização e confirmação explícita.",
            )}
          </p>
        </>
      )}
      {!!reviews.length && (
        <details className="advice-review-history">
          <summary>
            {t("Histórico de decisões guardadas")} ({reviews.length})
          </summary>
          {reviews.map((review) => (
            <article key={review.version}>
              <h4>
                {t("Revisão")} {review.version} ·{" "}
                {new Date(review.created_at).toLocaleString(getLocale())}
              </h4>
              <p>
                {t("Revisão de limpeza:")} {review.content.cleaning_revision} ·{" "}
                {t("Revisão de divisão:")} {review.content.split_revision}
              </p>
              {(review.content.cleaning_revision !== cleanRevision ||
                review.content.split_revision !== splitRevision) && (
                <p className="metadata-note">
                  {t(
                    "Estas decisões referem-se a uma versão anterior da preparação.",
                  )}
                </p>
              )}
              <ul>
                {review.content.decisions.map((d) => (
                  <li key={d.id}>
                    <strong>
                      {t(
                        review.content.recommendations.find(
                          (r) => r.id === d.id,
                        )?.title ?? d.id,
                      )}
                    </strong>
                    :{" "}
                    {t(
                      {
                        accept: "Aceitar recomendação",
                        reject: "Rejeitar recomendação",
                        defer: "Rever mais tarde",
                      }[d.choice],
                    )}
                    {d.note && <p>{d.note}</p>}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </details>
      )}
    </section>
  );
}
