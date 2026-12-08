import AccountPage, {
  AccountLink,
  AuthProvider,
  authRoutes,
  useAuth,
} from "./Auth";
import "./research-workspace.css";
import { t, useLanguage, LanguageSelector } from "./i18n";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronRight, Menu, X } from "lucide-react";
import { getHealth } from "./api";
import Home, { About } from "./Home";
import { NavigationProvider, routes, useNavigation } from "./Navigation";
import { workRoutes } from "./ResearchWorkspace";
import WorkspaceVisual from "./WorkspaceVisual";
import Collections, { CollectionsProvider } from "./Collections";
import Preparation, { PreparationProvider } from "./Preparation";

const Search = lazy(() => import("./Search"));
const Repositories = lazy(() => import("./Repositories"));
const Diagram = lazy(() => import("./Diagram"));

const pages = [
  {
    path: "/pesquisa",
    label: "Pesquisar",
    title: "Pesquisar datasets",
    description:
      "Explore datasets de investigação. Conheça a origem, refine as opções e encontre o seu ponto de partida.",
    number: "01",
    component: Search,
  },
  {
    path: "/colecoes",
    label: "Coleções",
    title: "Coleções e histórico",
    description:
      "Guarde referências e percursos de pesquisa. Volte às fontes e aos ficheiros quando precisar, sem descarregar datasets para a coleção.",
    number: "02",
    component: Collections,
  },
  {
    path: "/preparacao",
    label: "Preparação",
    title: "Preparação de dados",
    description:
      "Inspecione, transforme e documente. Prepare um pacote para treino de modelos sem perder o rasto da origem.",
    number: "03",
    component: Preparation,
  },
  {
    path: "/repositorios",
    label: "Repositórios",
    title: "Catálogo de repositórios",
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
function Application() {
  const language = useLanguage();
  const auth = useAuth();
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
    const accountTitle = authRoutes.includes(path)
      ? t(
          path === "/conta"
            ? "A minha conta"
            : path === "/registar"
              ? "Criar conta"
              : path === "/entrar"
                ? "Entrar"
                : "Recuperar acesso",
        )
      : undefined;
    document.title = accountTitle
      ? `${accountTitle} · ADS Project`
      : `${t(pages.find((page) => page.path === path)?.label ?? (path === "/" ? t("Índice de dados de investigação") : t("Página não encontrada")))} · ADS Project`;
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
  if (auth.error)
    return (
      <main id="conteudo" tabIndex={-1} className="account-loading">
        <h1>{t("A sua conta está temporariamente indisponível.")}</h1>
        <p role="alert">{auth.error}</p>
        <button onClick={() => auth.refresh()}>{t("Tentar novamente")}</button>
      </main>
    );
  if (auth.loading)
    return (
      <main id="conteudo" tabIndex={-1} className="account-loading">
        <h1>ADS Project</h1>
        <p role="status">{t("A verificar a sua conta…")}</p>
      </main>
    );
  return (
    <PreparationProvider key={`${auth.user?.id ?? "guest"}:${auth.generation}`}>
      <CollectionsProvider>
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
            <a className="brand" href="/" aria-label={t("ADS Índice, início")}>
              <span className="brand-icon">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 28 28"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 5.5h18v17H5z"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M10 10h9M10 14h9M10 18h9"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M6 10h1M6 14h1M6 18h1"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>{" "}
              ADS<span className="brand-light">/ {t("índice")}</span>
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
            <AccountLink />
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
        <div
          className={
            workRoutes.includes(path)
              ? "application-layout is-workspace"
              : "application-layout"
          }
        >
          <main
            id="conteudo"
            tabIndex={-1}
            className={path === "/" ? "home-main" : "workspace-main"}
          >
            {authRoutes.includes(path) && (
              <div className="account-page" key={path}>
                <AccountPage />
              </div>
            )}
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
                    <Suspense
                      fallback={<p role="status">{t("A abrir a página…")}</p>}
                    >
                      <Component />
                    </Suspense>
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
        </div>
        <footer>
          <a className="footer-brand" href="/">
            ADS / {t("índice")}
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
      <a className="skip-link" href="#conteudo">
        {t("Saltar para o conteúdo")}
      </a>
      <AuthProvider>
        <Application />
      </AuthProvider>
    </NavigationProvider>
  );
}
