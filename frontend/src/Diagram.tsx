import { t, useLanguage, languageName } from "./i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  Expand,
  Search,
  Bookmark,
  GitCompareArrows,
  FileSpreadsheet,
  ListFilter,
  Scissors,
  BookOpen,
  PackageCheck,
  Monitor,
  Server,
  Workflow,
  Globe2,
  Database,
  Cpu,
  HardDrive,
  Focus,
  Move,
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
  getDiagram,
  type DiagramEdge,
  type DiagramNode,
  type View,
} from "./diagramData";
import { useNavigation } from "./Navigation";
import "./diagram.css";
const nodeWidth = 220,
  nodeHeight = 130;
const symbols = {
  discover: Search,
  choose: Bookmark,
  compare: GitCompareArrows,
  import: FileSpreadsheet,
  clean: ListFilter,
  split: Scissors,
  annotate: BookOpen,
  export: PackageCheck,
  browser: Monitor,
  nginx: Server,
  api: Workflow,
  connectors: Globe2,
  sources: Globe2,
  cache: Cpu,
  database: Database,
  processing: FileSpreadsheet,
  bundle: PackageCheck,
};
const captions: Record<string, string> = {
  discover: "OpenAIRE · Zenodo",
  choose: "Coleções da sessão",
  compare: "Metadados e relações",
  import: "Original e perfil",
  clean: "Pré-visualizar e confirmar",
  split: "Treino · validação · teste",
  annotate: "Dicionário e proveniência",
  export: "Dados + Croissant + DCAT",
  browser: "React · TypeScript",
  nginx: "Interface e proxy /api",
  api: "FastAPI · sessões privadas",
  connectors: "Adaptadores HTTP",
  sources: "OpenAIRE · Zenodo · re3data",
  cache: "Reutilização em memória",
  database: "Registos · JSONB · BYTEA",
  processing: "Perfil · limpeza · divisão",
  bundle: "Revisões e checksums",
};
function roundedPath(points: [number, number][]) {
  let d = `M${points[0].join(" ")}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const lengthA = Math.hypot(b[0] - a[0], b[1] - a[1]),
      lengthB = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const radius = Math.min(16, lengthA / 2, lengthB / 2);
    const before = [
      b[0] + ((a[0] - b[0]) * radius) / lengthA,
      b[1] + ((a[1] - b[1]) * radius) / lengthA,
    ];
    const after = [
      b[0] + ((c[0] - b[0]) * radius) / lengthB,
      b[1] + ((c[1] - b[1]) * radius) / lengthB,
    ];
    d += ` L${before.join(" ")} Q${b.join(" ")} ${after.join(" ")}`;
  }
  return d + ` L${points.at(-1)!.join(" ")}`;
}
function connection(edge: DiagramEdge, nodes: DiagramNode[]) {
  const a = nodes.find((n) => n.id === edge.from)!,
    b = nodes.find((n) => n.id === edge.to)!;
  if (a.y === b.y) {
    const forward = b.x > a.x;
    const x1 = a.x + (forward ? nodeWidth : 0),
      x2 = b.x + (forward ? 0 : nodeWidth),
      y = a.y + 65;
    return { d: `M${x1} ${y} H${x2}`, x: (x1 + x2) / 2, y: a.y - 14 };
  }
  if (a.x === b.x) {
    const y1 = a.y + nodeHeight,
      y2 = b.y,
      x = a.x + 110;
    return { d: `M${x} ${y1} V${y2}`, x: x + 10, y: (y1 + y2) / 2 };
  }
  if (edge.from === "api" && edge.to === "database")
    return {
      d: roundedPath([
        [905, 125],
        [942, 125],
        [942, 620],
        [475, 620],
        [475, 590],
      ]),
      x: 820,
      y: 638,
    };
  const x1 = a.x + 110,
    x2 = b.x + 110,
    y1 = a.y + nodeHeight,
    y2 = b.y,
    middle = (y1 + y2) / 2;
  return {
    d: roundedPath([
      [x1, y1],
      [x1, middle],
      [x2, middle],
      [x2, y2],
    ]),
    x: (x1 + x2) / 2,
    y: middle - 10,
  };
}
function saveSVG(view: View) {
  const graph = getDiagram(view);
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
        `<g><rect x="${node.x}" y="${node.y}" width="220" height="130" rx="14" fill="${node.tone === "gold" ? "#f4eedf" : node.tone === "teal" ? "#e5f0eb" : "#ecf3e3"}" stroke="#91aa83"/><text x="${node.x + 18}" y="${node.y + 32}" font-size="10" fill="#4c6650">${escape(node.label)}</text><text x="${node.x + 18}" y="${node.y + 72}" font-size="18" font-weight="bold" fill="#233e31">${escape(node.title)}</text><text x="${node.x + 18}" y="${node.y + 105}" font-size="11" fill="#4c6650">${escape(node.id === "database" ? t("Registos e ficheiros privados") : "ADS / project")}</text></g>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${graph.width}" height="${graph.height + 70}" viewBox="0 -45 ${graph.width} ${graph.height + 70}" role="img"><title>${escape(graph.title)}</title><desc>${escape(t("Diagrama explicativo da aplicação. As ligações representam responsabilidades, não tráfego em tempo real."))}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="#78977c"/></marker></defs><rect x="0" y="-45" width="100%" height="100%" fill="#fafcf6"/><g font-family="Arial,sans-serif"><text x="40" y="-10" font-size="20" fill="#233e31">${escape(graph.title)}</text>${edges}${nodes}</g></svg>`;
  const url = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download =
    languageName() === "en"
      ? `ADS_diagram_${view === "usage" ? "usage" : "architecture"}.svg`
      : `ADS_diagrama_${view === "usage" ? "utilizacao" : "arquitetura"}.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Diagram() {
  const language = useLanguage();
  const [view, setView] = useState<View>("usage"),
    [selected, setSelected] = useState("discover"),
    [guided, setGuided] = useState(false),
    [zoom, setZoom] = useState(1),
    [present, setPresent] = useState(false),
    [feedback, setFeedback] = useState(""),
    [motion, setMotion] = useState(
      () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [autoPlay, setAutoPlay] = useState(false),
    [focusMode, setFocusMode] = useState(false),
    [dragging, setDragging] = useState(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const modal = useRef<HTMLDialogElement>(null),
    viewport = useRef<HTMLDivElement>(null);
  const { path } = useNavigation();
  const graph = useMemo(() => getDiagram(view), [view, language]),
    index = graph.nodes.findIndex((n) => n.id === selected),
    node = graph.nodes[index] ?? graph.nodes[0];
  const connected = new Set([
    selected,
    ...graph.edges.flatMap((edge) =>
      edge.from === selected
        ? [edge.to]
        : edge.to === selected
          ? [edge.from]
          : [],
    ),
  ]);
  const changeView = (next: View) => {
    setView(next);
    setSelected(diagrams[next].nodes[0].id);
    setGuided(false);
    setFeedback("");
  };
  useEffect(() => {
    const start = drag.current,
      area = viewport.current;
    if (start && area?.hasPointerCapture(start.id))
      area.releasePointerCapture(start.id);
    drag.current = null;
    setDragging(false);
  }, [view, present, path]);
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
      setZoom(
        Math.min(
          1,
          (area.clientWidth - 24) / graph.width,
          (area.clientHeight - 24) / graph.height,
        ),
      );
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
      data-focus={focusMode ? "on" : "off"}
    >
      <div className="diagram-panel-heading">
        <div>
          <p className="eyebrow">
            {view === "usage" ? t("O PERCURSO") : t("A ESTRUTURA")}
          </p>
          <h2 id={present ? "diagram-modal-title" : "diagram-title"}>
            {graph.title}
          </h2>
          <p>{graph.subtitle}</p>
        </div>
        {present && (
          <button
            className="diagram-close"
            aria-label={t("Fechar apresentação")}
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
          aria-label={t("Vista do diagrama")}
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
              {t(label)}
            </button>
          ))}
        </div>
        <div className="diagram-tools">
          <button
            aria-label={motion ? t("Pausar animações") : t("Retomar animações")}
            onClick={() => {
              setMotion(!motion);
              if (motion) setAutoPlay(false);
            }}
          >
            {motion ? <Pause size={17} /> : <Play size={17} />}
            <span>{motion ? t("Pausar") : t("Animar")}</span>
          </button>
          <button
            aria-pressed={autoPlay}
            aria-label={t("Percurso automático")}
            onClick={() => {
              setAutoPlay(!autoPlay);
              if (!autoPlay) {
                setMotion(true);
                setGuided(true);
              }
            }}
          >
            <Radio size={17} />
            <span>{t("Automático")}</span>
          </button>
          <button
            aria-label={t("Focar seleção")}
            aria-pressed={focusMode}
            onClick={() => setFocusMode(!focusMode)}
            title={t("Destacar apenas as ligações da seleção")}
          >
            <Focus size={17} />
            <span>{t("Focar")}</span>
          </button>
          <button
            aria-label={t("Diminuir zoom")}
            disabled={zoom <= 0.3}
            onClick={() =>
              setZoom((z) => Math.max(0.3, Math.round((z - 0.2) * 10) / 10))
            }
          >
            <ZoomOut size={18} />
          </button>
          <output aria-label={t("Zoom do diagrama")}>
            {Math.round(zoom * 100)}%
          </output>
          <button
            aria-label={t("Aumentar zoom")}
            disabled={zoom >= 1.6}
            onClick={() =>
              setZoom((z) => Math.min(1.6, Math.round((z + 0.2) * 10) / 10))
            }
          >
            <ZoomIn size={18} />
          </button>
          <button
            aria-label={t("Ajustar mapa")}
            onClick={() => {
              const area = viewport.current;
              if (area)
                setZoom(
                  Math.max(
                    0.25,
                    Math.min(
                      1,
                      (area.clientWidth - 24) / graph.width,
                      (area.clientHeight - 24) / graph.height,
                    ),
                  ),
                );
            }}
          >
            <Expand size={17} />
          </button>
          <button aria-label={t("Repor zoom")} onClick={() => setZoom(1)}>
            <RotateCcw size={17} />
          </button>
          <button
            onClick={() => {
              saveSVG(view);
              setFeedback(t("Diagrama completo exportado em SVG."));
            }}
          >
            <Download size={17} />
            <span>{t("Exportar SVG")}</span>
          </button>
          {!present && (
            <button
              className="diagram-open-presentation"
              onClick={() => {
                setPresent(true);
              }}
            >
              <Expand size={17} />
              <span>{t("Apresentar")}</span>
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
              {view === "usage" ? "etapas" : "componentes"}
              {t(" · selecione para explorar")}
            </span>
            <span className="diagram-flow-status">
              <i aria-hidden="true" />
              {motion ? t("Fluxo animado") : t("Movimento pausado")}
              {t(" · mapa explicativo")}
            </span>
          </div>
          <div
            className={`diagram-viewport ${dragging ? "is-dragging" : ""}`}
            onPointerDown={(event) => {
              if (
                event.pointerType !== "mouse" ||
                event.button !== 0 ||
                (event.target as Element).closest("button,a")
              )
                return;
              const area = event.currentTarget;
              drag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                left: area.scrollLeft,
                top: area.scrollTop,
              };
              area.setPointerCapture(event.pointerId);
              setDragging(true);
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (!start || start.id !== event.pointerId) return;
              event.currentTarget.scrollLeft =
                start.left - (event.clientX - start.x);
              event.currentTarget.scrollTop =
                start.top - (event.clientY - start.y);
            }}
            onPointerUp={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                event.currentTarget.releasePointerCapture(event.pointerId);
              drag.current = null;
              setDragging(false);
            }}
            onPointerCancel={() => {
              drag.current = null;
              setDragging(false);
            }}
            onLostPointerCapture={() => {
              drag.current = null;
              setDragging(false);
            }}
            ref={viewport}
            tabIndex={0}
            role="region"
            aria-label={t(
              "Mapa interativo; desloque para explorar e use Tab para selecionar componentes",
            )}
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
                        className={`diagram-edge ${active ? "diagram-edge-active" : ""} ${focusMode && !active ? "is-muted" : ""}`}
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
                {graph.nodes.map((item, i) => {
                  const Symbol =
                    symbols[item.id as keyof typeof symbols] ?? HardDrive;
                  return (
                    <button
                      key={item.id}
                      className={`diagram-node tone-${item.tone} ${selected === item.id ? "is-selected" : ""} ${focusMode && !connected.has(item.id) ? "is-muted" : ""}`}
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
                      <span className="diagram-node-title">
                        <Symbol
                          size={23}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <strong>{item.title}</strong>
                      </span>
                      <span className="diagram-node-caption">
                        {t(captions[item.id])}
                      </span>
                      <span className="diagram-node-bottom">
                        <span>
                          {view === "usage"
                            ? `${String(i + 1).padStart(2, "0")} / 08`
                            : t("Ver responsabilidade")}
                        </span>
                        {selected === item.id ? (
                          <Check size={16} aria-hidden="true" />
                        ) : (
                          <ArrowUpRight size={16} aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <p className="diagram-map-help">
            <span>
              <Move size={13} aria-hidden="true" />
              {t(
                " Arraste o fundo para explorar · selecione um bloco para conhecer o contexto.",
              )}
            </span>
            <span>{t("Fluxo ilustrativo, sem tráfego em tempo real.")}</span>
          </p>
        </div>
        <aside
          className="diagram-details"
          aria-label={t("Detalhes da seleção")}
          tabIndex={0}
        >
          <div className="diagram-inspector-intro">
            <p className="eyebrow">
              {String(index + 1).padStart(2, "0")} /{" "}
              {view === "usage" ? t("ETAPA") : t("COMPONENTE")}
            </p>
            <h3>{node.title}</h3>
            <p>{node.description}</p>
          </div>
          <div className="diagram-outcome">
            <span>
              {view === "usage"
                ? t("O QUE LEVA CONSIGO")
                : t("RESPONSABILIDADE")}
            </span>
            <p>{node.outcome}</p>
          </div>
          <div className="diagram-inspector-facts">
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
                {t("Abrir esta área ")}
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            )}
          </div>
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
            {guided ? t("Recomeçar percurso") : t("Percorrer o diagrama")}
          </button>
          <span aria-live="polite">
            {guided
              ? t(
                  "Passo {0} de {1} · {2}",
                  index + 1,
                  graph.nodes.length,
                  node.title,
                )
              : t("Selecionado: {0}", node.title)}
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
            <ArrowLeft size={16} aria-hidden="true" />
            {t(" Anterior")}
          </button>
          <button
            disabled={index === graph.nodes.length - 1}
            onClick={() => {
              setAutoPlay(false);
              setGuided(true);
              setSelected(graph.nodes[index + 1].id);
            }}
          >
            {t("Seguinte ")}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      {feedback && (
        <p className="diagram-feedback" role="status">
          {t(feedback)}
        </p>
      )}
    </div>
  );
  return (
    <section
      className="diagram-workspace"
      aria-label={t("Diagrama interativo da aplicação")}
    >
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
          <strong>{t("Utilização")}</strong>
          <span>
            {t(
              "As etapas explicam as possibilidades da aplicação. Não indicam que já foram concluídas na sua sessão.",
            )}
          </span>
        </p>
        <p>
          <strong>{t("Arquitetura")}</strong>
          <span>
            {t(
              "Estrutura da demonstração Docker atual. A aplicação prepara dados e documentação; não treina modelos nem publica datasets.",
            )}
          </span>
        </p>
      </div>
    </section>
  );
}
