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
import ResearchAtlas from "./ResearchAtlas";
import { useState } from "react";
import { useNavigation } from "./Navigation";
import { useCollections } from "./Collections";
import { Search as SearchIcon } from "lucide-react";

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
  const [query, setQuery] = useState("");
  const navigation = useNavigation();
  const collections = useCollections();
  return (
    <div className="atlas-home research-home">
      <section className="atlas-hero research-entry">
        <div className="entry-ruler" aria-hidden="true">
          <span>ADS / INDEX</span>
          <span>OPEN SCIENCE · RESEARCH DATA</span>
          <span>01 — 03</span>
        </div>
        <div className="entry-grid">
          <div className="entry-statement">
            <p className="atlas-product-name">
              {t("Um espaço de trabalho para dados de investigação")}
            </p>
            <h1 tabIndex={-1}>
              {t("Da pergunta ao dataset.")}
              <br />
              <em>{t("Sem perder a origem.")}</em>
            </h1>
            <p className="entry-summary">
              {t(
                "Descubra dados em fontes abertas, avalie os metadados e guarde um índice da sua investigação. Os ficheiros continuam no repositório que os publicou.",
              )}
            </p>
          </div>
          <div
            className="entry-capabilities"
            aria-label={t("O que pode fazer")}
          >
            <div className="entry-capabilities-title">
              <span>{t("NA APLICAÇÃO")}</span>
              <span>ADS / 2026</span>
            </div>
            <a href="/pesquisa">
              <span>01</span>
              <strong>{t("Pesquisar datasets")}</strong>
              <ArrowUpRight size={18} />
            </a>
            <a href="/colecoes">
              <span>02</span>
              <strong>{t("Guardar referências")}</strong>
              <ArrowUpRight size={18} />
            </a>
            <a href="/preparacao">
              <span>03</span>
              <strong>{t("Preparar um CSV")}</strong>
              <ArrowUpRight size={18} />
            </a>
            <p>
              {t(
                "Uma pesquisa pode ser retomada. Uma referência pode ser consultada. Cada preparação deixa um registo.",
              )}
            </p>
          </div>
        </div>
        <form
          className="atlas-search"
          onSubmit={(event) => {
            event.preventDefault();
            if (!query.trim()) return;
            collections.setReplay({
              q: query.trim(),
              source: "all",
              page: 1,
              page_size: 12,
              subject: "",
              license: "",
              access: "",
              format: "",
              sort: "relevance",
            });
            navigation.navigate("/pesquisa");
          }}
        >
          <SearchIcon size={22} aria-hidden="true" />
          <label className="sr-only" htmlFor="home-dataset-query">
            {t("Pesquisar datasets de ciência aberta")}
          </label>
          <input
            id="home-dataset-query"
            required
            maxLength={200}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("Pesquise por tema, palavra-chave ou pergunta")}
          />
          <span>{t("OpenAIRE e Zenodo")}</span>
          <button type="submit">
            {t("Pesquisar")}
            <ArrowRight size={18} />
          </button>
        </form>
        <div className="entry-search-note">
          <span>{t("PESQUISA FEDERADA")}</span>
          <span>{t("Metadados na aplicação · ficheiros na origem")}</span>
        </div>
      </section>
      <section className="entry-atlas">
        <div className="entry-section-heading">
          <div>
            <span>{t("O PERCURSO")}</span>
            <h2>{t("Uma ligação entre fontes, decisões e dados.")}</h2>
          </div>
          <p>
            {t(
              "Explore as três etapas. O diagrama explica o funcionamento da aplicação; não representa resultados de pesquisa em tempo real.",
            )}
          </p>
        </div>
        <ResearchAtlas />
      </section>
      <section
        className="atlas-source-directory research-source-strip"
        aria-label={t("Ecossistema de ciência aberta")}
      >
        <p>{t("FONTES CONSULTADAS")}</p>
        <div>
          {sources.map((source) => (
            <a
              href={source.url}
              key={source.name}
              target="_blank"
              rel="noreferrer"
            >
              <strong>{source.name}</strong>
              <span>{t(source.kind)}</span>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </div>
      </section>
      <section className="entry-library">
        <div className="entry-library-intro">
          <span>{t("BIBLIOTECA DE INVESTIGAÇÃO")}</span>
          <h2>
            {t("Guarde a referência. Volte ao ficheiro quando precisar.")}
          </h2>
          <p>
            {t(
              "As coleções organizam o que encontrou sem copiar datasets. Pode rever títulos, autores, DOI, licenças, versões e ligações para os ficheiros publicados na origem.",
            )}
          </p>
          <a href="/colecoes">
            {t("Explorar as coleções")} <ArrowUpRight size={18} />
          </a>
        </div>
        <div
          className="entry-library-ledger"
          aria-label={t("O que fica guardado")}
        >
          <div>
            <span>01 / ADS</span>
            <strong>{t("Índice da pesquisa")}</strong>
            <p>
              {t(
                "Termos, filtros, fontes consultadas e resultados selecionados.",
              )}
            </p>
          </div>
          <div>
            <span>02 / ADS</span>
            <strong>{t("Referências dos datasets")}</strong>
            <p>
              {t(
                "Metadados e ligações para voltar à publicação e aos ficheiros.",
              )}
            </p>
          </div>
          <div>
            <span>03 / {t("ORIGEM")}</span>
            <strong>{t("Ficheiros de investigação")}</strong>
            <p>
              {t("Continuam no Zenodo ou no repositório que os disponibiliza.")}
            </p>
          </div>
        </div>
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
