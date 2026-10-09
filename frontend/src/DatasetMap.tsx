import { useEffect, useId, useRef, useState } from "react";
import {
  ArrowUpRight,
  Database,
  GitCompareArrows,
  Network,
  Pause,
  Play,
  SlidersHorizontal,
} from "lucide-react";

const nodes = [
  {
    key: "discover",
    title: "Descobrir",
    subtitle: "Encontre a origem",
    href: "#pesquisa",
    icon: Network,
  },
  {
    key: "compare",
    title: "Comparar",
    subtitle: "Escolha com contexto",
    href: "#colecoes",
    icon: GitCompareArrows,
  },
  {
    key: "prepare",
    title: "Preparar",
    subtitle: "Dê forma aos dados",
    href: "#preparacao",
    icon: SlidersHorizontal,
  },
];

export default function DatasetMap() {
  const gradientId = useId();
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
      className={`dataset-map ${paused || reduced || !visible ? "is-paused" : ""}`}
    >
      <div className="map-heading">
        <span className="map-kicker">
          <span /> UM UNIVERSO DE DADOS
        </span>
        <span className="map-heading-detail">Explore. Ligue. Transforme.</span>
      </div>
      <div className="map-stage">
        <svg
          className="map-network"
          viewBox="0 0 600 440"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="60"
              y1="40"
              x2="550"
              y2="420"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#95b89c" />
              <stop offset="1" stopColor="#386d63" />
            </linearGradient>
          </defs>
          <ellipse cx="300" cy="220" rx="210" ry="170" className="map-orbit" />
          <ellipse
            cx="300"
            cy="220"
            rx="142"
            ry="112"
            className="map-orbit map-orbit-inner"
          />
          <g stroke={`url(#${gradientId})`}>
            <path
              className="map-route"
              d="M300 220 Q205 65 141 105 M300 220 Q215 350 126 328 M300 220 Q413 105 488 200 M300 220 Q400 352 474 349"
            />
            <path
              className="map-flow"
              d="M141 105 Q205 65 300 220 Q215 350 126 328"
            />
            <path
              className="map-flow map-flow-second"
              d="M488 200 Q413 105 300 220 Q400 352 474 349"
            />
          </g>
          <g className="map-satellites">
            <circle cx="300" cy="50" r="5" fill="#4b806b" />
            <circle cx="90" cy="220" r="3" fill="#a78452" />
            <circle cx="300" cy="390" r="4" fill="#7d9d86" />
          </g>
          <g className="map-satellites map-satellites-inner">
            <circle cx="442" cy="220" r="4" fill="#4d817c" />
            <circle cx="300" cy="108" r="3" fill="#a78452" />
          </g>
          <circle cx="300" cy="220" r="75" className="map-pulse" />
        </svg>
        <div className="map-core">
          <Database size={38} strokeWidth={1.5} />
          <strong>Dados abertos</strong>
          <span>Novas possibilidades</span>
        </div>
        {nodes.map(({ key, title, subtitle, href, icon: Icon }) => (
          <a className={`map-node map-node-${key}`} href={href} key={key}>
            <span className="map-node-icon">
              <Icon size={21} strokeWidth={1.6} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{subtitle}</small>
            </span>
            <ArrowUpRight className="map-node-arrow" size={14} />
          </a>
        ))}
        <div className="map-dataset">
          <span className="map-file-icon">CSV</span>
          <span>
            <strong>O próximo bom modelo</strong>
            <small>começa por aqui</small>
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
          <span className="map-footer-dot" /> Ciência aberta, caminhos ligados
        </span>
        <button
          type="button"
          className="map-motion-toggle"
          onClick={() => setPaused(!paused)}
          disabled={reduced}
          aria-label={
            reduced
              ? "Animações desativadas: preferência de movimento reduzido"
              : paused
                ? "Retomar animações do mapa"
                : "Pausar animações do mapa"
          }
        >
          {paused || reduced ? <Play size={13} /> : <Pause size={13} />}
          {reduced ? "Sem movimento" : paused ? "Retomar" : "Pausar"}
        </button>
      </div>
    </div>
  );
}
