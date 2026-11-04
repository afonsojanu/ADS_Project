import PreparationAdvice from "./PreparationAdvice";
import { t, useLanguage } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { type Prepared, type Profile, preparationRequest } from "./Preparation";
interface Plan {
  columns: string[];
  drop_duplicates: boolean;
  missing_policy: "keep" | "drop" | "constant";
  constant: string;
}
interface Preview {
  revision: number;
  plan: Plan;
  report: {
    original_rows: number;
    result_rows: number;
    removed_duplicates: number;
    removed_missing_rows: number;
    filled_cells: number;
    result_sha256: string;
    profile: Profile;
  };
}
export default function Cleaning({
  current,
  onApplied,
  disabled,
}: {
  current: Prepared;
  onApplied: (value: Prepared) => void;
  disabled: boolean;
}) {
  useLanguage();
  const names = current.provenance.profile.columns.map((c) => c.name);
  const [plan, setPlan] = useState<Plan>(
    () =>
      current.parameters.cleaning ?? {
        columns: names,
        drop_duplicates: false,
        missing_policy: "keep",
        constant: "",
      },
  );
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const controller = useRef<AbortController | null>(null);
  const changing = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  function edit(next: Plan) {
    setPlan(next);
    setPreview(null);
    setFeedback("");
  }
  async function perform(confirm: boolean) {
    if (changing.current || disabled) return;
    changing.current = true;
    setBusy(true);
    setError("");
    setFeedback("");
    const signal = new AbortController();
    controller.current = signal;
    try {
      const value = await preparationRequest<Preview | Prepared>(
        `/api/preparations/${current.id}/cleaning/${confirm ? "confirm" : "preview"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: signal.signal,
          body: JSON.stringify(
            confirm
              ? {
                  plan: preview?.plan,
                  expected_sha256: preview?.report.result_sha256,
                  expected_revision: preview?.revision,
                }
              : plan,
          ),
        },
      );
      if (signal.signal.aborted) return;
      if (confirm) {
        onApplied(value as Prepared);
        setPreview(null);
        setFeedback(t("Limpeza confirmada. O original foi preservado."));
      } else setPreview(value as Preview);
    } catch (reason) {
      if (!signal.signal.aborted)
        setError(
          reason instanceof Error
            ? reason.message
            : t("Não foi possível preparar os dados."),
        );
    } finally {
      changing.current = false;
      if (!signal.signal.aborted) setBusy(false);
    }
  }
  const blocked = busy || disabled;
  const report = current.provenance.cleaning_report;
  return (
    <>
      <PreparationAdvice
        current={current}
        disabled={blocked}
        onChoosePlan={(next) => {
          edit(next);
          requestAnimationFrame(() =>
            document
              .getElementById("limpeza")
              ?.scrollIntoView({ block: "start", behavior: "instant" }),
          );
        }}
      />
      <section
        id="limpeza"
        className="cleaning"
        aria-labelledby="cleaning-title"
      >
        <h3 id="cleaning-title">{t("Configurar a limpeza")}</h3>
        <p>
          {t(
            "O original mantém-se intacto. A ordem é: selecionar colunas, remover duplicados nas colunas selecionadas, tratar vazios. Esta etapa usa decisões explícitas; não ajusta médias ou outros parâmetros aos dados.",
          )}
        </p>
        <fieldset className="comparison-choices" disabled={blocked}>
          <legend>{t("Colunas a conservar")}</legend>
          {names.map((name) => (
            <label key={name}>
              <input
                type="checkbox"
                checked={plan.columns.includes(name)}
                onChange={(e) =>
                  edit({
                    ...plan,
                    columns: e.target.checked
                      ? names.filter(
                          (n) => n === name || plan.columns.includes(n),
                        )
                      : plan.columns.filter((n) => n !== name),
                  })
                }
              />
              {name}
            </label>
          ))}
        </fieldset>
        <label className="rights-choice">
          <input
            type="checkbox"
            checked={plan.drop_duplicates}
            disabled={blocked}
            onChange={(e) =>
              edit({ ...plan, drop_duplicates: e.target.checked })
            }
          />
          {t("Remover linhas duplicadas nas colunas selecionadas")}
        </label>
        <label htmlFor="missing-policy">{t("Campos vazios")}</label>
        <select
          id="missing-policy"
          disabled={blocked}
          value={plan.missing_policy}
          onChange={(e) =>
            edit({
              ...plan,
              missing_policy: e.target.value as Plan["missing_policy"],
            })
          }
        >
          <option value="keep">{t("Conservar vazios")}</option>
          <option value="drop">{t("Retirar linhas com campos vazios")}</option>
          <option value="constant">
            {t("Preencher com valor constante definido por mim")}
          </option>
        </select>
        {plan.missing_policy === "constant" && (
          <>
            <label htmlFor="missing-constant">
              {t("Valor constante (aplicado aos campos vazios)")}
            </label>
            <input
              id="missing-constant"
              maxLength={256}
              disabled={blocked}
              value={plan.constant}
              onChange={(e) => edit({ ...plan, constant: e.target.value })}
            />
            <p>
              {t(
                "O valor não é calculado a partir dos dados. Não use esta opção para inventar rótulos ou medições em falta.",
              )}
            </p>
          </>
        )}
        <button
          disabled={
            blocked ||
            !plan.columns.length ||
            (plan.missing_policy === "constant" && !plan.constant)
          }
          onClick={() => perform(false)}
        >
          {t("Pré-visualizar limpeza")}
        </button>
        {busy && (
          <p role="status">
            {t("A preparar a pré-visualização ou a guardar a limpeza…")}
          </p>
        )}
        {error && <p role="alert">{t(error)}</p>}
        {feedback && <p role="status">{t(feedback)}</p>}
        {preview && (
          <div className="metadata-note">
            <h4>{t("Antes de confirmar")}</h4>
            <p>
              {preview.report.original_rows} → {preview.report.result_rows}
              {t(" linhas · ")}
              {preview.plan.columns.length}
              {t(" colunas selecionadas")}
            </p>
            <p>
              {preview.report.removed_duplicates}
              {t(" duplicados removidos ·")}{" "}
              {preview.report.removed_missing_rows}
              {t(" linhas retiradas por vazios ·")}{" "}
              {preview.report.filled_cells}
              {t(" campos preenchidos")}
            </p>
            <p>{t("Nenhuma alteração foi guardada ainda.")}</p>
            <div
              className="comparison-scroll"
              tabIndex={0}
              role="region"
              aria-label={t("Pré-visualização da limpeza")}
            >
              <table>
                <caption>{t("Amostra do resultado proposto")}</caption>
                <thead>
                  <tr>
                    {preview.report.profile.columns.map((c) => (
                      <th scope="col" key={c.name}>
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.report.profile.sample.map((row, index) => (
                    <tr key={index}>
                      {row.map((value, col) => (
                        <td key={col}>{value || "(vazio)"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!preview.report.result_rows && (
              <p>
                {t("Não ficaram linhas. Reveja as opções antes de continuar.")}
              </p>
            )}
            <button
              disabled={blocked || !preview.report.result_rows}
              onClick={() => perform(true)}
            >
              {t("Confirmar limpeza")}
            </button>
          </div>
        )}
        {report && (
          <p className="metadata-note">
            {t("Limpeza guardada: ")}
            {report.original_rows} → {report.result_rows} {t("linhas. ")}
            {report.removed_duplicates}
            {t(" duplicados removidos,")} {report.removed_missing_rows}
            {t(" linhas retiradas por vazios e")} {report.filled_cells}
            {t(" campos preenchidos.")}
          </p>
        )}
      </section>
    </>
  );
}
