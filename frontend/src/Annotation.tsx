import { t, useLanguage, getLocale } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  type Prepared,
  preparationRequest,
  usePreparation,
} from "./Preparation";
type Field = {
  name: string;
  meaning: string;
  datatype: string;
  unit: string;
  role: string;
};
type Content = {
  title: string;
  task: string;
  target: string | null;
  purpose: string;
  author: string;
  limitations: string;
  biases: string;
  fields: Field[];
  labels: Record<string, string>;
};
type Version = {
  version: number;
  created_at: string;
  content: Content & {
    preparation_revisions?: { cleaning: number; split: number };
  };
};
function editable(value: Content): Content {
  const {
    title,
    task,
    target,
    purpose,
    author,
    limitations,
    biases,
    fields,
    labels,
  } = value;
  return {
    title,
    task,
    target,
    purpose,
    author,
    limitations,
    biases,
    fields,
    labels,
  };
}
export default function Annotation({
  current,
  disabled,
}: {
  current: Prepared;
  disabled: boolean;
}) {
  useLanguage();
  const { reportAnnotation } = usePreparation();
  const columns = (
    current.provenance.cleaned_profile ?? current.provenance.profile
  ).columns;
  const split = current.parameters.split;
  const [content, setContent] = useState<Content>({
    title: current.provenance.filename,
    task: split?.task ?? "regression",
    target: split?.target ?? columns.at(-1)?.name ?? null,
    purpose: "",
    author: "",
    limitations: "",
    biases: "",
    fields: columns.map((c) => ({
      name: c.name,
      meaning: "",
      datatype: ["integer", "number"].includes(c.inferred_type)
        ? c.inferred_type
        : "text",
      unit: "",
      role:
        c.name === (split?.target ?? columns.at(-1)?.name)
          ? "target"
          : "feature",
    })),
    labels: {},
  });
  const [versions, setVersions] = useState<Version[]>([]),
    [labels, setLabels] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState<number | null>(null);
  const [classCode, setClassCode] = useState("");
  const controller = useRef<AbortController | null>(null),
    changing = useRef(false);
  useEffect(() => {
    const signal = new AbortController();
    controller.current = signal;
    preparationRequest<Version[]>(
      `/api/preparations/${current.id}/annotations`,
      { signal: signal.signal },
    )
      .then((v) => {
        if (signal.signal.aborted) return;
        setVersions(v);
        const compatible =
          v[0]?.content.fields.map((f) => f.name).join("\0") ===
          columns.map((c) => c.name).join("\0");
        reportAnnotation({
          id: current.id,
          cleaningRevision: v[0]
            ? (v[0].content.preparation_revisions?.cleaning ?? null)
            : (current.provenance.cleaning_revision ?? 0),
          splitRevision: v[0]?.content.preparation_revisions?.split ?? null,
          version: compatible ? (v[0]?.version ?? 0) : 0,
          task: compatible ? (v[0]?.content.task ?? null) : null,
          target: compatible ? (v[0]?.content.target ?? null) : null,
        });
        if (
          v[0] &&
          v[0].content.fields.map((f) => f.name).join("\0") ===
            columns.map((c) => c.name).join("\0")
        ) {
          setContent(editable(v[0].content));
          setLabels(v[0].content.labels);
        }
      })
      .catch((e) => {
        if (!signal.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!signal.signal.aborted) setBusy(false);
      });
    return () => {
      signal.abort();
      controller.current?.abort();
    };
  }, [current.id]);
  function edit(key: keyof Content, value: string) {
    setContent((old) => ({ ...old, [key]: value }));
    setFeedback(null);
  }
  async function save() {
    if (changing.current || disabled) return;
    changing.current = true;
    setBusy(true);
    setError("");
    setFeedback(null);
    const signal = new AbortController();
    controller.current = signal;
    try {
      const parsed = content.task === "classification" ? labels : {};
      const saved = await preparationRequest<Version>(
        `/api/preparations/${current.id}/annotations`,
        {
          method: "PUT",
          signal: signal.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expected_version: versions[0]?.version ?? 0,
            content: { ...content, labels: parsed },
          }),
        },
      );
      if (!signal.signal.aborted) {
        setVersions([saved, ...versions]);
        reportAnnotation({
          id: current.id,
          cleaningRevision:
            saved.content.preparation_revisions?.cleaning ?? null,
          splitRevision: saved.content.preparation_revisions?.split ?? null,
          version: saved.version,
          task: saved.content.task,
          target: saved.content.target,
        });
        setContent(editable(saved.content));
        setFeedback(saved.version);
      }
    } catch (e) {
      if (!signal.signal.aborted)
        setError(
          e instanceof Error ? e.message : t("Não foi possível guardar."),
        );
    } finally {
      changing.current = false;
      if (!signal.signal.aborted) setBusy(false);
    }
  }
  const blocked = busy || disabled || current.status === "expired";
  return (
    <section
      id="anotacao"
      className="cleaning"
      aria-labelledby="annotation-title"
    >
      <h3 id="annotation-title">{t("Documentar o dataset")}</h3>
      <p>
        {t(
          "Este dicionário é introduzido por ti. Origem, licença e checksum da fonte são conservados separadamente. Os tipos inferidos são uma sugestão que deves confirmar.",
        )}
      </p>
      <p>
        {t(
          "A exportação atual exige uma divisão de classificação ou regressão. Uma tarefa não supervisionada pode ser documentada neste dicionário.",
        )}
      </p>
      <fieldset disabled={blocked}>
        <legend>{t("Finalidade e contexto")}</legend>
        {(["title", "purpose", "author", "limitations", "biases"] as const).map(
          (key, i) => (
            <div key={key}>
              <label htmlFor={`annotation-field-${key}`}>
                {
                  [
                    t("Título do dataset preparado"),
                    t("Finalidade e uso previsto"),
                    t("Autoria das anotações"),
                    t("Limitações conhecidas"),
                    t("Possíveis enviesamentos"),
                  ][i]
                }
              </label>
              <textarea
                id={`annotation-field-${key}`}
                maxLength={key === "author" || key === "title" ? 256 : 2000}
                value={content[key]}
                onChange={(e) => edit(key, e.target.value)}
              />
            </div>
          ),
        )}
        <label htmlFor="annotation-task">{t("Tarefa documentada")}</label>
        <select
          id="annotation-task"
          value={content.task}
          onChange={(e) => {
            const task = e.target.value;
            const target =
              task === "unsupervised"
                ? null
                : (content.target ?? columns.at(-1)?.name ?? null);
            setContent({
              ...content,
              task,
              target,
              fields: content.fields.map((f) => ({
                ...f,
                role:
                  f.name === target
                    ? "target"
                    : f.role === "target"
                      ? "feature"
                      : f.role,
              })),
            });
          }}
        >
          <option value="regression">{t("Regressão")}</option>
          <option value="classification">{t("Classificação")}</option>
          <option value="unsupervised">{t("Não supervisionada")}</option>
        </select>
        {content.task !== "unsupervised" && (
          <>
            <label htmlFor="annotation-target">{t("Alvo documentado")}</label>
            <select
              id="annotation-target"
              value={content.target ?? ""}
              onChange={(e) =>
                setContent({
                  ...content,
                  target: e.target.value,
                  fields: content.fields.map((f) => ({
                    ...f,
                    role:
                      f.name === e.target.value
                        ? "target"
                        : f.role === "target"
                          ? "feature"
                          : f.role,
                  })),
                })
              }
            >
              {columns.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </>
        )}
      </fieldset>
      <fieldset disabled={blocked}>
        <legend>{t("Dicionário das colunas")}</legend>
        {content.fields.map((f, i) => (
          <div className="metadata-note" key={f.name}>
            <h4>{f.name}</h4>
            {(["meaning", "unit"] as const).map((key, j) => (
              <div key={key}>
                <label htmlFor={`field-${i}-${key}`}>
                  {[t("Significado"), t("Unidade (se aplicável)")][j]}
                  {t(" de ")}
                  {f.name}
                </label>
                <input
                  id={`field-${i}-${key}`}
                  maxLength={key === "meaning" ? 512 : 128}
                  value={f[key]}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      fields: content.fields.map((v, k) =>
                        k === i ? { ...v, [key]: e.target.value } : v,
                      ),
                    })
                  }
                />
              </div>
            ))}
            <label htmlFor={`field-${i}-type`}>
              {t("Tipo documentado de ")}
              {f.name}
            </label>
            <select
              id={`field-${i}-type`}
              value={f.datatype}
              onChange={(e) =>
                setContent({
                  ...content,
                  fields: content.fields.map((v, k) =>
                    k === i ? { ...v, datatype: e.target.value } : v,
                  ),
                })
              }
            >
              {[
                "text",
                "integer",
                "number",
                "datetime",
                "boolean",
                "unknown",
              ].map((kind) => (
                <option key={kind} value={kind}>
                  {
                    {
                      text: t("Texto"),
                      integer: t("Inteiro"),
                      number: t("Número"),
                      datetime: t("Data e hora"),
                      boolean: t("Verdadeiro/falso"),
                      unknown: t("Desconhecido"),
                    }[kind]
                  }
                </option>
              ))}
            </select>
            <label htmlFor={`field-${i}-role`}>
              {t("Papel de ")}
              {f.name}
            </label>
            <select
              id={`field-${i}-role`}
              value={f.role}
              disabled={f.name === content.target}
              onChange={(e) =>
                setContent({
                  ...content,
                  fields: content.fields.map((v, k) =>
                    k === i ? { ...v, role: e.target.value } : v,
                  ),
                })
              }
            >
              {["feature", "target", "identifier", "group", "time"].map(
                (kind) => (
                  <option
                    key={kind}
                    value={kind}
                    disabled={kind === "target" && f.name !== content.target}
                  >
                    {
                      {
                        feature: t("Variável explicativa"),
                        target: t("Alvo"),
                        identifier: t("Identificador"),
                        group: t("Grupo"),
                        time: t("Tempo"),
                      }[kind]
                    }
                  </option>
                ),
              )}
            </select>
          </div>
        ))}
      </fieldset>
      {content.task === "classification" && (
        <fieldset disabled={blocked}>
          <legend>{t("Classes e significados")}</legend>
          <p>
            {t(
              "Documenta cada valor observado no alvo. Usa os nomes publicados nos dados, sem inventar classes.",
            )}
          </p>
          {Object.entries(labels).map(([code, meaning], i) => (
            <div className="metadata-note" key={code}>
              <label htmlFor={`class-meaning-${i}`}>
                {t("Significado da classe ")}
                {code}
              </label>
              <input
                id={`class-meaning-${i}`}
                maxLength={512}
                value={meaning}
                onChange={(e) =>
                  setLabels({ ...labels, [code]: e.target.value })
                }
              />
              <button
                className="secondary-action"
                onClick={() =>
                  setLabels(
                    Object.fromEntries(
                      Object.entries(labels).filter(([key]) => key !== code),
                    ),
                  )
                }
              >
                {t("Retirar classe ")}
                {code}
              </button>
            </div>
          ))}
          <label htmlFor="class-code">
            {t("Valor da classe a acrescentar")}
          </label>
          <input
            id="class-code"
            maxLength={256}
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
          />
          <button
            className="secondary-action"
            disabled={!classCode.trim() || Object.hasOwn(labels, classCode)}
            onClick={() => {
              setLabels({ ...labels, [classCode]: "" });
              setClassCode("");
            }}
          >
            {t("Acrescentar classe")}
          </button>
        </fieldset>
      )}
      <button disabled={blocked} onClick={save}>
        {t("Guardar dicionário e contexto")}
      </button>
      {busy && <p role="status">{t("A carregar ou guardar as anotações…")}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {feedback !== null && (
        <p role="status">{t("Anotação guardada: versão {0}.", feedback)}</p>
      )}
      {versions.length > 0 && (
        <details>
          <summary>
            {t("Histórico de anotações (")}
            {versions.length}
            {t(" versões)")}
          </summary>
          {versions.map((v) => (
            <details key={v.version}>
              <summary>
                {t("Versão ")}
                {v.version} ·{" "}
                {new Date(v.created_at).toLocaleString(getLocale())}
              </summary>
              <pre>{JSON.stringify(v.content, null, 2)}</pre>
            </details>
          ))}
        </details>
      )}
    </section>
  );
}
