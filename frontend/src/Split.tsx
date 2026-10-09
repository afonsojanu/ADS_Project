import { useEffect, useRef, useState } from "react";
import { type Prepared, preparationRequest } from "./Preparation";
export default function Split({
  current,
  onApplied,
  disabled,
}: {
  current: Prepared;
  onApplied: (v: Prepared) => void;
  disabled: boolean;
}) {
  const columns = current.provenance.cleaned_profile!.columns;
  const saved = current.parameters.split;
  const [target, setTarget] = useState(
    saved?.target ?? columns.at(-1)?.name ?? "",
  );
  const [task, setTask] = useState(saved?.task ?? "regression");
  const [mode, setMode] = useState(saved?.mode ?? "random");
  const [partition, setPartition] = useState(
    saved?.partition_column ?? columns[0]?.name ?? "",
  );
  const [train, setTrain] = useState(saved?.train ?? 70),
    [validation, setValidation] = useState(saved?.validation ?? 15),
    [test, setTest] = useState(saved?.test ?? 15),
    [seed, setSeed] = useState(saved?.seed ?? 42);
  const [numeric, setNumeric] = useState<string[]>(
      saved?.numeric_columns ?? [],
    ),
    [imputation, setImputation] = useState(saved?.imputation ?? "none"),
    [standardize, setStandardize] = useState(saved?.standardize ?? false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null),
    changing = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  async function run() {
    if (changing.current || disabled) return;
    changing.current = true;
    setBusy(true);
    setError("");
    const signal = new AbortController();
    controller.current = signal;
    try {
      const value = await preparationRequest<Prepared>(
        `/api/preparations/${current.id}/split`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: signal.signal,
          body: JSON.stringify({
            target,
            task,
            mode,
            partition_column: ["group", "temporal"].includes(mode)
              ? partition
              : null,
            train,
            validation,
            test,
            seed,
            numeric_columns: numeric.filter(
              (n) =>
                n !== target &&
                (!["group", "temporal"].includes(mode) || n !== partition),
            ),
            imputation,
            standardize,
            expected_cleaning_revision: current.provenance.cleaning_revision,
            expected_split_revision: current.provenance.split_revision ?? 0,
          }),
        },
      );
      if (!signal.signal.aborted) onApplied(value);
    } catch (e) {
      if (!signal.signal.aborted)
        setError(e instanceof Error ? e.message : "Não foi possível dividir.");
    } finally {
      changing.current = false;
      if (!signal.signal.aborted) setBusy(false);
    }
  }
  const blocked = busy || disabled;
  return (
    <section id="divisao" className="cleaning" aria-labelledby="split-title">
      <h3 id="split-title">Treino, validação e teste</h3>
      <p>
        O alvo nunca é imputado. Médias, medianas e normalização são calculadas
        apenas no treino. A divisão aleatória exige linhas sem duplicados;
        grupos e datas iguais ficam na mesma partição.
      </p>
      <fieldset disabled={blocked}>
        <legend>Configuração da divisão</legend>
        <label htmlFor="split-target">Coluna alvo</label>
        <select
          id="split-target"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          {columns.map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </select>
        <label htmlFor="split-task">Tarefa</label>
        <select
          id="split-task"
          value={task}
          onChange={(e) => {
            setTask(e.target.value);
            if (e.target.value === "regression" && mode === "stratified")
              setMode("random");
          }}
        >
          <option value="regression">Regressão</option>
          <option value="classification">Classificação</option>
        </select>
        <label htmlFor="split-mode">Método de divisão</label>
        <select
          id="split-mode"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="random">Aleatório</option>
          <option value="stratified" disabled={task !== "classification"}>
            Estratificado por classe
          </option>
          <option value="group">Por grupos independentes</option>
          <option value="temporal">Cronológico por datas ISO 8601</option>
        </select>
        {["group", "temporal"].includes(mode) && (
          <>
            <label htmlFor="split-partition">Coluna de grupos ou tempo</label>
            <select
              id="split-partition"
              value={partition}
              onChange={(e) => setPartition(e.target.value)}
            >
              {columns
                .filter((c) => c.name !== target)
                .map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
            </select>
            <p>
              As proporções aplicam-se a grupos ou datas distintas; o número de
              linhas pode variar. Datas iguais não se separam. Não é inferido um
              intervalo de segurança para horizontes de previsão.
            </p>
          </>
        )}
        {(
          [
            ["Treino (%)", train, setTrain],
            ["Validação (%)", validation, setValidation],
            ["Teste (%)", test, setTest],
            ["Semente", seed, setSeed],
          ] as const
        ).map(([label, value, setter], i) => (
          <div key={label}>
            <label htmlFor={`split-number-${i}`}>{label}</label>
            <input
              id={`split-number-${i}`}
              type="number"
              min={i === 3 ? 0 : 1}
              max={i === 3 ? 4294967295 : 98}
              value={value}
              onChange={(e) => setter(Number(e.target.value))}
            />
          </div>
        ))}
      </fieldset>
      <fieldset className="comparison-choices" disabled={blocked}>
        <legend>Colunas numéricas a transformar (opcional)</legend>
        {columns
          .filter(
            (c) =>
              c.name !== target &&
              (!["group", "temporal"].includes(mode) || c.name !== partition),
          )
          .map((c) => (
            <label key={c.name}>
              <input
                type="checkbox"
                checked={numeric.includes(c.name)}
                onChange={(e) =>
                  setNumeric(
                    e.target.checked
                      ? [...numeric, c.name]
                      : numeric.filter((n) => n !== c.name),
                  )
                }
              />
              {c.name}
            </label>
          ))}
      </fieldset>
      <label htmlFor="split-imputation">Imputação numérica</label>
      <select
        id="split-imputation"
        disabled={blocked}
        value={imputation}
        onChange={(e) => setImputation(e.target.value)}
      >
        <option value="none">Conservar vazios</option>
        <option value="mean">Média do treino</option>
        <option value="median">Mediana do treino</option>
      </select>
      <label className="rights-choice">
        <input
          type="checkbox"
          disabled={blocked}
          checked={standardize}
          onChange={(e) => setStandardize(e.target.checked)}
        />
        Normalizar colunas selecionadas com média e desvio padrão do treino
      </label>
      <button
        disabled={blocked || train + validation + test !== 100 || !target}
        onClick={run}
      >
        Dividir e guardar partições
      </button>
      {train + validation + test !== 100 && (
        <p role="alert">As proporções devem somar 100%.</p>
      )}
      {busy && <p role="status">A dividir e verificar as partições…</p>}
      {error && <p role="alert">{error}</p>}
      {current.provenance.split_report && (
        <div className="metadata-note">
          <h4>Partições guardadas</h4>
          {Object.entries(current.provenance.split_report.counts).map(
            ([name, n]) => (
              <p key={name}>
                {name}: {n} linhas
              </p>
            ),
          )}
          <p>
            Ajuste das transformações: apenas treino. Proporções sobre:{" "}
            {current.provenance.split_report.fraction_scope}.
          </p>
          <details>
            <summary>Parâmetros aprendidos no treino</summary>
            <pre>
              {JSON.stringify(current.provenance.split_report.fitted, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}
