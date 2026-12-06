import { useId, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { t, useLanguage } from "./i18n";
import type { Source } from "./metadata";
import { doiLink, safeLink } from "./metadata";

type Relation = NonNullable<Source["relations"]>[number];

export default function RelationMap({
  source,
  relations,
  attribution,
}: {
  source: Source;
  relations: Relation[];
  attribution: string;
}) {
  useLanguage();
  const titleId = useId();
  const markerId = useId().replace(/:/g, "");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(0);
  const pageSize = 8;
  const pages = Math.ceil(relations.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, pages - 1));
  const visible = relations.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );
  const active = visible[Math.min(selected, Math.max(0, visible.length - 1))];
  const url =
    active &&
    (active.scheme?.toLowerCase() === "doi"
      ? doiLink(active.identifier)
      : safeLink(active.identifier));
  return (
    <section className="relation-map" aria-labelledby={titleId}>
      <div className="relation-map-heading">
        <div>
          <p className="eyebrow">{t("MAPA DE LIGAÇÕES")}</p>
          <h5 id={titleId}>{t("Este dataset no seu contexto")}</h5>
          <p>
            {t(
              "Cada ponto corresponde a uma ligação recebida da fonte. As setas indicam a direção; selecione um ponto para ver o identificador.",
            )}
          </p>
        </div>
        <span>{t("{0} ligações apresentadas", relations.length)}</span>
      </div>
      <div
        className="relation-map-scroll"
        role="region"
        tabIndex={0}
        aria-label={t("Mapa de relações navegável")}
      >
        <div className="relation-map-canvas">
          <svg
            viewBox="0 0 1000 500"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            <defs>
              <marker
                id={markerId}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" />
              </marker>
            </defs>
            {visible.map((relation, index) => {
              const angle =
                -Math.PI / 2 + (index * 2 * Math.PI) / visible.length;
              const x = 500 + Math.cos(angle) * 355;
              const y = 250 + Math.sin(angle) * 176;
              const startX = 500 + (x - 500) * 0.3;
              const startY = 250 + (y - 250) * 0.3;
              const endX = 500 + (x - 500) * 0.8;
              const endY = 250 + (y - 250) * 0.8;
              return (
                <path
                  key={`${relation.identifier}:${index}`}
                  d={`M ${startX} ${startY} Q ${(startX + endX) / 2} ${(startY + endY) / 2 - 10} ${endX} ${endY}`}
                  className={index === selected ? "is-active" : ""}
                  markerEnd={
                    relation.direction === "incoming"
                      ? undefined
                      : `url(#${markerId})`
                  }
                  markerStart={
                    relation.direction === "incoming"
                      ? `url(#${markerId})`
                      : undefined
                  }
                />
              );
            })}
          </svg>
          <span className="relation-map-center">
            {source.title ?? source.doi ?? t("Dataset consultado")}
          </span>
          {visible.map((relation, index) => {
            const angle = -Math.PI / 2 + (index * 2 * Math.PI) / visible.length;
            const x = 50 + Math.cos(angle) * 35.5;
            const y = 50 + Math.sin(angle) * 35.2;
            return (
              <button
                key={`${relation.identifier}:${index}`}
                type="button"
                className={`relation-map-node ${index === selected ? "is-active" : ""}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                aria-pressed={index === selected}
                aria-label={t(
                  "Relação {0}: {1}",
                  currentPage * pageSize + index + 1,
                  relation.title || relation.identifier,
                )}
                onClick={() => setSelected(index)}
              >
                <span>{relation.title || relation.identifier}</span>
              </button>
            );
          })}
        </div>
      </div>
      {active && (
        <div className="relation-map-inspector" aria-live="polite">
          <div>
            <strong>{active.title || active.identifier}</strong>
            <small>
              {active.direction === "incoming"
                ? t("Ligação de entrada")
                : t("Ligação de saída")}
            </small>
          </div>
          <p>
            {t("Relação declarada: ")}
            {active.subtype ||
              active.relation ||
              t("não disponibilizado")} · {active.identifier}
          </p>
          <p>
            {t("Fonte: ")}
            {attribution}
          </p>
          {url && (
            <a href={url} target="_blank" rel="noreferrer">
              {t("Abrir referência externa")}{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
      {pages > 1 && (
        <div className="relation-map-pages">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => {
              setPage(currentPage - 1);
              setSelected(0);
            }}
          >
            {t("Anterior")}
          </button>
          <span>{t("{0} / {1}", currentPage + 1, pages)}</span>
          <button
            type="button"
            disabled={currentPage >= pages - 1}
            onClick={() => {
              setPage(currentPage + 1);
              setSelected(0);
            }}
          >
            {t("Seguinte")}
          </button>
        </div>
      )}
    </section>
  );
}
