import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { t, useLanguage } from "./i18n";
import { useNavigation } from "./Navigation";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FolderHeart,
  History,
  LockKeyhole,
  LogOut,
  Mail,
  UserRound,
} from "lucide-react";
import "./auth.css";

interface User {
  id: string;
  name: string;
  email: string;
}
interface SessionInfo {
  user: User | null;
  guest_collections: number;
  guest_preparations: number;
}
interface AuthState extends SessionInfo {
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  generation: number;
  claim: () => Promise<void>;
  invalidate: (notice?: string) => void;
  notice: string;
}
const Context = createContext<AuthState | null>(null);
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw Error("Auth provider missing");
  return value;
}
export async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/auth/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", "X-ADS-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });
  if (!response.ok) {
    const value = await response.json().catch(() => ({}));
    throw Error(
      t(
        value.message ?? "Não foi possível concluir o pedido. Tente novamente.",
      ),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo>({
      user: null,
      guest_collections: 0,
      guest_preparations: 0,
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [generation, setGeneration] = useState(0),
    [notice, setNotice] = useState("");
  const revision = useRef(0);
  async function refresh() {
    const current = ++revision.current;
    try {
      const value = await authRequest<SessionInfo>("me");
      if (current === revision.current) {
        setSession(value);
        setError("");
      }
    } catch {
      if (current === revision.current) {
        setSession({ user: null, guest_collections: 0, guest_preparations: 0 });
        setError(t("Não foi possível verificar a sua conta. Tente novamente."));
      }
    } finally {
      if (current === revision.current) setLoading(false);
    }
  }
  function notify() {
    localStorage.setItem(
      "ads.account.changed",
      String(Date.now()) + Math.random(),
    );
    setGeneration((value) => value + 1);
  }
  useEffect(() => {
    void refresh();
    const changed = (event: StorageEvent) => {
      if (event.key === "ads.account.changed") {
        setLoading(true);
        setSession({ user: null, guest_collections: 0, guest_preparations: 0 });
        setGeneration((value) => value + 1);
        void refresh();
      }
    };
    window.addEventListener("storage", changed);
    return () => {
      ++revision.current;
      window.removeEventListener("storage", changed);
    };
  }, []);
  return (
    <Context.Provider
      value={{
        ...session,
        loading,
        error,
        refresh,
        generation,
        notice,
        claim: async () => {
          await authRequest("import-session", {});
          await refresh();
          notify();
        },
        invalidate: (message = "") => {
          setNotice(message);
          ++revision.current;
          setSession({
            user: null,
            guest_collections: 0,
            guest_preparations: 0,
          });
          setError("");
          notify();
        },
        login: async (email, password) => {
          const user = await authRequest<User>("login", { email, password });
          ++revision.current;
          setSession({ user, guest_collections: 0, guest_preparations: 0 });
          setNotice("");
          setError("");
          await refresh();
          notify();
        },
        logout: async () => {
          await authRequest("logout", {});
          ++revision.current;
          setSession({
            user: null,
            guest_collections: 0,
            guest_preparations: 0,
          });
          setError("");
          notify();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function AccountLink() {
  useLanguage();
  const auth = useAuth();
  return (
    <a
      className="account-link"
      href={auth.user ? "/conta" : "/entrar"}
      aria-label={auth.user ? t("A minha conta") : t("Entrar")}
    >
      <UserRound size={17} />
      <span>{auth.user ? t("A minha conta") : t("Entrar")}</span>
    </a>
  );
}
export function AccountBanner() {
  useLanguage();
  const auth = useAuth();
  if (auth.user)
    return (
      <p className="account-collection-note">
        <Check size={16} />
        {t(
          "Coleções e histórico guardados na sua conta. Pode recuperá-los noutro dispositivo.",
        )}
      </p>
    );
  return (
    <aside className="account-invitation">
      <LockKeyhole size={23} />
      <div>
        <strong>{t("Leve a sua investigação consigo.")}</strong>
        <p>
          {t(
            "Entre ou crie uma conta para recuperar as coleções e o histórico em qualquer dispositivo.",
          )}
        </p>
      </div>
      <a href="/entrar">
        {t("Entrar na conta")}
        <ArrowRight size={16} />
      </a>
    </aside>
  );
}

const forms: Record<string, { title: string; intro: string; action: string }> =
  {
    "/entrar": {
      title: "O seu trabalho, de volta.",
      intro:
        "Entre para continuar nas suas coleções e no histórico de investigação.",
      action: "Entrar na conta",
    },
    "/registar": {
      title: "Um lugar para a sua investigação.",
      intro:
        "Crie a sua conta para guardar pesquisas, organizar referências e retomar o trabalho.",
      action: "Criar conta",
    },
    "/recuperar-acesso": {
      title: "Vamos recuperar o acesso.",
      intro:
        "Indique o email da conta. Enviaremos uma ligação para definir uma nova palavra-passe.",
      action: "Enviar ligação de recuperação",
    },
    "/verificar-email": {
      title: "Confirme o seu email.",
      intro:
        "A confirmação protege o acesso às suas coleções e ao seu histórico.",
      action: "Confirmar email",
    },
    "/redefinir-palavra-passe": {
      title: "Um novo acesso ao seu trabalho.",
      intro: "Escolha uma nova palavra-passe com pelo menos 12 caracteres.",
      action: "Guardar nova palavra-passe",
    },
  };
export const authRoutes = [...Object.keys(forms), "/conta"];
export default function AccountPage() {
  useLanguage();
  const { path, navigate } = useNavigation();
  const auth = useAuth();
  const [email, setEmail] = useState(""),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [token] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get("token") ?? "",
  );
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash.startsWith("#token="))
      history.replaceState(null, "", location.pathname);
  }, []);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : t("Não foi possível concluir o pedido. Tente novamente."),
      );
    } finally {
      setBusy(false);
      requestAnimationFrame(() => feedback.current?.focus());
    }
  }
  const current = forms[path];
  if (auth.loading)
    return (
      <section className="account-loading">
        <p role="status">{t("A verificar a sua conta…")}</p>
      </section>
    );
  if (path === "/conta")
    return (
      <section className="account-dashboard">
        <div className="account-dashboard-heading">
          <div>
            <p>{t("Espaço pessoal")}</p>
            <h1 tabIndex={-1}>
              {auth.user
                ? t("Bem-vindo, {0}.", auth.user.name)
                : t("O seu espaço de investigação.")}
            </h1>
            <p>
              {auth.user?.email ??
                t("Entre para recuperar o seu trabalho guardado.")}
            </p>
          </div>
          {auth.user && (
            <button
              className="secondary-action"
              disabled={busy}
              onClick={() =>
                perform(async () => {
                  await auth.logout();
                  navigate("/entrar");
                })
              }
            >
              <LogOut size={16} />
              {t("Terminar sessão")}
            </button>
          )}
        </div>
        <div ref={feedback} tabIndex={-1}>
          {error && <p role="alert">{t(error)}</p>}
          {message && <p role="status">{t(message)}</p>}
        </div>
        {auth.error && (
          <div className="action-error" role="alert">
            {auth.error}
            <button onClick={() => auth.refresh()}>
              {t("Tentar novamente")}
            </button>
          </div>
        )}
        {auth.user ? (
          <>
            <div className="account-destinations">
              <a href="/colecoes">
                <FolderHeart size={27} />
                <h2>{t("Coleções e histórico")}</h2>
                <p>
                  {t("Pesquisas, filtros e referências ligados à sua conta.")}
                </p>
                <ArrowRight size={20} />
              </a>
              <a href="/pesquisa">
                <History size={27} />
                <h2>{t("Continuar a descobrir")}</h2>
                <p>
                  {t(
                    "Encontre referências e guarde o contexto das suas pesquisas.",
                  )}
                </p>
                <ArrowRight size={20} />
              </a>
            </div>
            {(auth.guest_collections > 0 || auth.guest_preparations > 0) && (
              <aside className="account-import">
                <div>
                  <h2>{t("Trabalho guardado neste navegador")}</h2>
                  <p>
                    {t(
                      "Encontrámos {0} coleção(ões) da sessão anterior. Pode associá-las a esta conta.",
                      auth.guest_collections,
                    )}
                  </p>
                  <p>
                    {t(
                      "Confirme que este trabalho lhe pertence antes de o associar.",
                    )}
                  </p>
                </div>
                <button
                  disabled={busy}
                  onClick={() =>
                    perform(async () => {
                      await auth.claim();
                      navigate("/colecoes");
                    })
                  }
                >
                  {t("Associar o trabalho à minha conta")}
                </button>
              </aside>
            )}
            <p className="account-retention">
              <LockKeyhole size={16} />
              {t(
                "O acesso é privado à sua conta. Os ficheiros importados para preparação continuam sujeitos ao prazo indicado na importação.",
              )}
            </p>
          </>
        ) : (
          <div className="account-signed-out">
            <a className="primary-button" href="/entrar">
              {t("Entrar na conta")}
            </a>
            <a href="/registar">{t("Criar conta")}</a>
          </div>
        )}
      </section>
    );
  if (!current) return null;
  const registering = path === "/registar",
    resetting = path === "/redefinir-palavra-passe",
    verifying = path === "/verificar-email",
    login = path === "/entrar",
    needsPassword = login || registering || resetting;
  return (
    <section className="account-access">
      <div className="account-form-panel">
        <a href="/" className="account-back">
          {t("Voltar ao início")}
        </a>
        <h1 tabIndex={-1}>{t(current.title)}</h1>
        <p>{t(current.intro)}</p>
        {auth.user && (
          <div className="account-already">
            <p>{t("Já tem uma sessão iniciada nesta conta.")}</p>
            <a href="/conta">{t("Abrir a minha conta")}</a>
          </div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void perform(async () => {
              if ((registering || resetting) && password !== confirm)
                throw Error(t("As palavras-passe não coincidem."));
              if (login) {
                await auth.login(email, password);
                setPassword("");
                navigate("/conta");
                return;
              }
              if (registering) {
                const result = await authRequest<{ message: string }>(
                  "register",
                  { name, email, password },
                );
                setPassword("");
                setConfirm("");
                setMessage(t(result.message));
                return;
              }
              if (verifying || resetting) {
                if (!token)
                  throw Error(
                    t("Abra a ligação recebida por email para continuar."),
                  );
                const result = await authRequest<{ message: string }>(
                  verifying ? "verify-email" : "reset-password",
                  verifying ? { token } : { token, password },
                );
                setPassword("");
                setConfirm("");
                if (resetting) {
                  auth.invalidate(result.message);
                  navigate("/entrar");
                  return;
                }
                setMessage(t(result.message));
                return;
              }
              const result = await authRequest<{ message: string }>(
                "forgot-password",
                { email },
              );
              setMessage(t(result.message));
            });
          }}
        >
          {registering && (
            <label>
              {t("O seu nome")}
              <input
                required
                maxLength={100}
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          {!resetting && !verifying && (
            <label>
              {t("Email")}
              <input
                required
                type="email"
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          )}
          {needsPassword && (
            <>
              <label htmlFor="account-password">{t("Palavra-passe")}</label>
              <div className="account-password">
                <input
                  id="account-password"
                  type={visible ? "text" : "password"}
                  required
                  minLength={login ? 1 : 12}
                  maxLength={128}
                  autoComplete={login ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={login ? undefined : "password-guidance"}
                />
                <button
                  type="button"
                  aria-label={
                    visible
                      ? t("Ocultar palavra-passe")
                      : t("Mostrar palavra-passe")
                  }
                  aria-pressed={visible}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {!login && (
                <p id="password-guidance" className="account-field-note">
                  {t(
                    "Use pelo menos 12 caracteres. Pode usar uma frase com espaços.",
                  )}
                </p>
              )}
            </>
          )}
          {(registering || resetting) && (
            <label>
              {t("Confirmar palavra-passe")}
              <input
                required
                type="password"
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
          )}
          <div ref={feedback} tabIndex={-1}>
            {login && auth.notice && (
              <p className="action-feedback" role="status">
                {t(auth.notice)}
              </p>
            )}
            {error && (
              <p className="action-error" role="alert">
                {t(error)}
              </p>
            )}
            {message && (
              <p className="action-feedback" role="status">
                {t(message)}
              </p>
            )}
          </div>
          {!(message && (verifying || resetting)) && (
            <button
              className="account-submit"
              type="submit"
              disabled={busy || (verifying && !token)}
            >
              {busy ? t("A processar…") : t(current.action)}
              <ArrowRight size={18} />
            </button>
          )}
          {message && (verifying || resetting) && (
            <a className="primary-button" href="/entrar">
              {t("Entrar na conta")}
            </a>
          )}
        </form>
        {login && (
          <div className="account-support">
            <a href="/recuperar-acesso">{t("Esqueci-me da palavra-passe")}</a>
            <button
              type="button"
              disabled={busy || !email}
              onClick={() =>
                perform(async () => {
                  const result = await authRequest<{ message: string }>(
                    "resend-verification",
                    { email },
                  );
                  setMessage(t(result.message));
                })
              }
            >
              {t("Reenviar verificação de email")}
            </button>
          </div>
        )}
        {verifying && !token && (
          <p className="action-error">
            {t("Abra a ligação recebida por email para continuar.")}
          </p>
        )}
        <p className="account-switch">
          {login ? t("Ainda não tem conta?") : t("Já tem conta?")}{" "}
          <a href={login ? "/registar" : "/entrar"}>
            {login ? t("Criar conta") : t("Entrar")}
          </a>
        </p>
      </div>
      <aside className="account-story">
        <span className="account-story-symbol">
          <LockKeyhole size={30} />
        </span>
        <h2>{t("As boas perguntas merecem continuidade.")}</h2>
        <p>
          {t(
            "Regresse às suas pesquisas, reúna referências e mantenha o contexto de cada descoberta.",
          )}
        </p>
        <div className="account-story-path" aria-hidden="true">
          <span>
            <Mail size={17} />
            {t("Uma conta")}
          </span>
          <i />
          <span>
            <FolderHeart size={17} />
            {t("As suas coleções")}
          </span>
          <i />
          <span>
            <History size={17} />
            {t("O seu percurso")}
          </span>
        </div>
        <a href="/sobre">
          {t("Conhecer o projeto")}
          <ArrowRight size={16} />
        </a>
      </aside>
    </section>
  );
}
