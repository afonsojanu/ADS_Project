import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Database,
  GitCompareArrows,
  Pause,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import { t, useLanguage } from "./i18n";
const stages = [
  {
    id: "discover",
    title: "Descobrir",
    detail:
      "Pesquise no OpenAIRE e no Zenodo. Consulte os metadados e confirme a origem de cada resultado.",
    href: "/pesquisa",
    action: "Explorar datasets",
    Icon: Database,
  },
  {
    id: "organise",
    title: "Relacionar",
    detail:
      "Guarde o índice da pesquisa, compare referências e consulte as relações declaradas nas fontes.",
    href: "/colecoes",
    action: "Abrir coleções",
    Icon: GitCompareArrows,
  },
  {
    id: "prepare",
    title: "Preparar",
    detail:
      "Importe um CSV, reveja o diagnóstico e documente as transformações que decidir aplicar.",
    href: "/preparacao",
    action: "Preparar dados",
    Icon: SlidersHorizontal,
  },
];
const paths = [
  "M 125 90 C 300 90 260 215 480 215",
  "M 90 215 C 230 215 310 215 480 215",
  "M 125 340 C 310 340 280 215 480 215",
  "M 480 215 C 680 215 620 100 825 100",
  "M 480 215 C 690 215 670 215 900 215",
  "M 480 215 C 680 215 640 330 825 330",
];
export default function ResearchAtlas() {
  useLanguage();
  const [selected, setSelected] = useState(0),
    [paused, setPaused] = useState(false),
    [reduced, setReduced] = useState(false),
    [visible, setVisible] = useState(true),
    [pageVisible, setPageVisible] = useState(
      document.visibilityState === "visible",
    );
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (root.current) observer.observe(root.current);
    const onVisibility = () =>
      setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const active = stages[selected],
    stopped = paused || reduced || !visible || !pageVisible;
  return (
    <div
      ref={root}
      className={`research-atlas ${stopped ? "atlas-paused" : ""} ${reduced ? "atlas-reduced" : ""}`}
      data-stage={active.id}
    >
      <div className="atlas-topline">
        <span>{t("Da origem à sua investigação")}</span>
        <span className="atlas-illustration">
          {t("Ilustração do percurso")}
        </span>
      </div>
      <div className="atlas-composition">
        <div className="atlas-field" aria-hidden="true">
          <svg viewBox="0 0 1000 430" preserveAspectRatio="xMidYMid meet">
            <defs>
              <pattern
                id="atlas-grid"
                width="25"
                height="25"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="1" cy="1" r=".8" fill="#d8e2e7" />
              </pattern>
              <radialGradient id="atlas-halo">
                <stop offset="0" stopColor="#e1edf0" />
                <stop offset="1" stopColor="#f7fafb" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1000" height="430" fill="url(#atlas-grid)" />
            <ellipse
              cx="480"
              cy="215"
              rx="220"
              ry="205"
              fill="url(#atlas-halo)"
            />
            <g className="atlas-routes">
              {paths.map((d, i) => (
                <g key={d}>
                  <path d={d} className={"atlas-route route-" + i} />
                  <path
                    d={d}
                    className="atlas-signal"
                    style={{ animationDelay: -(i * 1.2) + "s" }}
                  />
                </g>
              ))}
            </g>
            <g className="atlas-orbits">
              <circle cx="480" cy="215" r="92" />
              <circle cx="480" cy="215" r="128" />
              <circle cx="480" cy="215" r="164" />
            </g>
            {[
              { x: 285, y: 130 },
              { x: 320, y: 315 },
              { x: 620, y: 80 },
              { x: 674, y: 302 },
              { x: 737, y: 185 },
              { x: 210, y: 246 },
            ].map(({ x, y }, i) => (
              <g
                key={i}
                className="atlas-satellite"
                style={{ animationDelay: -(i * 0.7) + "s" }}
              >
                <circle cx={x} cy={y} r="9" fill="#f9fbfc" stroke="#c4d3da" />
                <circle
                  cx={x}
                  cy={y}
                  r="3"
                  fill={i % 2 ? "#b15342" : "#3c6b7d"}
                />
              </g>
            ))}
          </svg>
          <span className="atlas-source atlas-openaire">
            OpenAIRE<small>{t("Grafo de investigação")}</small>
          </span>
          <span className="atlas-source atlas-zenodo">
            Zenodo<small>{t("Dados publicados")}</small>
          </span>
          <span className="atlas-source atlas-re3">
            re3data<small>{t("Catálogo de repositórios")}</small>
          </span>
          <span className="atlas-core">
            <Database size={30} strokeWidth={1.3} />
            <strong>{t("Dataset")}</strong>
            <small>{t("Origem · Metadados · Relações")}</small>
          </span>
          <span className="atlas-out atlas-out-one">
            {t("Histórico de pesquisa")}
          </span>
          <span className="atlas-out atlas-out-two">
            {t("Comparação de referências")}
          </span>
          <span className="atlas-out atlas-out-three">
            {t("Preparação documentada")}
          </span>
        </div>
        <div className="atlas-explorer">
          <div
            className="atlas-stage-selector"
            role="group"
            aria-label={t("Explorar o percurso")}
          >
            {stages.map(({ id, title, Icon }, index) => (
              <button
                key={id}
                aria-label={t(title)}
                aria-pressed={selected === index}
                aria-controls="atlas-stage-detail"
                onClick={() => setSelected(index)}
              >
                <Icon size={18} />
                <span>{t(title)}</span>
              </button>
            ))}
          </div>
          <div
            id="atlas-stage-detail"
            className="atlas-stage-detail"
            aria-live="polite"
          >
            <span className="atlas-stage-number">
              {String(selected + 1).padStart(2, "0")} / 03
            </span>
            <h2>{t(active.title)}</h2>
            <p>{t(active.detail)}</p>
            <a href={active.href}>
              {t(active.action)}
              <ArrowRight size={18} />
            </a>
          </div>
        </div>
      </div>
      <div className="atlas-bottomline">
        <p>
          <span />
          {t(
            "As ligações representam o percurso da aplicação, não resultados de uma consulta.",
          )}
        </p>
        <button
          type="button"
          disabled={reduced}
          aria-label={
            reduced
              ? t("Animações desativadas por preferência de movimento reduzido")
              : paused
                ? t("Retomar animações do atlas")
                : t("Pausar animações do atlas")
          }
          onClick={() => setPaused(!paused)}
        >
          {paused || reduced ? <Play size={14} /> : <Pause size={14} />}
          <span>
            {reduced
              ? t("Movimento reduzido")
              : paused
                ? t("Retomar")
                : t("Pausar")}
          </span>
        </button>
      </div>
    </div>
  );
}
