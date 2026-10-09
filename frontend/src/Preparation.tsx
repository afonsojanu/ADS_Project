import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Cleaning from "./Cleaning";
import { useNavigation } from "./Navigation";
import Split from "./Split";
import Annotation from "./Annotation";
import Export from "./Export";
import { type Source } from "./metadata";

export interface Profile {
  row_count: number;
  column_count: number;
  duplicate_rows: number;
  columns: {
    name: string;
    inferred_type: string;
    missing: number;
    distinct: number;
    minimum: number | null;
    maximum: number | null;
  }[];
  sample: string[][];
  sample_limit: number;
  sample_cell_limit: number;
  sample_truncated: boolean;
  missing_policy: string;
  type_scope: string;
}
export interface Prepared {
  id: string;
  status: string;
  expires_at: string;
  provenance: {
    filename: string;
    origin: string;
    license: string | null;
    sha256: string;
    size_bytes: number;
    profile: Profile;
    cleaned_profile?: Profile;
    cleaning_revision?: number;
    split_revision?: number;
    split_report?: {
      counts: Record<string, number>;
      fraction_scope: string;
      fitted: Record<string, unknown>;
      fit_scope: string;
    };
    cleaning_report?: {
      original_rows: number;
      result_rows: number;
      removed_duplicates: number;
      removed_missing_rows: number;
      filled_cells: number;
      result_sha256: string;
    };
    doi?: string | null;
  };
  parameters: {
    separator: string;
    encoding: string;
    split?: {
      target: string;
      task: string;
      mode: string;
      partition_column: string | null;
      train: number;
      validation: number;
      test: number;
      seed: number;
      numeric_columns: string[];
      imputation: string;
      standardize: boolean;
    };
    cleaning?: {
      columns: string[];
      drop_duplicates: boolean;
      missing_policy: "keep" | "drop" | "constant";
      constant: string;
    };
  };
}
interface Summary {
  id: string;
  filename: string;
  status: string;
  expires_at: string;
}
interface Candidate {
  record_id: string;
  filename: string;
  license: string | null;
  title: string | null;
}
interface Limits {
  max_upload_bytes: number;
  temporary_retention_hours: number;
}
interface State {
  limits: Limits;
  current: Prepared | null;
  values: Summary[];
  candidate: Candidate | null;
  busy: boolean;
  error: string;
  choose: (value: Candidate | null) => void;
  select: (id: string) => Promise<void>;
  local: (file: File, separator: string, license: string) => Promise<void>;
  remote: (separator: string) => Promise<void>;
  remove: () => Promise<void>;
  update: (value: Prepared) => void;
}
const Context = createContext<State | null>(null);
export function usePreparation() {
  const value = useContext(Context);
  if (!value) throw new Error("Preparation provider missing");
  return value;
}
export async function preparationRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "X-ADS-Request": "1", ...init.headers },
    signal: init.signal
      ? AbortSignal.any([init.signal, AbortSignal.timeout(60000)])
      : AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const value = await response.json().catch(() => ({}));
    throw new Error(
      value.message ??
        "Não foi possível importar ou consultar esta preparação.",
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function PreparationProvider({ children }: { children: ReactNode }) {
  const { navigate } = useNavigation();
  const [limits, setLimits] = useState<Limits>({
    max_upload_bytes: 20 * 1024 * 1024,
    temporary_retention_hours: 24,
  });
  const [current, setCurrent] = useState<Prepared | null>(null);
  const [values, setValues] = useState<Summary[]>([]);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const active = useRef<string | null>(null);
  const changing = useRef(false);
  function retain(value: Prepared) {
    active.current = value.id;
    setCurrent(value);
    localStorage.setItem("ads_preparation", value.id);
    setValues((old) => [
      {
        id: value.id,
        filename: value.provenance.filename,
        status: value.status,
        expires_at: value.expires_at,
      },
      ...old.filter((v) => v.id !== value.id),
    ]);
  }
  useEffect(() => {
    const version = revision.current;
    const controller = new AbortController();
    preparationRequest<Limits>("/api/preparation-limits", {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setLimits(value);
      })
      .catch(() => {});
    preparationRequest<Summary[]>("/api/preparations", {
      signal: controller.signal,
    })
      .then(async (result) => {
        if (controller.signal.aborted || version !== revision.current) return;
        setValues(result);
        const stored = localStorage.getItem("ads_preparation");
        const active = result.find((v) => v.id === stored) ?? result[0];
        if (active) {
          const value = await preparationRequest<Prepared>(
            `/api/preparations/${active.id}`,
            { signal: controller.signal },
          );
          if (!controller.signal.aborted && version === revision.current)
            retain(value);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && version === revision.current)
          setError("Não foi possível carregar as preparações desta sessão.");
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!current || current.status === "expired") return;
    const deadline = new Date(current.expires_at).getTime();
    const identifier = current.id;
    const expire = () => {
      setCurrent((value) => {
        if (!value || value.id !== identifier) return value;
        const provenance = { ...value.provenance };
        for (const profile of ["profile", "cleaned_profile"] as const) {
          if (provenance[profile])
            provenance[profile] = { ...provenance[profile]!, sample: [] };
        }
        return { ...value, status: "expired", provenance };
      });
      setValues((items) =>
        items.map((item) =>
          item.id === identifier ? { ...item, status: "expired" } : item,
        ),
      );
    };
    const timer = window.setTimeout(expire, Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [current?.id, current?.expires_at, current?.status]);
  async function change(action: () => Promise<void>) {
    if (changing.current) return;
    changing.current = true;
    ++revision.current;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível concluir a operação.",
      );
    } finally {
      setBusy(false);
      changing.current = false;
    }
  }
  return (
    <Context.Provider
      value={{
        current,
        limits,
        values,
        candidate,
        busy,
        error,
        update: (value) => {
          if (active.current === value.id) retain(value);
        },
        choose: (value) => {
          setCandidate(value);
          navigate("/preparacao");
        },
        select: (id) =>
          change(async () =>
            retain(
              await preparationRequest<Prepared>(`/api/preparations/${id}`),
            ),
          ),
        local: (file, separator, license) =>
          change(async () => {
            if (file.size > limits.max_upload_bytes)
              throw new Error(
                "O ficheiro excede o limite configurado na aplicação.",
              );
            const params = new URLSearchParams({
              name: file.name,
              separator,
              rights_confirmed: "true",
            });
            if (license.trim()) params.set("license", license.trim());
            retain(
              await preparationRequest<Prepared>(
                `/api/preparations?${params}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "text/csv" },
                  body: file,
                },
              ),
            );
          }),
        remote: (separator) =>
          change(async () => {
            if (!candidate) return;
            retain(
              await preparationRequest<Prepared>("/api/preparations/zenodo", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  record_id: candidate.record_id,
                  filename: candidate.filename,
                  separator,
                  rights_confirmed: true,
                }),
              }),
            );
            setCandidate(null);
          }),
        remove: () =>
          change(async () => {
            if (!current) return;
            await preparationRequest(`/api/preparations/${current.id}`, {
              method: "DELETE",
            });
            setValues((old) => old.filter((v) => v.id !== current.id));
            active.current = null;
            setCurrent(null);
            localStorage.removeItem("ads_preparation");
          }),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function PrepareDistribution({
  source,
  name,
}: {
  source: Source;
  name: string | null | undefined;
}) {
  const state = usePreparation();
  if (
    source.source !== "zenodo" ||
    source.access !== "open" ||
    typeof name !== "string" ||
    !name.toLowerCase().endsWith(".csv")
  )
    return null;
  return (
    <button
      disabled={state.busy}
      onClick={() =>
        state.choose({
          record_id: source.external_id,
          filename: name,
          license: source.license ?? null,
          title: source.title,
        })
      }
    >
      Inspecionar este CSV<span className="sr-only">: {name}</span>
    </button>
  );
}
const kinds: Record<string, string> = {
  integer: "Inteiro inferido",
  number: "Número inferido",
  text: "Texto",
  unknown: "Sem valores para inferir",
};
export default function Preparation() {
  const state = usePreparation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [separator, setSeparator] = useState(",");
  const [license, setLicense] = useState("");
  const [rights, setRights] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    setRights(false);
    setConfirm(false);
  }, [state.candidate, state.current?.id]);
  const profile = state.current?.provenance.profile;
  return (
    <section
      className="workspace"
      id="preparacao"
      aria-labelledby="preparation-title"
    >
      <p className="eyebrow">ANTES DE TRANSFORMAR</p>
      <h2 id="preparation-title">Inspecionar os dados.</h2>
      <p>
        Importe um CSV local ou escolha um ficheiro público na ficha Zenodo. O
        original fica preservado durante{" "}
        {state.limits.temporary_retention_hours} horas nesta sessão. A amostra
        limita-se a 20 linhas e 160 caracteres por célula.
      </p>
      <p className="filter-note">
        Limites: {state.limits.max_upload_bytes / (1024 * 1024)} MiB, 50 000
        linhas, 128 colunas e 1 000 000 de células. Cabeçalho obrigatório, nomes
        únicos e UTF-8, com ou sem BOM. Os tipos são inferidos; ainda não se
        aplicam transformações.
      </p>
      {!state.current && (
        <aside className="selection-banner">
          <div>
            <strong>Comece por conhecer o ficheiro.</strong>
            <p>
              Escolha um CSV e confirme as condições de utilização. A importação
              apresenta o perfil; só depois decide o que limpar, dividir e
              documentar.
            </p>
          </div>
          <a href="/pesquisa">Procurar no Zenodo →</a>
        </aside>
      )}
      {state.current && (
        <aside className="resume-preparation">
          <div>
            <span className="eyebrow">O SEU TRABALHO</span>
            <strong>{state.current.provenance.filename}</strong>
            <p>
              {state.current.status === "expired"
                ? "Os ficheiros expiraram; o registo conserva a proveniência."
                : "A preparação está disponível nesta sessão. Pode retomar o perfil ou importar outro CSV."}
            </p>
          </div>
          <a href="#perfil-atual">Ver preparação atual →</a>
        </aside>
      )}
      <form
        className="search-form preparation-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!rights) return;
          if (state.candidate) state.remote(separator);
          else if (file) state.local(file, separator, license);
        }}
      >
        {state.candidate ? (
          <div className="metadata-note">
            <h3>Ficheiro escolhido no Zenodo</h3>
            <p>
              {state.candidate.title} · {state.candidate.filename}
            </p>
            <p>
              Licença declarada pela fonte:{" "}
              {state.candidate.license ?? "não disponibilizada"}
            </p>
            <button
              type="button"
              disabled={state.busy}
              onClick={() => state.choose(null)}
            >
              Escolher um ficheiro local
            </button>
          </div>
        ) : (
          <>
            <label htmlFor="csv-file">CSV local</label>
            <input
              id="csv-file"
              ref={fileInput}
              aria-label="CSV local"
              className="sr-only"
              type="file"
              accept=".csv,text/csv"
              disabled={state.busy}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setRights(false);
              }}
            />
            <div className="file-picker">
              <button
                type="button"
                disabled={state.busy}
                onClick={() => fileInput.current?.click()}
              >
                Escolher CSV
              </button>
              <span aria-live="polite">
                {file?.name ?? "Nenhum ficheiro selecionado"}
              </span>
            </div>
            <label htmlFor="csv-license">
              Licença ou condições de reutilização (se conhecidas)
            </label>
            <input
              id="csv-license"
              value={license}
              maxLength={512}
              onChange={(e) => setLicense(e.target.value)}
              placeholder="Por exemplo, CC BY 4.0"
            />
          </>
        )}
        <label htmlFor="csv-separator">Separador do CSV</label>
        <select
          id="csv-separator"
          value={separator}
          disabled={state.busy}
          onChange={(e) => setSeparator(e.target.value)}
        >
          <option value=",">Vírgula (,)</option>
          <option value=";">Ponto e vírgula (;)</option>
          <option value="\t">Tabulação</option>
        </select>
        <label className="rights-choice">
          <input
            type="checkbox"
            checked={rights}
            disabled={state.busy}
            onChange={(e) => setRights(e.target.checked)}
          />
          Li as condições de acesso e confirmo que tenho autorização para tratar
          este ficheiro. Uma licença ausente não é uma autorização.
        </label>
        <button disabled={state.busy || !rights || (!file && !state.candidate)}>
          Importar e apresentar perfil
        </button>
      </form>
      {state.busy && (
        <p className="action-feedback processing" role="status">
          A importar ou consultar os dados…
        </p>
      )}
      {state.error && (
        <p className="action-error" role="alert">
          {state.error}
        </p>
      )}
      {!!state.values.length && (
        <>
          <label htmlFor="active-preparation">Preparação desta sessão</label>
          <select
            id="active-preparation"
            value={state.current?.id ?? ""}
            disabled={state.busy}
            onChange={(e) => state.select(e.target.value)}
          >
            <option value="" disabled>
              Escolha uma preparação
            </option>
            {state.values.map((v) => (
              <option key={v.id} value={v.id}>
                {v.filename}
              </option>
            ))}
          </select>
        </>
      )}
      {state.current && profile && (
        <div className="profile-result" id="perfil-atual">
          <h3>Perfil de {state.current.provenance.filename}</h3>
          {state.current.status !== "expired" && (
            <aside className="selection-banner">
              <div>
                <strong>
                  {state.current.provenance.split_report
                    ? "Divisão disponível. Documente as escolhas."
                    : state.current.provenance.cleaned_profile
                      ? "Limpeza confirmada. Prepare a divisão."
                      : "Perfil disponível. Reveja antes de transformar."}
                </strong>
                <p>
                  {state.current.provenance.split_report
                    ? "Reveja a anotação e as condições de utilização antes de exportar o pacote."
                    : state.current.provenance.cleaned_profile
                      ? "Defina a tarefa e a estratégia de treino, validação e teste."
                      : "Inspecione os tipos, valores em falta e duplicados. A limpeza só é aplicada quando confirmar."}
                </p>
              </div>
              <a
                href={
                  state.current.provenance.split_report
                    ? "#anotacao"
                    : state.current.provenance.cleaned_profile
                      ? "#divisao"
                      : "#limpeza"
                }
              >
                Próximo passo →
              </a>
            </aside>
          )}
          <div className="profile-metrics" aria-label="Resumo do perfil">
            <div>
              <strong>{profile.row_count.toLocaleString("pt-PT")}</strong>
              <span>Linhas</span>
            </div>
            <div>
              <strong>{profile.column_count}</strong>
              <span>Colunas</span>
            </div>
            <div>
              <strong>{profile.duplicate_rows}</strong>
              <span>Linhas duplicadas</span>
            </div>
          </div>
          <p>
            {profile.row_count.toLocaleString("pt-PT")} linhas ·{" "}
            {profile.column_count} colunas · {profile.duplicate_rows} linhas
            duplicadas
          </p>
          <p>
            {profile.missing_policy} {profile.type_scope}
          </p>
          <p>
            Origem:{" "}
            {state.current.provenance.origin === "zenodo"
              ? "Zenodo"
              : "ficheiro local"}{" "}
            · licença:{" "}
            {state.current.provenance.license ?? "não disponibilizada"}
          </p>
          <p>
            Disponível até{" "}
            {new Date(state.current.expires_at).toLocaleString("pt-PT")}.
          </p>
          <p className="checksum">
            SHA-256 do original: {state.current.provenance.sha256}
          </p>
          {state.current.status === "expired" ? (
            <p role="status">
              Os ficheiros expiraram. O registo e a proveniência foram
              conservados; importe novamente para continuar.
            </p>
          ) : (
            <a href={`/api/preparations/${state.current.id}/original`}>
              Descarregar original preservado
            </a>
          )}
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label="Perfil das colunas"
          >
            <table>
              <caption>Colunas e valores em falta</caption>
              <thead>
                <tr>
                  <th scope="col">Coluna</th>
                  <th scope="col">Tipo inferido</th>
                  <th scope="col">Vazios</th>
                  <th scope="col">Valores distintos</th>
                </tr>
              </thead>
              <tbody>
                {profile.columns.map((c) => (
                  <tr key={c.name}>
                    <th scope="row">{c.name}</th>
                    <td>{kinds[c.inferred_type] ?? c.inferred_type}</td>
                    <td>{c.missing}</td>
                    <td>{c.distinct}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4>Amostra do original</h4>
          {profile.sample_truncated && (
            <p>
              Células longas foram abreviadas apenas nesta amostra; o original
              está completo.
            </p>
          )}
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label="Amostra do CSV"
          >
            <table>
              <caption>
                Até {profile.sample_limit} linhas, sem transformação
              </caption>
              <thead>
                <tr>
                  {profile.columns.map((c) => (
                    <th scope="col" key={c.name}>
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {profile.sample.map((row, index) => (
                  <tr key={index}>
                    {row.map((value, col) => (
                      <td key={col}>{value === "" ? "(vazio)" : value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {state.current.status !== "expired" && (
            <Cleaning
              key={`cleaning-${state.current.id}`}
              current={state.current}
              onApplied={state.update}
              disabled={state.busy}
            />
          )}
          {state.current.status !== "expired" &&
            state.current.provenance.cleaned_profile && (
              <Split
                key={`split-${state.current.id}-${state.current.provenance.cleaning_revision}`}
                current={state.current}
                onApplied={state.update}
                disabled={state.busy}
              />
            )}
          <Annotation
            key={`annotation-${state.current.id}-${state.current.provenance.cleaning_revision ?? 0}`}
            current={state.current}
            disabled={state.busy}
          />
          <Export
            key={`export-${state.current.id}-${state.current.provenance.cleaning_revision ?? 0}-${state.current.provenance.split_revision ?? 0}`}
            current={state.current}
            disabled={state.busy}
          />
          {!confirm ? (
            <button
              className="secondary-action"
              disabled={state.busy}
              onClick={() => setConfirm(true)}
            >
              Eliminar preparação e ficheiros
            </button>
          ) : (
            <div className="metadata-note">
              <p>Eliminar o original e todos os dados desta preparação?</p>
              <button disabled={state.busy} onClick={() => state.remove()}>
                Confirmar eliminação da preparação
              </button>
              <button onClick={() => setConfirm(false)}>Cancelar</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
