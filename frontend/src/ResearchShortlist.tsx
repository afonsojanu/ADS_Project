import { useMemo, useState } from "react";
import { ArrowRight, ListChecks } from "lucide-react";
import { t, useLanguage } from "./i18n";
import type { Dataset } from "./metadata";
import { assessSuitability, type SuitabilityNeeds } from "./suitability";

const defaultNeeds: SuitabilityNeeds = {
  openAccess: true,
  declaredLicense: true,
  format: "any",
  task: "none",
};

export default function ResearchShortlist({
  items,
  goal,
  onOpen,
  scope = "page",
}: {
  items: Dataset[];
  goal: string;
  onOpen: (item: Dataset) => void;
  scope?: "page" | "collection";
}) {
  useLanguage();
  const [needs, setNeeds] = useState(defaultNeeds);
  const shortlist = useMemo(
    () =>
      items
        .map((item, index) => {
          const findings = assessSuitability(item.sources, needs);
          return {
            item,
            index,
            confirmed: findings.filter((finding) => finding.status === "met"),
            review: findings.filter((finding) => finding.status === "review"),
            unmet: findings.filter((finding) => finding.status === "unmet"),
          };
        })
        .sort(
          (a, b) =>
            a.unmet.length - b.unmet.length ||
            b.confirmed.length - a.confirmed.length ||
            a.review.length - b.review.length ||
            a.index - b.index,
        ),
    [items, needs],
  );
  if (!items.length) return null;
  return (
    <section className="research-shortlist" aria-labelledby="shortlist-title">
      <div className="research-shortlist-intro">
        <ListChecks size={25} aria-hidden="true" />
        <div>
          <p className="eyebrow">{t("APOIO À TRIAGEM")}</p>
          <h3 id="shortlist-title">{t("Por onde começar a análise")}</h3>
          <p>
            {t(
              scope === "page"
                ? "Ordenação dos resultados desta página pelos critérios verificáveis nos metadados. Não avalia relevância científica, qualidade dos dados ou autorização de treino."
                : "Compare as referências que guardou ao longo de várias pesquisas e páginas. Esta ordem usa apenas os critérios verificáveis nos metadados; não representa todos os resultados das fontes.",
            )}
          </p>
          {goal.trim() && (
            <p className="research-shortlist-goal">
              <strong>{t("Objetivo declarado: ")}</strong>
              {goal.trim()}
              <span>
                {t(" · pertinência temática por confirmar pelo investigador")}
              </span>
            </p>
          )}
        </div>
      </div>
      <fieldset className="research-shortlist-criteria">
        <legend>{t("Critérios para esta triagem")}</legend>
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
          {t("Formato")}
          <select
            value={needs.format}
            onChange={(event) =>
              setNeeds({
                ...needs,
                format: event.target.value as SuitabilityNeeds["format"],
              })
            }
          >
            <option value="any">{t("Qualquer")}</option>
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
            <option value="parquet">Parquet</option>
          </select>
        </label>
      </fieldset>
      <ol className="research-shortlist-list">
        {shortlist
          .slice(0, scope === "page" ? 3 : undefined)
          .map(({ item, confirmed, review, unmet }) => (
            <li key={item.id}>
              <div>
                <strong>
                  {item.title ??
                    item.sources.find((source) => source.title)?.title ??
                    t("Título não disponibilizado")}
                </strong>
                <p>
                  {t(
                    "{0} critérios declarados · {1} por confirmar · {2} não cumpridos",
                    confirmed.length,
                    review.length,
                    unmet.length,
                  )}
                </p>
                <small>
                  {confirmed
                    .map((finding) => finding.evidence)
                    .filter(Boolean)
                    .join(" · ") ||
                    t(
                      "Sem evidência suficiente nos metadados para confirmar os critérios escolhidos.",
                    )}
                </small>
              </div>
              <button type="button" onClick={() => onOpen(item)}>
                {t("Examinar ficha")}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
      </ol>
      <p className="research-shortlist-note">
        {t(
          "As fontes podem apresentar metadados incompletos ou divergentes. A posição nesta lista não é uma recomendação automática.",
        )}
      </p>
    </section>
  );
}
