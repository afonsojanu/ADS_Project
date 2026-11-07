import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

export const routes = [
  "/",
  "/pesquisa",
  "/colecoes",
  "/preparacao",
  "/repositorios",
  "/sobre",
  "/diagrama",
  "/entrar",
  "/registar",
  "/recuperar-acesso",
  "/verificar-email",
  "/redefinir-palavra-passe",
  "/conta",
] as const;
export type Route = (typeof routes)[number];
const legacy: Record<string, Route> = {
  "#pesquisa": "/pesquisa",
  "#colecoes": "/colecoes",
  "#preparacao": "/preparacao",
  "#repositorios": "/repositorios",
  "#percurso": "/sobre",
};
function currentPath() {
  return (
    (location.pathname === "/" && legacy[location.hash]) ||
    location.pathname.replace(/\/$/, "") ||
    "/"
  );
}
const Context = createContext<{
  path: string;
  visited: Set<string>;
  navigate: (path: string) => void;
} | null>(null);
export function useNavigation() {
  const value = useContext(Context);
  if (!value) throw new Error("Navigation provider missing");
  return value;
}
export function NavigationProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(currentPath);
  const [visited, setVisited] = useState(() => new Set([currentPath()]));
  const previousPath = useRef(path);
  const activePath = useRef(path);
  const scrollPositions = useRef(new Map<string, number>());
  const navigationSource = useRef<"push" | "pop">("push");
  const pointerDeparture = useRef<{
    path: string;
    href: string;
    y: number;
  } | null>(null);
  function focusHeading() {
    document
      .querySelector<HTMLElement>(
        "main > .page-enter:not([hidden]) h1, main > .not-found h1, main > .account-page h1",
      )
      ?.focus({ preventScroll: true });
  }
  function activate(next: string) {
    activePath.current = next;
    setVisited((previous) => new Set([...previous, next]));
    setPath(next);
  }
  function navigate(next: string, departureY = window.scrollY) {
    if (next === path) {
      focusHeading();
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    scrollPositions.current.set(path, departureY);
    navigationSource.current = "push";
    history.pushState(null, "", next);
    activate(next);
  }
  useEffect(() => {
    if (location.pathname === "/" && legacy[location.hash])
      history.replaceState(null, "", currentPath());
    const restoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const pop = () => {
      const oldAnchor = location.pathname === "/" && legacy[location.hash];
      const next = currentPath();
      if (next === activePath.current && !oldAnchor) return;
      scrollPositions.current.set(activePath.current, window.scrollY);
      navigationSource.current = oldAnchor ? "push" : "pop";
      if (oldAnchor) history.replaceState(null, "", next);
      activate(next);
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("hashchange", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("hashchange", pop);
      history.scrollRestoration = restoration;
    };
  }, []);
  useLayoutEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    focusHeading();
    const top =
      navigationSource.current === "pop"
        ? (scrollPositions.current.get(path) ?? 0)
        : 0;
    const restore = () => window.scrollTo({ top, behavior: "instant" });
    restore();
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(restore);
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [path]);
  function follow(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      "a[href]",
    );
    if (!link || link.target || link.hasAttribute("download")) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin) return;
    const target = legacy[url.hash] ?? (url.hash ? null : url.pathname);
    if (!target || !routes.includes(target as Route)) return;
    event.preventDefault();
    const departure = pointerDeparture.current;
    pointerDeparture.current = null;
    navigate(
      target,
      event.detail > 0 &&
        departure?.path === path &&
        departure.href === link.href
        ? departure.y
        : window.scrollY,
    );
  }
  return (
    <Context.Provider value={{ path, visited, navigate }}>
      <div
        onClick={follow}
        onPointerDownCapture={(event) => {
          const link =
            event.target instanceof Element
              ? event.target.closest<HTMLAnchorElement>("a[href]")
              : null;
          pointerDeparture.current =
            link && event.button === 0
              ? { path, href: link.href, y: window.scrollY }
              : null;
        }}
        onPointerCancel={() => {
          pointerDeparture.current = null;
        }}
      >
        {children}
      </div>
    </Context.Provider>
  );
}
