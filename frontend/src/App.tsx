import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  Check,
  Database,
  GitCompareArrows,
  Layers3,
  Network,
  Sparkles,
} from "lucide-react";
import { getHealth } from "./api";
import Repositories from "./Repositories";
import Search from "./Search";
import Collections, { CollectionsProvider } from "./Collections";
import Preparation, { PreparationProvider } from "./Preparation";

const sources = [
  {
    name: "OpenAIRE",
    kind: "Grafo de ciência aberta",
    description:
      "Datasets e as ligações que os aproximam de publicações, projetos e organizações.",
    url: "https://graph.openaire.eu/",
    mark: "O",
  },
  {
    name: "Zenodo",
    kind: "Repositório de investigação",
    description:
      "Dados publicados, versões, licenças e ficheiros que pode consultar na origem.",
    url: "https://zenodo.org/",
    mark: "Z",
  },
  {
    name: "re3data",
    kind: "Catálogo de repositórios",
    description:
      "Um ponto de partida para encontrar repositórios de diferentes áreas científicas.",
    url: "https://www.re3data.org/",
    mark: "r3",
  },
];

export default function App() {
  const [status, setStatus] = useState<"loading" | "online" | "offline">(
    "loading",
  );
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    getHealth(controller.signal)
      .then((health) => {
        if (active) setStatus(health.status === "ready" ? "online" : "offline");
      })
      .catch(() => {
        if (active) setStatus("offline");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  return (
    <PreparationProvider>
      <CollectionsProvider>
        <a className="skip-link" href="#conteudo">
          Saltar para o conteúdo
        </a>
        <header className="header">
          <a className="brand" href="#" aria-label="ADS Project, início">
            <span className="brand-icon">
              <Layers3 size={21} />
            </span>{" "}
            ADS<span className="brand-light">/ project</span>
          </a>
          <nav aria-label="Navegação principal">
            <a href="#pesquisa">Pesquisar datasets</a>
            <a href="#repositorios">Repositórios</a>
            <a href="#colecoes">Coleções</a>
            <a href="#preparacao">Preparação</a>
            <a href="#percurso">Como funciona</a>
            <a
              href="https://github.com/afonsojanu/ADS_Project"
              target="_blank"
              rel="noreferrer"
            >
              O projeto <ArrowUpRight size={15} />
            </a>
          </nav>
          <span className={`service-status ${status}`} role="status">
            <span />
            {status === "online"
              ? "Serviço disponível"
              : status === "offline"
                ? "Serviço indisponível"
                : "A verificar serviço"}
          </span>
        </header>
        <main id="conteudo">
          <section className="hero">
            <div className="hero-copy">
              <p className="eyebrow">
                <span /> CIÊNCIA ABERTA, NOVAS POSSIBILIDADES
              </p>
              <h1>
                Bons modelos
                <br />
                começam com
                <br />
                <em>bons dados.</em>
              </h1>
              <p className="hero-description">
                Encontre dados de investigação, conheça a sua origem e prepare o
                próximo passo do seu projeto de inteligência artificial.
              </p>
              <a className="primary-button" href="#pesquisa">
                Descobrir datasets <ArrowDown size={18} />
              </a>
              <p className="hero-footnote">
                <Check size={14} /> Metadados com origem. Escolhas informadas.
              </p>
            </div>
            <div className="data-art" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <span className="art-label label-one">DESCOBRIR</span>
              <span className="art-label label-two">RELACIONAR</span>
              <span className="art-label label-three">PREPARAR</span>
              <div className="art-core">
                <Database size={46} />
                <span>dados abertos</span>
              </div>
              <div className="art-node node-one">
                <Network size={24} />
              </div>
              <div className="art-node node-two">
                <GitCompareArrows size={24} />
              </div>
              <div className="art-node node-three">
                <Sparkles size={23} />
              </div>
              <div className="art-caption">
                <span className="little-dot" /> Conhecimento que se liga.
              </div>
            </div>
          </section>
          <section className="sources-section" id="fontes">
            <div className="section-heading">
              <div>
                <p className="eyebrow">UM ECOSSISTEMA, DIFERENTES CAMINHOS</p>
                <h2>Comece pela origem.</h2>
              </div>
              <p>
                Conheça os serviços de ciência aberta
                <br />
                que vão dar vida à pesquisa.
              </p>
            </div>
            <div className="source-grid">
              {sources.map((source) => (
                <article className="source-card" key={source.name}>
                  <div className="source-top">
                    <span
                      className={`source-mark ${source.name.toLowerCase()}`}
                    >
                      {source.mark}
                    </span>
                    <span className="source-kind">{source.kind}</span>
                  </div>
                  <h3>{source.name}</h3>
                  <p>{source.description}</p>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    Visitar a fonte <ArrowUpRight size={17} />
                    <span className="sr-only">
                      : {source.name} (nova janela)
                    </span>
                  </a>
                </article>
              ))}
            </div>
          </section>
          <Search />
          <Collections />
          <Preparation />
          <Repositories />
          <section className="journey" id="percurso">
            <div className="section-heading">
              <div>
                <p className="eyebrow">DA DESCOBERTA À PREPARAÇÃO</p>
                <h2>Um percurso com contexto.</h2>
              </div>
              <span className="development-badge">Em desenvolvimento</span>
            </div>
            <div className="step-grid">
              {[
                {
                  n: "01",
                  icon: Database,
                  title: "Encontre",
                  text: "Pesquise e consulte os metadados disponíveis.",
                },
                {
                  n: "02",
                  icon: GitCompareArrows,
                  title: "Compare",
                  text: "Selecione opções e avalie as diferenças.",
                },
                {
                  n: "03",
                  icon: Network,
                  title: "Relacione",
                  text: "Explore ligações documentadas entre recursos.",
                },
                {
                  n: "04",
                  icon: BookOpen,
                  title: "Prepare",
                  text: "Organize os dados e registe cada transformação.",
                },
              ].map((step) => (
                <article className="step" key={step.n}>
                  <div className="step-number">
                    {step.n}
                    <step.icon size={20} />
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
            <p className="implementation-note">
              Já pode pesquisar, selecionar, comparar metadados, seguir relações
              declaradas e inspecionar CSVs. As transformações e a exportação
              estão em desenvolvimento.
            </p>
          </section>
        </main>
        <footer>
          <span className="footer-brand">ADS / project</span>
          <p>Arquitetura e Desenho de Software · Ciência aberta</p>
          <span>Dados com contexto.</span>
        </footer>
      </CollectionsProvider>
    </PreparationProvider>
  );
}
