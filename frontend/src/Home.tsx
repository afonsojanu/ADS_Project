import { t, useLanguage } from "./i18n";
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
  useLanguage();
  return (
    <div className="source-grid">
      {sources.map((source) => (
        <article className="source-card" key={source.name}>
          <div className="source-top">
            <span className={`source-mark ${source.name.toLowerCase()}`}>
              {source.mark}
            </span>
            <span className="source-kind">{t(source.kind)}</span>
          </div>
          <h3>{source.name}</h3>
          <p>{t(source.description)}</p>
          <a href={source.url} target="_blank" rel="noreferrer">
            {t("Visitar a fonte ")}
            <ArrowUpRight size={17} />
            <span className="sr-only">
              : {source.name}
              {t(" (nova janela)")}
            </span>
          </a>
        </article>
      ))}
    </div>
  );
}
export default function Home() {
  useLanguage();
  return (
    <div className="institutional-home">
      <section className="hero home-hero">
        <div className="hero-copy">
          <p className="home-kicker">
            {t("Ciência aberta, investigação com contexto")}
          </p>
          <h1 tabIndex={-1}>{t("Da descoberta aos dados preparados.")}</h1>
          <p className="hero-description">
            {t(
              "Encontre datasets de investigação, compare as fontes e documente cada decisão. Um espaço de trabalho entre o catálogo e o seu próximo estudo.",
            )}
          </p>
          <div className="hero-actions">
            <a className="primary-button" href="/pesquisa">
              {t("Descobrir datasets ")}
              <ArrowRight size={18} />
            </a>
            <a className="quiet-link" href="/sobre">
              {t("Conhecer o projeto ")}
              <ArrowUpRight size={16} />
            </a>
          </div>
          <p className="hero-footnote">
            <Check size={16} />
            {t("Metadados com origem. Seleção sem downloads.")}
          </p>
        </div>
        <DatasetMap />
      </section>
      <section
        className="research-source-strip"
        aria-label={t("Ecossistema de ciência aberta")}
      >
        <p>{t("Explore o ecossistema de ciência aberta")}</p>
        <div>
          {sources.map((source) => (
            <a
              key={source.name}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              <span>{source.mark}</span>
              <strong>{source.name}</strong>
              <ArrowUpRight size={16} />
            </a>
          ))}
        </div>
      </section>
      <section className="research-workflow">
        <div className="section-heading">
          <h2>{t("Uma área de trabalho para cada etapa.")}</h2>
          <p>
            {t(
              "Da pergunta inicial à preparação, o contexto acompanha os dados.",
            )}
          </p>
        </div>
        <div className="research-tool-grid">
          {steps.map(({ n, short, title, text, href, action, icon: Icon }) => (
            <a href={href} key={n}>
              <div className="research-tool-heading">
                <span>{n}</span>
                <Icon size={24} />
              </div>
              <p>{t(short)}</p>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
              <strong>
                {t(action)}
                <ArrowRight size={17} />
              </strong>
            </a>
          ))}
        </div>
      </section>
      <section className="research-principles">
        <div>
          <Network size={30} />
          <h2>{t("A origem faz parte do resultado.")}</h2>
          <p>
            {t(
              "Uma licença, uma versão ou uma transformação pode mudar a forma como usa um dataset. Consulte as fontes, conserve os critérios da pesquisa e registe as decisões de preparação.",
            )}
          </p>
          <a className="quiet-link" href="/diagrama">
            {t("Veja como a aplicação funciona")}
            <ArrowRight size={17} />
          </a>
        </div>
        <dl>
          <div>
            <dt>{t("Descoberta")}</dt>
            <dd>
              {t(
                "Metadados de OpenAIRE e Zenodo, com as diferenças entre fontes à vista.",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Seleção")}</dt>
            <dd>
              {t(
                "Histórico, filtros e índice de resultados. Os datasets permanecem nas fontes.",
              )}
            </dd>
          </div>
          <div>
            <dt>{t("Preparação")}</dt>
            <dd>
              {t(
                "Importação explícita, diagnóstico e decisões humanas antes de transformar os dados.",
              )}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
export function About() {
  useLanguage();
  return (
    <div className="about-content">
      <section className="about-intro">
        <p className="eyebrow">{t("ARQUITETURA E DESENHO DE SOFTWARE")}</p>
        <h2>
          {t("Ciência aberta.")}
          <br />
          {t("Escolhas com contexto.")}
        </h2>
        <p>
          {t(
            "Uma aplicação para descobrir datasets, explorar os seus metadados e preparar dados para treino de modelos de inteligência artificial. O ponto de partida é o ecossistema EOSC/OpenAIRE.",
          )}
        </p>
        <span className="development-badge">{t("Demonstração local")}</span>
      </section>
      <section className="sources-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{t("AS FONTES")}</p>
            <h2>{t("Comece pela origem.")}</h2>
          </div>
        </div>
        <SourceCards />
      </section>
      <section
        className="project-flow"
        id="percurso"
        aria-labelledby="project-flow-title"
      >
        <div className="project-flow-intro">
          <div>
            <p className="eyebrow">{t("COMO AS PEÇAS SE LIGAM")}</p>
            <h2 id="project-flow-title">
              {t("Da primeira pergunta")}
              <br />
              {t("aos dados preparados.")}
            </h2>
            <p>
              {t(
                "Encontrar um dataset é só o começo. O projeto liga a descoberta às decisões que tornam os dados úteis para o seu estudo.",
              )}
            </p>
          </div>
          <div className="project-flow-preview" aria-hidden="true">
            <span>
              <Database size={22} />
              {t(" Fontes abertas")}
            </span>
            <i />
            <span>
              <GitCompareArrows size={22} />
              {t(" As suas escolhas")}
            </span>
            <i />
            <span>
              <SlidersHorizontal size={22} />
              {t(" Dados preparados")}
            </span>
          </div>
        </div>
        <div className="project-flow-stages">
          {[
            {
              n: "01",
              title: t("Descobrir com origem"),
              icon: Database,
              input: t("Uma pergunta de investigação"),
              text: t(
                "Pesquise no OpenAIRE e no Zenodo. Consulte os metadados, a licença e as versões antes de escolher.",
              ),
              output: t("Datasets identificados e fontes consultáveis"),
              href: "/pesquisa",
              action: t("Explorar a pesquisa"),
              tags: [t("Pesquisa"), t("Filtros"), t("Metadados")],
            },
            {
              n: "02",
              title: t("Escolher com critério"),
              icon: GitCompareArrows,
              input: t("Datasets que vale a pena avaliar"),
              text: t(
                "Reúna alternativas numa coleção. Compare o que as fontes descrevem e explore as relações documentadas entre os registos.",
              ),
              output: t("Uma seleção com diferenças à vista"),
              href: "/colecoes",
              action: t("Conhecer as coleções"),
              tags: [t("Coleções"), t("Comparação"), t("Relações")],
            },
            {
              n: "03",
              title: t("Preparar com registo"),
              icon: SlidersHorizontal,
              input: t("Um CSV e autorização para o tratar"),
              text: t(
                "Inspecione o perfil, confirme a limpeza e defina a divisão. Documente o dataset e exporte o pacote depois de o validar.",
              ),
              output: t("Dados, documentação e transformações registadas"),
              href: "/preparacao",
              action: t("Abrir a preparação"),
              tags: [t("Perfil"), t("Treino e teste"), t("Exportação")],
            },
          ].map(
            ({
              n,
              title,
              icon: Icon,
              input,
              text,
              output,
              href,
              action,
              tags,
            }) => (
              <article className="project-flow-stage" key={n}>
                <div className="project-flow-marker">
                  <span>{n}</span>
                  <Icon size={26} strokeWidth={1.5} aria-hidden="true" />
                </div>
                <div className="project-flow-body">
                  <p className="project-flow-input">{t(input)}</p>
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                  <div className="workflow-tags">
                    {tags.map((tag) => (
                      <span key={t(tag)}>{t(tag)}</span>
                    ))}
                  </div>
                  <a className="quiet-link" href={href}>
                    {t(action)} <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
                <div className="project-flow-output">
                  <span>{t("O QUE LEVA CONSIGO")}</span>
                  <p>
                    <Check size={18} aria-hidden="true" />
                    {t(output)}
                  </p>
                </div>
              </article>
            ),
          )}
        </div>
        <div className="project-flow-thread">
          <Network size={21} aria-hidden="true" />
          <div>
            <strong>{t("O contexto acompanha cada decisão.")}</strong>
            <p>
              {t(
                "Origem, licença e proveniência ficam acessíveis. Informação ausente continua assinalada; as escolhas científicas pertencem ao utilizador.",
              )}
            </p>
          </div>
        </div>
      </section>
      <section className="standards-panel">
        <p className="eyebrow">{t("METADADOS QUE VIAJAM COM OS DADOS")}</p>
        <h2>{t("Preparar também é documentar.")}</h2>
        <p>
          {t(
            "O pacote de exportação inclui descrição Croissant, catálogo DCAT, dicionário de dados e um roteiro de reprodução das transformações. A validação estrutural ajuda a identificar problemas; a adequação científica continua a exigir avaliação humana.",
          )}
        </p>
        <div className="workflow-tags">
          <span>Croissant</span>
          <span>DCAT</span>
          <span>{t("Proveniência")}</span>
          <span>{t("Reprodução")}</span>
        </div>
        <a className="quiet-link" href="/preparacao">
          {t("Explorar a preparação ")}
          <ArrowRight size={16} />
        </a>
      </section>
    </div>
  );
}
