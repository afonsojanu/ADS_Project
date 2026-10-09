import { t, useLanguage, LanguageSelector } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Layers3,
  Menu,
  X,
} from "lucide-react";
import { getHealth } from "./api";
import Home, { About } from "./Home";
import { NavigationProvider, routes, useNavigation } from "./Navigation";
import Repositories from "./Repositories";
import Search from "./Search";
import Diagram from "./Diagram";
import Journey from "./Journey";
import WorkspaceVisual from "./WorkspaceVisual";
import Collections, { CollectionsProvider } from "./Collections";
import Preparation, {
  PreparationProvider,
  usePreparation,
} from "./Preparation";

const pages = [
  {
    path: "/pesquisa",
    label: "Pesquisar",
    title: "A próxima descoberta.",
    description:
      "Explore datasets de investigação. Conheça a origem, refine as opções e encontre o seu ponto de partida.",
    number: "01",
    component: Search,
  },
  {
    path: "/colecoes",
    label: "Coleções",
    title: "Dê contexto às escolhas.",
    description:
      "Reúna os datasets do seu projeto, compare os metadados e explore as ligações que os aproximam.",
    number: "02",
    component: Collections,
  },
  {
    path: "/preparacao",
    label: "Preparação",
    title: "Dos dados ao próximo passo.",
    description:
      "Inspecione, transforme e documente. Prepare um pacote para treino de modelos sem perder o rasto da origem.",
    number: "03",
    component: Preparation,
  },
  {
    path: "/repositorios",
    label: "Repositórios",
    title: "Explore outras origens.",
    description:
      "Cada área tem os seus lugares de descoberta. Conheça os repositórios de ciência aberta catalogados no re3data.",
    number: "04",
    component: Repositories,
  },
  {
    path: "/sobre",
    label: "O projeto",
    title: "Dados abertos. Ideias em movimento.",
    description:
      "Da ciência aberta à preparação de datasets: o projeto, as fontes e as escolhas que ligam este percurso.",
    number: "05",
    component: About,
  },
  {
    path: "/diagrama",
    label: "Diagrama",
    title: "Veja como tudo se liga.",
    description:
      "Do percurso de utilização à arquitetura: explore as etapas, conheça as responsabilidades e conte a história da aplicação.",
    number: "06",
    component: Diagram,
  },
];
function PreparationSteps() {
  useLanguage();
  const { current } = usePreparation();
  const { path } = useNavigation();
  const [active, setActive] = useState("preparacao");
  useEffect(() => {
    if (path !== "/preparacao") return;
    const update = () => {
      const offset =
        (document.querySelector(".header-shell")?.getBoundingClientRect()
          .height ?? 74) +
        (parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--workspace-anchor-gap",
          ),
        ) || 115) +
        4;
      const sections = [
        "preparacao",
        "limpeza",
        "divisao",
        "anotacao",
        "exportacao",
      ];
      setActive(
        sections
          .filter((id) => {
            const element = document.getElementById(id);
            return element && element.getBoundingClientRect().top <= offset;
          })
          .at(-1) ?? "preparacao",
      );
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [current, path]);
  return (
    <nav className="preparation-steps" aria-label={t("Etapas da preparação")}>
      {[
        ["preparacao", t("Inspecionar")],
        ["limpeza", t("Limpar")],
        ["divisao", t("Dividir")],
        ["anotacao", t("Documentar")],
        ["exportacao", t("Exportar")],
      ].map(([id, text], index) => {
        const available =
          index === 0 ||
          (current &&
            (index >= 3 ||
              (current.status !== "expired" &&
                (index === 1 || current.provenance.cleaned_profile))));
        return available ? (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? "step" : undefined}
          >
            <span>{index + 1}</span>
            {text}
          </a>
        ) : (
          <span
            key={id}
            className="preparation-step-disabled"
            aria-disabled="true"
            title={
              index === 2 && current
                ? t("Confirme a limpeza para disponibilizar a divisão.")
                : t("Importe um CSV para disponibilizar esta etapa.")
            }
          >
            <span>{index + 1}</span>
            {text}
          </span>
        );
      })}
    </nav>
  );
}
function Application() {
  const language = useLanguage();
  const { path, visited } = useNavigation();
  const [menu, setMenu] = useState(false);
  const header = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      document.documentElement.style.setProperty(
        "--header-height",
        `${entry.target.getBoundingClientRect().height}px`,
      ),
    );
    if (header.current) observer.observe(header.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      )
        setMenu(false);
    };
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [menu]);
  const [status, setStatus] = useState<"loading" | "online" | "offline">(
    "loading",
  );
  useEffect(() => {
    setMenu(false);
    document.title = `${t(pages.find((page) => page.path === path)?.label ?? (path === "/" ? t("Ciência aberta, novas possibilidades") : t("Página não encontrada")))} · ADS Project`;
  }, [path, language]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    getHealth(controller.signal)
      .then((health) => {
        if (!controller.signal.aborted)
          setStatus(health.status === "ready" ? "online" : "offline");
      })
      .catch(() => setStatus("offline"))
      .finally(() => clearTimeout(timer));
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  return (
    <PreparationProvider>
      <CollectionsProvider>
        <a className="skip-link" href="#conteudo">
          {t("Saltar para o conteúdo")}
        </a>
        <div
          className={`header-shell ${path === "/diagrama" ? "diagram-page-header" : ""}`}
          ref={header}
          onKeyDown={(event) => {
            if (event.key === "Escape" && menu) {
              setMenu(false);
              header.current
                ?.querySelector<HTMLButtonElement>(".menu-toggle")
                ?.focus();
            }
          }}
        >
          <header className="header">
            <a className="brand" href="/" aria-label={t("ADS Project, início")}>
              <span className="brand-icon">
                <Layers3 size={21} />
              </span>{" "}
              ADS<span className="brand-light">/ project</span>
            </a>
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={menu}
              aria-controls="main-navigation"
              aria-label={menu ? t("Fechar navegação") : t("Abrir navegação")}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
            <nav
              id="main-navigation"
              className={menu ? "is-open" : ""}
              aria-label={t("Navegação principal")}
              onClick={() => setMenu(false)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setMenu(false);
                  document
                    .querySelector<HTMLButtonElement>(".menu-toggle")
                    ?.focus();
                }
              }}
            >
              <a href="/" aria-current={path === "/" ? "page" : undefined}>
                {t("Início")}
              </a>
              {pages.map((page) => (
                <a
                  key={page.path}
                  href={page.path}
                  aria-current={path === page.path ? "page" : undefined}
                >
                  {t(page.label)}
                </a>
              ))}
            </nav>
            <LanguageSelector />
            <span className={`service-status ${status}`} role="status">
              <span />
              {status === "online"
                ? t("Serviço disponível")
                : status === "offline"
                  ? t("Serviço indisponível")
                  : t("A verificar serviço")}
            </span>
          </header>
        </div>
        <main
          id="conteudo"
          tabIndex={-1}
          className={path === "/" ? "home-main" : "workspace-main"}
        >
          {path === "/" && (
            <div className="page-enter">
              <Home />
            </div>
          )}
          {pages.map(
            ({
              path: pagePath,
              title,
              label,
              description,
              number,
              component: Component,
            }) =>
              visited.has(pagePath) && (
                <div
                  key={pagePath}
                  hidden={path !== pagePath}
                  className="page-panel page-enter"
                  data-page={pagePath}
                >
                  <div className="page-intro">
                    <div className="breadcrumbs">
                      <a href="/">{t("Início")}</a>
                      <ChevronRight size={13} />
                      <span>{t(label)}</span>
                    </div>
                    <div className="page-intro-copy">
                      <div>
                        <p className="eyebrow">
                          {number} / {t(label).toUpperCase()}
                        </p>
                        <h1 tabIndex={-1}>{t(title)}</h1>
                        <p>{t(description)}</p>
                      </div>
                      {pagePath === "/sobre" ? (
                        <span className="page-watermark" aria-hidden="true">
                          {number}
                        </span>
                      ) : (
                        <WorkspaceVisual path={pagePath} />
                      )}
                    </div>
                  </div>
                  {["/pesquisa", "/colecoes", "/preparacao"].includes(
                    pagePath,
                  ) && (
                    <Journey
                      current={[
                        "/pesquisa",
                        "/colecoes",
                        "/preparacao",
                      ].indexOf(pagePath)}
                    />
                  )}
                  {pagePath === "/preparacao" && <PreparationSteps />}
                  <Component />
                  {pagePath === "/colecoes" && (
                    <a className="quiet-link return-search" href="/pesquisa">
                      {t("Continuar a pesquisa ")}
                      <ArrowRight size={16} />
                    </a>
                  )}
                </div>
              ),
          )}
          {!routes.includes(path as (typeof routes)[number]) && (
            <section className="not-found page-intro">
              <p className="eyebrow">{t("404 / NOVO CAMINHO")}</p>
              <h1 tabIndex={-1}>{t("Esta página não foi encontrada.")}</h1>
              <p>{t("Escolha uma área na navegação ou volte ao início.")}</p>
              <a className="primary-button" href="/">
                {t("Voltar ao início ")}
                <ArrowRight size={18} />
              </a>
            </section>
          )}
        </main>
        <footer>
          <a className="footer-brand" href="/">
            ADS / project
          </a>
          <p>{t("Arquitetura e Desenho de Software · Ciência aberta")}</p>
          <a
            href="https://github.com/afonsojanu/ADS_Project"
            target="_blank"
            rel="noreferrer"
          >
            {t("Repositório do projeto ")}
            <ArrowUpRight size={14} />
          </a>
        </footer>
      </CollectionsProvider>
    </PreparationProvider>
  );
}
export default function App() {
  useLanguage();
  return (
    <NavigationProvider>
      <Application />
    </NavigationProvider>
  );
}
