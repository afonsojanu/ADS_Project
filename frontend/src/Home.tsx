import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Database,
  GitCompareArrows,
  Network,
  SlidersHorizontal,
} from "lucide-react";
import DatasetMap from "./DatasetMap";

export const sources = [
  {
    name: "OpenAIRE",
    kind: "Grafo de ciência aberta",
    description:
      "Datasets ligados a publicações, projetos e organizações. Um contexto mais amplo para cada descoberta.",
    url: "https://graph.openaire.eu/",
    mark: "O",
  },
  {
    name: "Zenodo",
    kind: "Repositório de investigação",
    description:
      "Dados publicados, versões e ficheiros. Consulte a licença e conheça a origem antes de trabalhar.",
    url: "https://zenodo.org/",
    mark: "Z",
  },
  {
    name: "re3data",
    kind: "Catálogo de repositórios",
    description:
      "Explore repositórios de diferentes disciplinas e encontre o lugar certo para a sua investigação.",
    url: "https://www.re3data.org/",
    mark: "r3",
  },
];
const steps = [
  {
    n: "01",
    title: "Encontre o ponto de partida.",
    short: "Descobrir",
    text: "Pesquise no OpenAIRE e no Zenodo. Explore os metadados, as versões e a proveniência de cada dataset.",
    href: "/pesquisa",
    action: "Explorar datasets",
    icon: Database,
    tags: ["Metadados", "Filtros", "Proveniência"],
  },
  {
    n: "02",
    title: "Veja o que os aproxima.",
    short: "Organizar",
    text: "Guarde os datasets em coleções, compare as diferenças e explore as relações documentadas nas fontes.",
    href: "/colecoes",
    action: "Abrir coleções",
    icon: GitCompareArrows,
    tags: ["Seleção", "Comparação", "Relações"],
  },
  {
    n: "03",
    title: "Prepare o próximo passo.",
    short: "Preparar",
    text: "Inspecione um CSV, registe a limpeza e separe treino, validação e teste. Exporte os dados com o seu contexto.",
    href: "/preparacao",
    action: "Preparar dados",
    icon: SlidersHorizontal,
    tags: ["Limpeza", "Anotação", "Exportação"],
  },
];
export function SourceCards() {
  return (
    <div className="source-grid">
      {sources.map((source) => (
        <article className="source-card" key={source.name}>
          <div className="source-top">
            <span className={`source-mark ${source.name.toLowerCase()}`}>
              {source.mark}
            </span>
            <span className="source-kind">{source.kind}</span>
          </div>
          <h3>{source.name}</h3>
          <p>{source.description}</p>
          <a href={source.url} target="_blank" rel="noreferrer">
            Visitar a fonte <ArrowUpRight size={17} />
            <span className="sr-only">: {source.name} (nova janela)</span>
          </a>
        </article>
      ))}
    </div>
  );
}
export default function Home() {
  return (
    <>
      <section className="hero home-hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span /> CIÊNCIA ABERTA, NOVAS POSSIBILIDADES
          </p>
          <h1 tabIndex={-1}>
            Bons modelos
            <br />
            começam com
            <br />
            <em>bons dados.</em>
          </h1>
          <p className="hero-description">
            Entre a descoberta e o próximo modelo, há escolhas que fazem a
            diferença. Encontre, compreenda e prepare dados de investigação.
          </p>
          <div className="hero-actions">
            <a className="primary-button" href="/pesquisa">
              Descobrir datasets <ArrowRight size={18} />
            </a>
            <a className="quiet-link" href="/sobre">
              Conhecer o projeto <ArrowUpRight size={16} />
            </a>
          </div>
          <p className="hero-footnote">
            <Check size={14} /> Metadados com origem. Escolhas informadas.
          </p>
        </div>
        <DatasetMap />
      </section>
      <section
        className="ecosystem-strip"
        aria-label="Ecossistema de ciência aberta"
      >
        <span>
          UMA PORTA PARA A<br />
          <strong>ciência aberta.</strong>
        </span>
        <div>
          {sources.map((source) => (
            <a
              href={source.url}
              key={source.name}
              target="_blank"
              rel="noreferrer"
            >
              <span className="ecosystem-mark">{source.mark}</span>
              {source.name}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
        <span className="ecosystem-note">
          Fontes reais.
          <br />
          Contexto preservado.
        </span>
      </section>
      <section className="home-workflow">
        <div className="section-heading">
          <div>
            <p className="eyebrow">MENOS DISTÂNCIA ENTRE IDEIA E DADOS</p>
            <h2>Um percurso. Novas possibilidades.</h2>
          </div>
          <p>
            Uma área para cada etapa.
            <br />O contexto acompanha-o.
          </p>
        </div>
        <div className="workflow-grid">
          {steps.map(
            ({ n, title, short, text, href, action, icon: Icon, tags }) => (
              <a className={`workflow-card workflow-${n}`} href={href} key={n}>
                <div className="workflow-top">
                  <span>
                    {n} / {short}
                  </span>
                  <ArrowUpRight size={19} />
                </div>
                <div className="workflow-visual" aria-hidden="true">
                  <span className="workflow-orbit" />
                  <span className="workflow-orbit workflow-orbit-second" />
                  <span className="workflow-icon">
                    <Icon size={35} strokeWidth={1.3} />
                  </span>
                  <span className="workflow-dot" />
                  <span className="workflow-dot workflow-dot-second" />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
                <div className="workflow-tags">
                  {tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <span className="workflow-action">
                  {action}
                  <ArrowRight size={16} />
                </span>
              </a>
            ),
          )}
        </div>
      </section>
      <section className="home-principles">
        <div>
          <p className="eyebrow">O CONTEXTO TAMBÉM É UM DADO</p>
          <h2>
            Não basta encontrar.
            <br />
            <em>É preciso compreender.</em>
          </h2>
          <p>
            Uma licença, uma versão ou uma transformação pode mudar a forma como
            usa um dataset. Aqui, essas escolhas ficam à vista.
          </p>
          <a className="quiet-link" href="/sobre">
            Como foi pensado <ArrowRight size={16} />
          </a>
        </div>
        <div className="principle-list">
          {[
            {
              icon: Network,
              title: "A origem acompanha os dados",
              text: "Fontes, identificadores e relações declaradas conservam o seu contexto.",
            },
            {
              icon: GitCompareArrows,
              title: "As diferenças ficam claras",
              text: "Compare os metadados e distinga o que é conhecido do que não foi disponibilizado.",
            },
            {
              icon: SlidersHorizontal,
              title: "Cada transformação deixa um rasto",
              text: "O original é preservado e o pacote preparado inclui o percurso de transformação.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <span>
                <Icon size={21} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="home-cta">
        <div>
          <p className="eyebrow">DA CURIOSIDADE AO PRÓXIMO PROJETO</p>
          <h2>
            Os dados estão lá.
            <br />A descoberta começa consigo.
          </h2>
        </div>
        <a className="primary-button" href="/pesquisa">
          Começar a explorar <ArrowRight size={18} />
        </a>
        <div className="cta-contours" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      </section>
    </>
  );
}
export function About() {
  return (
    <div className="about-content">
      <section className="about-intro">
        <p className="eyebrow">ARQUITETURA E DESENHO DE SOFTWARE</p>
        <h2>
          Ciência aberta.
          <br />
          Escolhas com contexto.
        </h2>
        <p>
          Uma aplicação para descobrir datasets, explorar os seus metadados e
          preparar dados para treino de modelos de inteligência artificial. O
          ponto de partida é o ecossistema EOSC/OpenAIRE.
        </p>
        <span className="development-badge">Demonstração local</span>
      </section>
      <section className="sources-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">AS FONTES</p>
            <h2>Comece pela origem.</h2>
          </div>
        </div>
        <SourceCards />
      </section>
      <section className="journey" id="percurso">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DA DESCOBERTA À PREPARAÇÃO</p>
            <h2>Um percurso com contexto.</h2>
          </div>
        </div>
        <div className="step-grid">
          {steps.map(({ n, short, text, icon: Icon }) => (
            <article className="step" key={n}>
              <div className="step-number">
                {n}
                <Icon size={20} />
              </div>
              <h3>{short}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="standards-panel">
        <p className="eyebrow">METADADOS QUE VIAJAM COM OS DADOS</p>
        <h2>Preparar também é documentar.</h2>
        <p>
          O pacote de exportação inclui descrição Croissant, catálogo DCAT,
          dicionário de dados e um roteiro de reprodução das transformações. A
          validação estrutural ajuda a identificar problemas; a adequação
          científica continua a exigir avaliação humana.
        </p>
        <div className="workflow-tags">
          <span>Croissant</span>
          <span>DCAT</span>
          <span>Proveniência</span>
          <span>Reprodução</span>
        </div>
        <a className="quiet-link" href="/preparacao">
          Explorar a preparação <ArrowRight size={16} />
        </a>
      </section>
    </div>
  );
}
