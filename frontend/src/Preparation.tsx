import { useAuth } from "./Auth";
import { t, useLanguage, getLocale } from "./i18n";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  useCallback,
} from "react";
import Cleaning from "./Cleaning";
import PreparationAdvice from "./PreparationAdvice";
import { useNavigation } from "./Navigation";
import Split from "./Split";
import Annotation from "./Annotation";
import Export from "./Export";
import { type Source } from "./metadata";
import { preparationEligibility } from "./preparationEligibility";
import { metadataPreparationPlan } from "./preparationPlan";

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
  error_code?: string | null;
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
    research_context?: {
      collection_id: string;
      collection_name: string;
      study_objective: string | null;
      dataset_id: string;
      decision: string;
      decision_reason: string | null;
      source: string;
      source_id: string;
      saved_title: string | null;
      saved_version: string | null;
      saved_license: string | null;
      saved_doi: string | null;
      saved_at: string;
    };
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
  collection_id?: string;
  dataset_id?: string;
}
interface SavedCandidate extends Candidate {
  collection_name: string;
  size_bytes: number | null;
}
interface Limits {
  max_upload_bytes: number;
  temporary_retention_hours: number;
}
interface AnnotationStatus {
  id: string;
  cleaningRevision: number | null;
  splitRevision: number | null;
  version: number;
  task: string | null;
  target: string | null;
}
interface State {
  annotation: AnnotationStatus | null;
  exported: string | null;
  reportAnnotation: (value: AnnotationStatus) => void;
  reportExport: (signature: string) => void;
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
function importFailure(code?: string | null) {
  if (code === "HTTP_413")
    return t("O ficheiro excede o limite de importação desta instalação.");
  if (code === "HTTP_403")
    return t("O ficheiro deixou de estar publicamente acessível.");
  if (code === "SOURCE_RATE_LIMIT" || code === "HTTP_429")
    return t("O Zenodo limitou os pedidos. Tente novamente mais tarde.");
  if (code === "HTTP_422")
    return t(
      "A fonte mudou ou o ficheiro não passou a validação. Reveja o registo.",
    );
  return t(
    "Não foi possível concluir a importação. Tente novamente mais tarde.",
  );
}
export function preparationSignature(current: Prepared, version: number) {
  return `${current.id}:${current.provenance.cleaning_revision ?? 0}:${current.provenance.split_revision ?? 0}:${version}`;
}
export function preparationProgress(state: State) {
  const current = state.current;
  const alive = !!current && ["profiled", "completed"].includes(current.status);
  const cleaned = !!current?.provenance.cleaned_profile;
  const split = !!current?.provenance.split_report;
  const annotation =
    current &&
    state.annotation?.id === current.id &&
    state.annotation.cleaningRevision ===
      (current.provenance.cleaning_revision ?? 0)
      ? state.annotation
      : null;
  const documented = !!annotation?.version;
  const coherent =
    documented &&
    split &&
    annotation?.splitRevision === (current?.provenance.split_revision ?? 0) &&
    annotation?.task === current?.parameters.split?.task &&
    annotation?.target === current?.parameters.split?.target;
  const exported =
    !!current &&
    !!annotation &&
    state.exported === preparationSignature(current, annotation.version);
  const next = !alive
    ? "importacao"
    : !cleaned
      ? "limpeza"
      : !split
        ? "divisao"
        : !coherent
          ? "anotacao"
          : "exportacao";
  return {
    next,
    annotation,
    coherent,
    exported,
    steps: [
      {
        id: "importacao",
        title: "Importar",
        available: true,
        status: current
          ? current.status === "expired"
            ? "Ficheiros expirados"
            : current.status === "queued"
              ? "Em espera"
              : current.status === "running"
                ? "A processar"
                : current.status === "failed"
                  ? "Importação falhada"
                  : "Original preservado"
          : "Escolher CSV ou TSV",
      },
      {
        id: "perfil-atual",
        title: "Inspecionar",
        available: alive,
        status: alive ? "Perfil disponível" : "Aguarda importação",
      },
      {
        id: "limpeza",
        title: "Limpar",
        available: alive,
        status: cleaned ? "Limpeza guardada" : "Por configurar",
      },
      {
        id: "divisao",
        title: "Dividir",
        available: alive && cleaned,
        status: split ? "Divisão guardada" : "Aguarda limpeza",
      },
      {
        id: "anotacao",
        title: "Documentar",
        available: alive,
        status: documented
          ? coherent || !split
            ? "Anotação guardada"
            : "Rever anotação"
          : annotation
            ? "Por documentar"
            : "Por confirmar",
      },
      {
        id: "exportacao",
        title: "Exportar",
        available: !!current,
        status: exported
          ? "Descarregado nesta visita"
          : coherent && alive
            ? "Pronto a validar"
            : "Aguarda divisão e anotação",
      },
    ],
  };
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
        t("Não foi possível importar ou consultar esta preparação."),
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function PreparationProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const storageKey = auth.user
    ? "ads_preparation:" + auth.user.id
    : "ads_preparation";
  useLanguage();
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
  const [annotation, setAnnotation] = useState<AnnotationStatus | null>(null);
  const [exported, setExported] = useState<string | null>(null);
  const reportAnnotation = useCallback((value: AnnotationStatus) => {
    if (active.current === value.id) setAnnotation(value);
  }, []);
  const revision = useRef(0);
  const active = useRef<string | null>(null);
  const changing = useRef(false);
  function retain(value: Prepared) {
    active.current = value.id;
    setCurrent(value);
    localStorage.setItem(storageKey, value.id);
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
        const stored = localStorage.getItem(storageKey);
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
          setError(t("Não foi possível carregar as preparações desta sessão."));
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
  useEffect(() => {
    if (!current || !["queued", "running"].includes(current.status)) return;
    const controller = new AbortController();
    const identifier = current.id;
    const refresh = async () => {
      try {
        const value = await preparationRequest<Prepared>(
          `/api/preparations/${identifier}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted && active.current === identifier)
          retain(value);
      } catch {
        if (!controller.signal.aborted)
          setError(
            t("Não foi possível acompanhar a importação. Atualize a página."),
          );
      }
    };
    const timer = window.setInterval(refresh, 2000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [current?.id, current?.status]);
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
          : t("Não foi possível concluir a operação."),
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
        annotation,
        exported,
        reportAnnotation,
        reportExport: setExported,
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
                t("O ficheiro excede o limite configurado na aplicação."),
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
                  headers: {
                    "Content-Type": file.name.toLowerCase().endsWith(".tsv")
                      ? "text/tab-separated-values"
                      : "text/csv",
                  },
                  body: file,
                },
              ),
            );
          }),
        remote: (separator) =>
          change(async () => {
            if (!candidate) return;
            retain(
              await preparationRequest<Prepared>(
                "/api/preparations/zenodo/jobs",
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    record_id: candidate.record_id,
                    filename: candidate.filename,
                    separator,
                    rights_confirmed: true,
                    ...(candidate.collection_id && candidate.dataset_id
                      ? {
                          collection_id: candidate.collection_id,
                          dataset_id: candidate.dataset_id,
                        }
                      : {}),
                  }),
                },
              ),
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
            localStorage.removeItem(storageKey);
          }),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function PrepareDistribution({
  source,
  file,
  researchContext,
}: {
  source: Source;
  file: NonNullable<Source["distributions"]>[number];
  researchContext?: { collectionId: string; datasetId: string };
}) {
  useLanguage();
  const state = usePreparation();
  const eligibility = preparationEligibility(
    source,
    file,
    state.limits.max_upload_bytes,
  );
  const largeCsv =
    !!file.name?.toLowerCase().match(/\.(csv|tsv)$/) &&
    file.size_bytes != null &&
    file.size_bytes > state.limits.max_upload_bytes;
  return (
    <div className={`preparation-readiness is-${eligibility.status}`}>
      <p>{t(eligibility.reason)}</p>
      {eligibility.status !== "blocked" && file.name && (
        <button
          disabled={state.busy}
          onClick={() =>
            state.choose({
              record_id: source.external_id,
              filename: file.name!,
              license: source.license ?? null,
              title: source.title,
              collection_id: researchContext?.collectionId,
              dataset_id: researchContext?.datasetId,
            })
          }
        >
          {t("Continuar para preparação")}
          <span className="sr-only">: {file.name}</span>
        </button>
      )}
      {largeCsv && (
        <div className="large-preparation-actions">
          <button
            type="button"
            onClick={() => {
              const plan = metadataPreparationPlan(
                source,
                file,
                state.limits.max_upload_bytes,
                researchContext,
              );
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(plan, null, 2)], {
                  type: "application/json",
                }),
              );
              const link = document.createElement("a");
              link.href = url;
              link.download = "ads-plano-metadados.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            {t("Descarregar plano sem importar o ficheiro")}
          </button>
          <a href="/tools/prepare_large.py" download="prepare_large.py">
            {t("Descarregar ferramenta local para ficheiros grandes")}
          </a>
          <small>
            {t(
              "O ficheiro permanece na origem. Depois de o obter com autorização, execute a ferramenta no seu computador com o plano para validar, dividir e documentar os dados sem os enviar à aplicação.",
            )}
          </small>
        </div>
      )}
    </div>
  );
}
const kinds: Record<string, string> = {
  integer: "Inteiro inferido",
  number: "Número inferido",
  text: "Texto",
  unknown: "Sem valores para inferir",
};
export default function Preparation() {
  useLanguage();
  const state = usePreparation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [separator, setSeparator] = useState(",");
  useEffect(() => {
    if (state.candidate?.filename.toLowerCase().endsWith(".tsv"))
      setSeparator("\t");
  }, [state.candidate?.filename]);
  const [license, setLicense] = useState("");
  const [rights, setRights] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [savedCandidates, setSavedCandidates] = useState<SavedCandidate[]>([]);
  const [candidateOffset, setCandidateOffset] = useState(0);
  const [candidateMore, setCandidateMore] = useState(false);
  const [candidateBusy, setCandidateBusy] = useState(false);
  const [candidateError, setCandidateError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setCandidateBusy(true);
    setCandidateError(false);
    fetch(`/api/collections/preparable?offset=${candidateOffset}`, {
      headers: { "X-ADS-Request": "1" },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("candidates");
        return response.json() as Promise<{
          items: SavedCandidate[];
          has_more: boolean;
        }>;
      })
      .then((data) => {
        setSavedCandidates((previous) =>
          candidateOffset ? [...previous, ...data.items] : data.items,
        );
        setCandidateMore(data.has_more);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCandidateError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCandidateBusy(false);
      });
    return () => controller.abort();
  }, [candidateOffset]);
  useEffect(() => {
    setRights(false);
    setConfirm(false);
  }, [state.candidate, state.current?.id]);
  const profile = state.current?.provenance.profile;
  const progress = preparationProgress(state);
  return (
    <section
      className="workspace"
      id="preparacao"
      aria-labelledby="preparation-title"
    >
      <p className="eyebrow">{t("ANTES DE TRANSFORMAR")}</p>
      <h2 id="preparation-title">{t("Preparar dados tabulares")}</h2>
      <div className="preparation-entry-path">
        <div>
          <strong>{t("Partir de uma referência guardada")}</strong>
          <p>
            {t(
              "Abra uma referência na biblioteca e escolha um CSV ou TSV público indicado pelo Zenodo. A preparação fica associada ao dataset e à coleção de origem.",
            )}
          </p>
          <a href="#referencias-guardadas">
            {t("Escolher referência guardada")} ↗
          </a>
        </div>
        <div>
          <strong>{t("Partir de um ficheiro local")}</strong>
          <p>
            {t(
              "Importe um CSV ou TSV autorizado para experimentar o percurso de preparação sem referência associada.",
            )}
          </p>
          <a href="#importacao">{t("Ir para importação")} ↗</a>
        </div>
      </div>
      <section
        id="referencias-guardadas"
        className="preparation-saved-candidates"
        aria-labelledby="preparation-saved-title"
      >
        <h3 id="preparation-saved-title">
          {t("Ficheiros tabulares nas suas coleções")}
        </h3>
        <p>
          {t(
            "Escolha um CSV ou TSV público indexado pelo Zenodo. A licença e o tamanho devem ser confirmados antes da importação.",
          )}
        </p>
        {candidateError && (
          <p role="alert">
            {t("Não foi possível consultar os ficheiros guardados.")}
          </p>
        )}
        {!candidateBusy &&
          !candidateError &&
          !savedCandidates.length &&
          !candidateMore && (
            <p>{t("Ainda não há CSV ou TSV públicos nas coleções.")}</p>
          )}
        <ul>
          {savedCandidates.map((candidate, index) => (
            <li
              key={`${candidate.collection_id}:${candidate.dataset_id}:${candidate.filename}:${index}`}
            >
              <span>
                <strong>{candidate.title || candidate.filename}</strong>
                <small>
                  {candidate.collection_name} · {candidate.filename} ·{" "}
                  {candidate.license || t("Licença não indicada")}
                </small>
              </span>
              <button
                type="button"
                disabled={
                  state.busy ||
                  (!!candidate.size_bytes &&
                    candidate.size_bytes > state.limits.max_upload_bytes)
                }
                onClick={() => state.choose(candidate)}
              >
                {t("Selecionar ficheiro")}
              </button>
              {!!candidate.size_bytes &&
                candidate.size_bytes > state.limits.max_upload_bytes && (
                  <small>
                    {t(
                      "Acima do limite da aplicação. Use o percurso local para ficheiros grandes abaixo.",
                    )}
                  </small>
                )}
            </li>
          ))}
        </ul>
        {candidateMore && (
          <button
            type="button"
            disabled={candidateBusy}
            onClick={() => setCandidateOffset((value) => value + 50)}
          >
            {t("Ver mais referências")}
          </button>
        )}
      </section>
      <details className="preparation-conditions">
        <summary>{t("Condições e limites de importação")}</summary>
        <p>
          {t(
            "Importe um CSV ou TSV local ou escolha um ficheiro público na ficha Zenodo. O original fica preservado durante",
          )}{" "}
          {state.limits.temporary_retention_hours}
          {t(
            " horas nesta sessão. A amostra limita-se a 20 linhas e 160 caracteres por célula.",
          )}
        </p>
        <p>
          {t("Limites: ")}
          {state.limits.max_upload_bytes / (1024 * 1024)}
          {t(
            " MiB, 50 000 linhas, 128 colunas e 1 000 000 de células. Cabeçalho obrigatório, nomes únicos e UTF-8, com ou sem BOM. Os tipos são inferidos; ainda não se aplicam transformações.",
          )}
        </p>
      </details>
      <section
        className="large-preparation-route"
        aria-labelledby="large-preparation-title"
      >
        <span className="eyebrow">{t("FICHEIROS GRANDES")}</span>
        <h3 id="large-preparation-title">{t("Preparação local em disco")}</h3>
        <p>
          {t(
            "Para CSV ou TSV acima do limite, descarregue a ferramenta Python. Ela valida a estrutura, conta valores vazios e cria divisões reproduzíveis em treino, validação e teste, lendo uma linha de cada vez. Gera um manifesto com checksums. Os dados não são enviados à aplicação.",
          )}
        </p>
        <a href="/tools/prepare_large.py" download="prepare_large.py">
          {t("Descarregar ferramenta local para ficheiros grandes")}
        </a>
        <code>
          python3 prepare_large.py --input dados.csv --output-dir resultado-ads
        </code>
        <small>
          {t(
            "Use --plan ads-plano-metadados.json quando tiver um plano da ficha. Para grupos do mesmo estudo, acrescente --group-column NOME. Esta via não executa limpeza, inferência de tipos nem valida adequação científica.",
          )}
        </small>
      </section>
      <div
        className="preparation-overview"
        aria-label={t("Estado da preparação")}
      >
        <div className="preparation-overview-heading">
          <div>
            <span className="eyebrow">{t("ESTADO DO TRABALHO")}</span>
            <h3>{t("Percurso de preparação")}</h3>
            <p>
              {state.current
                ? state.current.provenance.filename
                : t(
                    "Comece pelo original. Cada transformação fica documentada.",
                  )}
            </p>
          </div>
          <a href={`#${progress.next}`} className="preparation-next-action">
            {t(progress.steps.find((step) => step.id === progress.next)!.title)}{" "}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
        <nav aria-label={t("Etapas da preparação")}>
          <ol className="preparation-status-grid">
            {progress.steps.map((step, index) => (
              <li
                key={step.id}
                className={step.id === progress.next ? "is-next" : undefined}
              >
                {step.available ? (
                  <a href={`#${step.id}`}>
                    <span className="preparation-status-number">
                      0{index + 1}
                    </span>
                    <strong>{t(step.title)}</strong>
                    <span>{t(step.status)}</span>
                  </a>
                ) : (
                  <>
                    <span className="preparation-status-number">
                      0{index + 1}
                    </span>
                    <strong>{t(step.title)}</strong>
                    <span>{t(step.status)}</span>
                  </>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {state.current && (
          <div className="preparation-saved-revisions">
            <span>
              {t(
                "Revisão de limpeza: {0}",
                state.current.provenance.cleaning_revision ?? 0,
              )}
            </span>
            <span>
              {t(
                "Revisão de divisão: {0}",
                state.current.provenance.split_revision ?? 0,
              )}
            </span>
            <span>
              {progress.annotation
                ? t("Versão da anotação: {0}", progress.annotation.version)
                : t("Anotação por confirmar")}
            </span>
          </div>
        )}
        <p className="preparation-overview-note">
          {t(
            "Este resumo refere-se às versões guardadas. As alterações por guardar não contam como concluídas.",
          )}
        </p>
      </div>
      {state.current && (
        <aside className="resume-preparation">
          <div>
            <span className="eyebrow">{t("O SEU TRABALHO")}</span>
            <strong>{state.current.provenance.filename}</strong>
            <p>
              {state.current.status === "queued"
                ? t("Importação em espera. Pode continuar a usar a aplicação.")
                : state.current.status === "running"
                  ? t(
                      "A consultar e validar o ficheiro no Zenodo. O estado atualiza automaticamente.",
                    )
                  : state.current.status === "failed"
                    ? importFailure(state.current.error_code)
                    : state.current.status === "expired"
                      ? t(
                          "Os ficheiros expiraram; o registo conserva a proveniência.",
                        )
                      : t(
                          "A preparação está disponível nesta sessão. Pode retomar o perfil ou importar outro ficheiro.",
                        )}
            </p>
          </div>
          {state.current.provenance.profile && (
            <a href="#perfil-atual">{t("Ver preparação atual →")}</a>
          )}
        </aside>
      )}
      <form
        className="search-form preparation-form"
        id="importacao"
        onSubmit={(e) => {
          e.preventDefault();
          if (!rights) return;
          if (state.candidate) state.remote(separator);
          else if (file) state.local(file, separator, license);
        }}
      >
        {state.candidate ? (
          <div className="metadata-note">
            <h3>{t("Ficheiro escolhido no Zenodo")}</h3>
            <p>
              {state.candidate.title} · {state.candidate.filename}
            </p>
            <p>
              {t("Licença declarada pela fonte:")}{" "}
              {state.candidate.license ?? t("não disponibilizada")}
            </p>
            <button
              type="button"
              disabled={state.busy}
              onClick={() => state.choose(null)}
            >
              {t("Escolher um ficheiro local")}
            </button>
          </div>
        ) : (
          <>
            <label htmlFor="csv-file">{t("CSV ou TSV local")}</label>
            <input
              id="csv-file"
              ref={fileInput}
              aria-label={t("CSV ou TSV local")}
              className="sr-only"
              type="file"
              accept=".csv,.tsv,text/csv,text/tab-separated-values"
              disabled={state.busy}
              onChange={(e) => {
                const selected = e.target.files?.[0] ?? null;
                setFile(selected);
                if (selected?.name.toLowerCase().endsWith(".tsv"))
                  setSeparator("\t");
                setRights(false);
              }}
            />
            <div className="file-picker">
              <button
                type="button"
                disabled={state.busy}
                onClick={() => fileInput.current?.click()}
              >
                {t("Escolher CSV ou TSV")}
              </button>
              <span aria-live="polite">
                {file?.name ?? t("Nenhum ficheiro selecionado")}
              </span>
            </div>
            {file && file.size > state.limits.max_upload_bytes && (
              <p className="metadata-note" role="status">
                {t(
                  "Este ficheiro excede o limite de importação. Use a ferramenta local para o preparar sem o enviar ao servidor.",
                )}{" "}
                <a href="#large-preparation-title">
                  {t("Ver percurso para ficheiros grandes")}
                </a>
              </p>
            )}
            <label htmlFor="csv-license">
              {t("Licença ou condições de reutilização (se conhecidas)")}
            </label>
            <input
              id="csv-license"
              value={license}
              maxLength={512}
              onChange={(e) => setLicense(e.target.value)}
              placeholder={t("Por exemplo, CC BY 4.0")}
            />
          </>
        )}
        <label htmlFor="csv-separator">{t("Separador do ficheiro")}</label>
        <select
          id="csv-separator"
          value={separator === "\t" ? "tab" : separator}
          disabled={
            state.busy ||
            state.candidate?.filename.toLowerCase().endsWith(".tsv") ||
            !!file?.name.toLowerCase().endsWith(".tsv")
          }
          onChange={(e) =>
            setSeparator(e.target.value === "tab" ? "\t" : e.target.value)
          }
        >
          <option value=",">{t("Vírgula (,)")}</option>
          <option value=";">{t("Ponto e vírgula (;)")}</option>
          <option value="tab">{t("Tabulação")}</option>
        </select>
        <label className="rights-choice">
          <input
            type="checkbox"
            checked={rights}
            disabled={state.busy}
            onChange={(e) => setRights(e.target.checked)}
          />
          {t(
            "Li as condições de acesso e confirmo que tenho autorização para tratar este ficheiro. Uma licença ausente não é uma autorização.",
          )}
        </label>
        <button
          disabled={
            state.busy ||
            !rights ||
            (!file && !state.candidate) ||
            (!!file && file.size > state.limits.max_upload_bytes)
          }
        >
          {t(
            state.candidate
              ? "Iniciar importação do Zenodo"
              : "Importar e apresentar perfil",
          )}
        </button>
      </form>
      {state.busy && (
        <p className="action-feedback processing" role="status">
          {t("A importar ou consultar os dados…")}
        </p>
      )}
      {state.error && (
        <p className="action-error" role="alert">
          {t(state.error)}
        </p>
      )}
      {!!state.values.length && (
        <>
          <label htmlFor="active-preparation">
            {t("Preparação desta sessão")}
          </label>
          <select
            id="active-preparation"
            value={state.current?.id ?? ""}
            disabled={state.busy}
            onChange={(e) => state.select(e.target.value)}
          >
            <option value="" disabled>
              {t("Escolha uma preparação")}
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
          <h3>
            {t("Perfil de ")}
            {state.current.provenance.filename}
          </h3>
          {state.current.provenance.research_context && (
            <div className="preparation-research-context">
              <strong>
                {t("Escolhido na coleção")}{" "}
                {state.current.provenance.research_context.collection_name}
              </strong>
              <p>{state.current.provenance.research_context.saved_title}</p>
              {state.current.provenance.research_context.study_objective && (
                <p>
                  {t("Objetivo do estudo")}:{" "}
                  {state.current.provenance.research_context.study_objective}
                </p>
              )}
              <p>
                {t("Decisão guardada")}:{" "}
                {t(
                  (
                    {
                      candidate: "Candidato",
                      excluded: "Excluído",
                      review: "Por avaliar",
                    } as Record<string, string>
                  )[state.current.provenance.research_context.decision] ??
                    "Por avaliar",
                )}
              </p>
              {state.current.provenance.research_context.decision_reason && (
                <p>
                  {t("Fundamento")}:{" "}
                  {state.current.provenance.research_context.decision_reason}
                </p>
              )}
            </div>
          )}
          {state.current.status !== "expired" && (
            <aside className="selection-banner">
              <div>
                <strong>
                  {state.current.provenance.split_report
                    ? t("Divisão disponível. Documente as escolhas.")
                    : state.current.provenance.cleaned_profile
                      ? t("Limpeza confirmada. Prepare a divisão.")
                      : t("Perfil disponível. Reveja antes de transformar.")}
                </strong>
                <p>
                  {state.current.provenance.split_report
                    ? t(
                        "Reveja a anotação e as condições de utilização antes de exportar o pacote.",
                      )
                    : state.current.provenance.cleaned_profile
                      ? t(
                          "Defina a tarefa e a estratégia de treino, validação e teste.",
                        )
                      : t(
                          "Inspecione os tipos, valores em falta e duplicados. A limpeza só é aplicada quando confirmar.",
                        )}
                </p>
              </div>
              <a href={`#${progress.next}`}>{t("Próximo passo →")}</a>
            </aside>
          )}
          <div className="profile-metrics" aria-label={t("Resumo do perfil")}>
            <div>
              <strong>{profile.row_count.toLocaleString(getLocale())}</strong>
              <span>{t("Linhas")}</span>
            </div>
            <div>
              <strong>{profile.column_count}</strong>
              <span>{t("Colunas")}</span>
            </div>
            <div>
              <strong>{profile.duplicate_rows}</strong>
              <span>{t("Linhas duplicadas")}</span>
            </div>
          </div>
          <p>
            {profile.row_count.toLocaleString(getLocale())}
            {t(" linhas ·")} {profile.column_count}
            {t(" colunas · ")}
            {profile.duplicate_rows}
            {t(" linhas duplicadas")}
          </p>
          <p>
            {t(profile.missing_policy)} {t(profile.type_scope)}
          </p>
          <p>
            {t("Origem:")}{" "}
            {state.current.provenance.origin === "zenodo"
              ? "Zenodo"
              : t("ficheiro local")}{" "}
            {t("· licença:")}{" "}
            {state.current.provenance.license ?? t("não disponibilizada")}
          </p>
          <p>
            {t("Disponível até")}{" "}
            {new Date(state.current.expires_at).toLocaleString(getLocale())}.
          </p>
          <p className="checksum">
            {t("SHA-256 do original: ")}
            {state.current.provenance.sha256}
          </p>
          {state.current.status === "expired" ? (
            <p role="status">
              {t(
                "Os ficheiros expiraram. O registo e a proveniência foram conservados; importe novamente para continuar.",
              )}
            </p>
          ) : (
            <a href={`/api/preparations/${state.current.id}/original`}>
              {t("Descarregar original preservado")}
            </a>
          )}
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label={t("Perfil das colunas")}
          >
            <table>
              <caption>{t("Colunas e valores em falta")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("Coluna")}</th>
                  <th scope="col">{t("Tipo inferido")}</th>
                  <th scope="col">{t("Vazios")}</th>
                  <th scope="col">{t("Valores distintos")}</th>
                </tr>
              </thead>
              <tbody>
                {profile.columns.map((c) => (
                  <tr key={c.name}>
                    <th scope="row">{c.name}</th>
                    <td>{t(kinds[c.inferred_type] ?? c.inferred_type)}</td>
                    <td>{c.missing}</td>
                    <td>{c.distinct}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4>{t("Amostra do original")}</h4>
          {profile.sample_truncated && (
            <p>
              {t(
                "Células longas foram abreviadas apenas nesta amostra; o original está completo.",
              )}
            </p>
          )}
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label={t("Amostra do CSV")}
          >
            <table>
              <caption>
                {t("Até ")}
                {profile.sample_limit}
                {t(" linhas, sem transformação")}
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
          {state.current.status === "expired" && (
            <PreparationAdvice
              current={state.current}
              disabled={true}
              onChoosePlan={() => {}}
            />
          )}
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
              {t("Eliminar preparação e ficheiros")}
            </button>
          ) : (
            <div className="metadata-note">
              <p>
                {t("Eliminar o original e todos os dados desta preparação?")}
              </p>
              <button disabled={state.busy} onClick={() => state.remove()}>
                {t("Confirmar eliminação da preparação")}
              </button>
              <button onClick={() => setConfirm(false)}>{t("Cancelar")}</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
