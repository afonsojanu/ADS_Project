import { t, useLanguage } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  GitCompareArrows,
  Network,
  Pause,
  Play,
  SlidersHorizontal,
} from "lucide-react";

import Globe from "./Globe";

const nodes = [
  {
    key: "discover",
    title: "Descobrir",
    subtitle: "Encontre a origem",
    href: "/pesquisa",
    icon: Network,
  },
  {
    key: "compare",
    title: "Comparar",
    subtitle: "Escolha com contexto",
    href: "/colecoes",
    icon: GitCompareArrows,
  },
  {
    key: "prepare",
    title: "Preparar",
    subtitle: "Dê forma aos dados",
    href: "/preparacao",
    icon: SlidersHorizontal,
  },
];

export default function DatasetMap() {
  useLanguage();
  const [active, setActive] = useState("discover");
  const panel = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (panel.current) observer.observe(panel.current);
    return () => {
      preference.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={panel}
      className={`dataset-map globe-map ${paused || reduced || !visible ? "is-paused" : ""}`}
      data-active={active}
    >
      <div className="map-heading">
        <span className="map-kicker">
          <span />
          {t(" UM UNIVERSO DE DADOS")}
        </span>
        <span className="map-heading-detail">
          {t("Um mundo de possibilidades.")}
        </span>
      </div>
      <div className="map-stage">
        <Globe running={!paused && !reduced && visible} active={active} />
        <div className="globe-orbit globe-orbit-one" aria-hidden="true" />
        <div className="globe-orbit globe-orbit-two" aria-hidden="true" />
        <div className="globe-coordinate" aria-hidden="true">
          OPEN SCIENCE / CONNECTED KNOWLEDGE
        </div>
        {nodes.map(({ key, title, subtitle, href, icon: Icon }) => (
          <a
            className={`map-node map-node-${key}`}
            href={href}
            key={key}
            onPointerEnter={() => setActive(key)}
            onFocus={() => setActive(key)}
          >
            <span className="map-node-icon">
              <Icon size={21} strokeWidth={1.6} />
            </span>
            <span>
              <strong>{t(title)}</strong>
              <small>{t(subtitle)}</small>
            </span>
            <ArrowUpRight className="map-node-arrow" size={14} />
          </a>
        ))}
        <div className="map-dataset">
          <span className="map-file-icon">CSV</span>
          <span>
            <strong>
              {active === "discover"
                ? t("Conheça a origem")
                : active === "compare"
                  ? t("Compare os contextos")
                  : t("Prepare o próximo passo")}
            </strong>
            <small>
              {active === "discover"
                ? t("Metadados e proveniência")
                : active === "compare"
                  ? t("Coleções e relações")
                  : t("Limpeza, divisão e anotação")}
            </small>
          </span>
          <span className="map-mini-bars">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <span className="map-source map-source-one">OpenAIRE</span>
        <span className="map-source map-source-two">Zenodo</span>
        <span className="map-source map-source-three">re3data</span>
      </div>
      <div className="map-footer">
        <span>
          <span className="map-footer-dot" />
          {t(" Ilustração do ecossistema")}
        </span>
        <button
          type="button"
          className="map-motion-toggle"
          onClick={() => setPaused(!paused)}
          disabled={reduced}
          aria-label={
            reduced
              ? t("Animações desativadas: preferência de movimento reduzido")
              : paused
                ? t("Retomar animações do mapa")
                : t("Pausar animações do mapa")
          }
        >
          {paused || reduced ? <Play size={13} /> : <Pause size={13} />}
          {reduced ? t("Sem movimento") : paused ? t("Retomar") : t("Pausar")}
        </button>
      </div>
    </div>
  );
}
