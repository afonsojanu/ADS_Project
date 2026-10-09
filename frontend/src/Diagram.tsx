import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Expand,
  Layers3,
  Network,
  Play,
  Pause,
  Radio,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  diagrams,
  type DiagramEdge,
  type DiagramNode,
  type View,
} from "./diagramData";
import { useNavigation } from "./Navigation";
import "./diagram.css";
const nodeWidth = 220,
  nodeHeight = 130;
function connection(edge: DiagramEdge, nodes: DiagramNode[]) {
  const a = nodes.find((n) => n.id === edge.from)!,
    b = nodes.find((n) => n.id === edge.to)!;
  if (a.y === b.y) {
    const forward = b.x > a.x;
    const x1 = a.x + (forward ? nodeWidth : 0),
      x2 = b.x + (forward ? 0 : nodeWidth),
      y = a.y + 65;
    return { d: `M${x1} ${y} H${x2}`, x: (x1 + x2) / 2, y: y - 12 };
  }
  if (a.x === b.x) {
    const y1 = a.y + nodeHeight,
      y2 = b.y,
      x = a.x + 110;
    return { d: `M${x} ${y1} V${y2}`, x: x + 10, y: (y1 + y2) / 2 };
  }
  if (edge.from === "api" && edge.to === "database")
    return { d: "M905 125 H942 V620 H475 V590", x: 820, y: 638 };
  const x1 = a.x + 110,
    x2 = b.x + 110,
    y1 = a.y + nodeHeight,
    y2 = b.y,
    middle = (y1 + y2) / 2;
  return {
    d: `M${x1} ${y1} V${middle} H${x2} V${y2}`,
    x: (x1 + x2) / 2,
    y: middle - 10,
  };
}
function saveSVG(view: View) {
  const graph = diagrams[view];
  const escape = (text: string) =>
    text.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[char]!,
    );
  const edges = graph.edges
    .map((edge) => {
      const line = connection(edge, graph.nodes);
      return `<path d="${line.d}" fill="none" stroke="#78977c" stroke-width="2" marker-end="url(#arrow)"/><text x="${line.x}" y="${line.y}" font-size="10" text-anchor="middle" fill="#4c6650" stroke="#fafcf6" stroke-width="4" paint-order="stroke">${escape(edge.label)}</text>`;
    })
    .join("");
  const nodes = graph.nodes
    .map(
      (node) =>
        `<g><rect x="${node.x}" y="${node.y}" width="220" height="130" rx="14" fill="${node.tone === "gold" ? "#f4eedf" : node.tone === "teal" ? "#e5f0eb" : "#ecf3e3"}" stroke="#91aa83"/><text x="${node.x + 18}" y="${node.y + 32}" font-size="10" fill="#4c6650">${escape(node.label)}</text><text x="${node.x + 18}" y="${node.y + 72}" font-size="18" font-weight="bold" fill="#233e31">${escape(node.title)}</text><text x="${node.x + 18}" y="${node.y + 105}" font-size="11" fill="#4c6650">${escape(node.id === "database" ? "Registos e ficheiros privados" : "ADS / project")}</text></g>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${graph.width}" height="${graph.height + 70}" viewBox="0 -45 ${graph.width} ${graph.height + 70}" role="img"><title>${escape(graph.title)}</title><desc>Diagrama explicativo da aplicação. As ligações representam responsabilidades, não tráfego em tempo real.</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="#78977c"/></marker></defs><rect x="0" y="-45" width="100%" height="100%" fill="#fafcf6"/><g font-family="Arial,sans-serif"><text x="40" y="-10" font-size="20" fill="#233e31">${escape(graph.title)}</text>${edges}${nodes}</g></svg>`;
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `ADS_diagrama_${view === "usage" ? "utilizacao" : "arquitetura"}.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Diagram() {
  const [view, setView] = useState<View>("usage"),
    [selected, setSelected] = useState("discover"),
    [guided, setGuided] = useState(false),
    [zoom, setZoom] = useState(1),
    [present, setPresent] = useState(false),
    [feedback, setFeedback] = useState(""),
    [motion, setMotion] = useState(
      () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [autoPlay, setAutoPlay] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    viewport = useRef<HTMLDivElement>(null);
  const { path } = useNavigation();
  const graph = diagrams[view],
    index = graph.nodes.findIndex((n) => n.id === selected),
    node = graph.nodes[index] ?? graph.nodes[0];
  const changeView = (next: View) => {
    setView(next);
    setSelected(diagrams[next].nodes[0].id);
    setGuided(false);
    setFeedback("");
  };
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (preference.matches) {
        setMotion(false);
        setAutoPlay(false);
      }
    };
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!autoPlay || !motion || path !== "/diagrama") return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setSelected(
        (current) =>
          graph.nodes[
            (graph.nodes.findIndex((n) => n.id === current) + 1) %
              graph.nodes.length
          ].id,
      );
      setGuided(true);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoPlay, motion, path, graph]);
  useEffect(() => {
    if (!present) return;
    modal.current?.showModal();
    modal.current?.querySelector<HTMLButtonElement>(".diagram-close")?.focus();
    return () => {
      modal.current?.close();
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLButtonElement>(".diagram-open-presentation")
          ?.focus({ preventScroll: true }),
      );
    };
  }, [present]);
  useEffect(() => {
    if (path !== "/diagrama") setPresent(false);
  }, [path]);
  useEffect(() => {
    const area = viewport.current;
    if (area && area.clientWidth >= 550)
      setZoom(Math.min(1, (area.clientWidth - 24) / graph.width));
  }, [view, present, graph.width]);
  useEffect(() => {
    const area = viewport.current;
    if (!area) return;
    area.scrollTo({
      left: Math.max(0, (node.x + 110) * zoom - area.clientWidth / 2),
      top: Math.max(0, (node.y + 65) * zoom - area.clientHeight / 2),
      behavior: "instant",
    });
  }, [selected, zoom, present, view, node.x, node.y]);
  const panel = (
    <div
      className={`diagram-panel ${present ? "diagram-present" : ""}`}
      data-motion={motion && path === "/diagrama" ? "running" : "paused"}
    >
      <div className="diagram-panel-heading">
        <div>
          <p className="eyebrow">
            {view === "usage" ? "O PERCURSO" : "A ESTRUTURA"}
          </p>
          <h2 id={present ? "diagram-modal-title" : "diagram-title"}>
            {graph.title}
          </h2>
          <p>{graph.subtitle}</p>
        </div>
        {present && (
          <button
            className="diagram-close"
            aria-label="Fechar apresentação"
            onClick={() => setPresent(false)}
          >
            <X size={22} />
          </button>
        )}
      </div>
      <div className="diagram-toolbar">
        <div
          className="diagram-tabs"
          role="tablist"
          aria-label="Vista do diagrama"
        >
          {(
            [
              ["usage", "Como se utiliza"],
              ["architecture", "Como está construída"],
            ] as const
          ).map(([value, label]) => (
            <button
              role="tab"
              key={value}
              id={`${present ? "present" : "page"}-tab-${value}`}
              aria-selected={view === value}
              aria-controls={`${present ? "present" : "page"}-diagram-content`}
              tabIndex={view === value ? 0 : -1}
              onClick={() => changeView(value)}
              onKeyDown={(event) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? "usage"
                      : event.key === "End"
                        ? "architecture"
                        : view === "usage"
                          ? "architecture"
                          : "usage";
                  changeView(next);
                  document
                    .getElementById(
                      `${present ? "present" : "page"}-tab-${next}`,
                    )
                    ?.focus();
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="diagram-tools">
          <button
            aria-label={motion ? "Pausar animações" : "Retomar animações"}
            onClick={() => {
              setMotion(!motion);
              if (motion) setAutoPlay(false);
            }}
          >
            {motion ? <Pause size={17} /> : <Play size={17} />}
            <span>{motion ? "Pausar" : "Animar"}</span>
          </button>
          <button
            aria-pressed={autoPlay}
            aria-label="Percurso automático"
            onClick={() => {
              setAutoPlay(!autoPlay);
              if (!autoPlay) {
                setMotion(true);
                setGuided(true);
              }
            }}
          >
            <Radio size={17} />
            <span>Automático</span>
          </button>
          <button
            aria-label="Diminuir zoom"
            disabled={zoom <= 0.3}
            onClick={() =>
              setZoom((z) => Math.max(0.3, Math.round((z - 0.2) * 10) / 10))
            }
          >
            <ZoomOut size={18} />
          </button>
          <output aria-label="Zoom do diagrama">
            {Math.round(zoom * 100)}%
          </output>
          <button
            aria-label="Aumentar zoom"
            disabled={zoom >= 1.6}
            onClick={() =>
              setZoom((z) => Math.min(1.6, Math.round((z + 0.2) * 10) / 10))
            }
          >
            <ZoomIn size={18} />
          </button>
          <button
            aria-label="Ajustar mapa"
            onClick={() => {
              const width = viewport.current?.clientWidth ?? graph.width;
              setZoom(Math.max(0.25, Math.min(1, (width - 24) / graph.width)));
            }}
          >
            <Expand size={17} />
          </button>
          <button aria-label="Repor zoom" onClick={() => setZoom(1)}>
            <RotateCcw size={17} />
          </button>
          <button
            onClick={() => {
              saveSVG(view);
              setFeedback("Diagrama completo exportado em SVG.");
            }}
          >
            <Download size={17} />
            <span>Exportar SVG</span>
          </button>
          {!present && (
            <button
              className="diagram-open-presentation"
              onClick={() => {
                setPresent(true);
              }}
            >
              <Expand size={17} />
              <span>Apresentar</span>
            </button>
          )}
        </div>
      </div>
      <div
        className="diagram-layout"
        role="tabpanel"
        id={`${present ? "present" : "page"}-diagram-content`}
        aria-labelledby={`${present ? "present" : "page"}-tab-${view}`}
      >
        <div className="diagram-map-column">
          <div className="diagram-map-caption">
            <span>
              <Network size={15} aria-hidden="true" /> {graph.nodes.length}{" "}
              {view === "usage" ? "etapas" : "componentes"} · selecione para
              explorar
            </span>
            <span className="diagram-flow-status">
              <i aria-hidden="true" />
              {motion ? "Fluxo animado" : "Movimento pausado"} · mapa
              explicativo
            </span>
          </div>
          <div
            className="diagram-viewport"
            ref={viewport}
            tabIndex={0}
            role="region"
            aria-label="Mapa interativo; desloque para explorar e use Tab para selecionar componentes"
          >
            <div
              className="diagram-size"
              style={{ width: graph.width * zoom, height: graph.height * zoom }}
            >
              <div
                className="diagram-canvas"
                style={{
                  width: graph.width,
                  height: graph.height,
                  transform: `scale(${zoom})`,
                }}
              >
                <svg
                  width={graph.width}
                  height={graph.height}
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id={`${present ? "present" : "page"}-arrow`}
                      viewBox="0 0 10 10"
                      refX="9"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M0 0L10 5L0 10Z" fill="#78977c" />
                    </marker>
                  </defs>
                  {graph.edges.map((edge, edgeIndex) => {
                    const line = connection(edge, graph.nodes),
                      active = edge.from === selected || edge.to === selected;
                    return (
                      <g
                        key={`${edge.from}-${edge.to}`}
                        className={`diagram-edge ${active ? "diagram-edge-active" : ""}`}
                      >
                        <path
                          d={line.d}
                          markerEnd={`url(#${present ? "present" : "page"}-arrow)`}
                        />
                        <path
                          className="diagram-flow-line"
                          d={line.d}
                          pathLength={100}
                        />
                        {[0, 1].map((particle) => (
                          <circle
                            key={particle}
                            className="diagram-particle"
                            r={active ? 3.8 : 2.8}
                            style={{
                              offsetPath: `path("${line.d}")`,
                              animationDuration: `${3.2 + edgeIndex * 0.23}s`,
                              animationDelay: `${-particle * 2 - edgeIndex * 0.41}s`,
                            }}
                          />
                        ))}
                        <text x={line.x} y={line.y} textAnchor="middle">
                          {edge.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                {graph.nodes.map((item, i) => (
                  <button
                    key={item.id}
                    className={`diagram-node tone-${item.tone} ${selected === item.id ? "is-selected" : ""}`}
                    style={{
                      left: item.x,
                      top: item.y,
                      width: nodeWidth,
                      height: nodeHeight,
                    }}
                    aria-pressed={selected === item.id}
                    onClick={() => {
                      setSelected(item.id);
                      setAutoPlay(false);
                      setFeedback("");
                    }}
                  >
                    <span className="diagram-node-label">{item.label}</span>
                    <strong>{item.title}</strong>
                    <span className="diagram-node-bottom">
                      <span>
                        {view === "usage"
                          ? `${String(i + 1).padStart(2, "0")} / 08`
                          : "Ver responsabilidade"}
                      </span>
                      {selected === item.id ? (
                        <Check size={16} aria-hidden="true" />
                      ) : (
                        <ArrowUpRight size={16} aria-hidden="true" />
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="diagram-map-help">
            Use o zoom ou desloque o mapa. As ligações mostram o percurso e as
            responsabilidades; não representam tráfego em tempo real.
          </p>
        </div>
        <aside
          className="diagram-details"
          aria-label="Detalhes da seleção"
          tabIndex={0}
        >
          <p className="eyebrow">
            {String(index + 1).padStart(2, "0")} /{" "}
            {view === "usage" ? "ETAPA" : "COMPONENTE"}
          </p>
          <h3>{node.title}</h3>
          <p>{node.description}</p>
          <div className="diagram-outcome">
            <span>
              {view === "usage" ? "O QUE LEVA CONSIGO" : "RESPONSABILIDADE"}
            </span>
            <p>{node.outcome}</p>
          </div>
          <ul>
            {node.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          {node.href && (
            <a
              className="quiet-link"
              href={node.href}
              onClick={() => {
                if (present) setPresent(false);
              }}
            >
              Abrir esta área <ArrowRight size={16} aria-hidden="true" />
            </a>
          )}
        </aside>
      </div>
      <div className="diagram-guide">
        <div>
          <button
            className="diagram-guide-start"
            onClick={() => {
              setAutoPlay(false);
              setGuided(true);
              setSelected(graph.nodes[0].id);
            }}
          >
            <Play size={16} aria-hidden="true" />
            {guided ? "Recomeçar percurso" : "Percorrer o diagrama"}
          </button>
          <span aria-live="polite">
            {guided
              ? `Passo ${index + 1} de ${graph.nodes.length} · ${node.title}`
              : `Selecionado: ${node.title}`}
          </span>
        </div>
        <div>
          <button
            disabled={index === 0}
            onClick={() => {
              setAutoPlay(false);
              setGuided(true);
              setSelected(graph.nodes[index - 1].id);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Anterior
          </button>
          <button
            disabled={index === graph.nodes.length - 1}
            onClick={() => {
              setAutoPlay(false);
              setGuided(true);
              setSelected(graph.nodes[index + 1].id);
            }}
          >
            Seguinte <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {feedback && (
        <p className="diagram-feedback" role="status">
          {feedback}
        </p>
      )}
    </div>
  );
  return (
    <section
      className="diagram-workspace"
      aria-label="Diagrama interativo da aplicação"
    >
      <div className="diagram-intro-note">
        <Layers3 size={24} aria-hidden="true" />
        <p>
          <strong>Uma aplicação, duas formas de a compreender.</strong> Explore
          o percurso de utilização ou conheça as peças que o suportam. No modo
          de apresentação, avance ao ritmo da sua explicação.
        </p>
      </div>
      {!present && panel}
      <dialog
        className="diagram-dialog"
        ref={modal}
        aria-labelledby="diagram-modal-title"
        onCancel={(event) => {
          event.preventDefault();
          setPresent(false);
        }}
      >
        {present && modal.current && createPortal(panel, modal.current)}
      </dialog>
      <div className="diagram-footnotes">
        <p>
          <strong>Utilização</strong>
          <span>
            As etapas explicam as possibilidades da aplicação. Não indicam que
            já foram concluídas na sua sessão.
          </span>
        </p>
        <p>
          <strong>Arquitetura</strong>
          <span>
            Estrutura da demonstração Docker atual. A aplicação prepara dados e
            documentação; não treina modelos nem publica datasets.
          </span>
        </p>
      </div>
    </section>
  );
}
