import { useState } from "react";
import { CheckCircle2, CircleHelp, ShieldAlert } from "lucide-react";
import { t, useLanguage } from "./i18n";
import type { Source } from "./metadata";
import {
  assessSuitability,
  defaultSuitabilityNeeds,
  overallSuitability,
  type SuitabilityCriterion,
  type SuitabilityNeeds,
  type SuitabilityStatus,
  type SuitabilityTask,
} from "./suitability";

const labels: Record<SuitabilityCriterion, string> = {
  access: "Acesso aberto declarado",
  license: "Licença declarada",
  format: "Formato pretendido",
  task: "Adequação à tarefa",
};

const descriptions: Record<SuitabilityCriterion, string> = {
  access: "Os direitos de acesso são os declarados pelas fontes.",
  license:
    "Uma licença indicada não confirma, por si só, a autorização para treino.",
  format: "O formato é conhecido pelos metadados dos ficheiros.",
  task: "É preciso inspecionar os dados autorizados para avaliar alvo, qualidade e enviesamento.",
};

const icons: Record<SuitabilityStatus, typeof CheckCircle2> = {
  met: CheckCircle2,
  review: CircleHelp,
  unmet: ShieldAlert,
};

export default function SuitabilityPanel({ sources }: { sources: Source[] }) {
  useLanguage();
  const [needs, setNeeds] = useState<SuitabilityNeeds>(defaultSuitabilityNeeds);
  const findings = assessSuitability(sources, needs);
  const overall = overallSuitability(findings);
  const resultLabel =
    overall === "met"
      ? t("Metadados compatíveis com os critérios selecionados")
      : overall === "unmet"
        ? t("Há critérios não cumpridos")
        : overall === "review"
          ? t("É necessária confirmação")
          : t("Escolha critérios para avaliar os metadados");

  return (
    <section className="suitability-panel" aria-labelledby="suitability-title">
      <div className="suitability-intro">
        <div>
          <p className="eyebrow">{t("DECISÃO COM EVIDÊNCIA")}</p>
          <h4 id="suitability-title">{t("Serve para o seu estudo?")}</h4>
          <p>
            {t(
              "Defina os requisitos e veja o que os metadados permitem confirmar. Esta análise não inspeciona os ficheiros nem decide direitos de reutilização.",
            )}
          </p>
        </div>
        <span className={`suitability-overall is-${overall}`} role="status">
          {resultLabel}
        </span>
      </div>
      <fieldset className="suitability-needs">
        <legend>{t("Requisitos do estudo")}</legend>
        <label>
          <input
            type="checkbox"
            checked={needs.openAccess}
            onChange={(event) =>
              setNeeds({ ...needs, openAccess: event.target.checked })
            }
          />
          {t("Acesso aberto declarado")}
        </label>
        <label>
          <input
            type="checkbox"
            checked={needs.declaredLicense}
            onChange={(event) =>
              setNeeds({ ...needs, declaredLicense: event.target.checked })
            }
          />
          {t("Licença declarada")}
        </label>
        <label>
          {t("Formato pretendido")}
          <select
            value={needs.format}
            onChange={(event) =>
              setNeeds({
                ...needs,
                format: event.target.value as SuitabilityNeeds["format"],
              })
            }
          >
            <option value="any">{t("Sem preferência")}</option>
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
            <option value="parquet">Parquet</option>
          </select>
        </label>
        <label>
          {t("Tarefa pretendida")}
          <select
            value={needs.task}
            onChange={(event) =>
              setNeeds({
                ...needs,
                task: event.target.value as SuitabilityTask,
              })
            }
          >
            <option value="none">{t("Ainda não definida")}</option>
            <option value="classification">{t("Classificação")}</option>
            <option value="regression">{t("Regressão")}</option>
            <option value="exploration">{t("Exploração")}</option>
          </select>
        </label>
      </fieldset>
      {findings.length > 0 && (
        <ul className="suitability-findings">
          {findings.map((finding) => {
            const Icon = icons[finding.status];
            return (
              <li key={finding.criterion} className={`is-${finding.status}`}>
                <Icon size={18} aria-hidden="true" />
                <div>
                  <strong>{t(labels[finding.criterion])}</strong>
                  <span>{t(descriptions[finding.criterion])}</span>
                  {finding.evidence && (
                    <small>
                      {t("Evidência nas fontes: ")}
                      {finding.evidence}
                    </small>
                  )}
                </div>
                <em>
                  {t(
                    finding.status === "met"
                      ? "Declarado"
                      : finding.status === "unmet"
                        ? "Não cumpre"
                        : "Por confirmar",
                  )}
                </em>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
