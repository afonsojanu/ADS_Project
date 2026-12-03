import { t, useLanguage } from "./i18n";
import { useEffect, useRef, useState } from "react";
import {
  type Prepared,
  preparationRequest,
  usePreparation,
  preparationSignature,
} from "./Preparation";
export default function Export({
  current,
  disabled,
}: {
  current: Prepared;
  disabled: boolean;
}) {
  useLanguage();
  const { reportExport } = usePreparation();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [feedback, setFeedback] = useState<number | null>(null);
  const controller = useRef<AbortController | null>(null),
    changing = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  async function download() {
    if (changing.current || disabled) return;
    changing.current = true;
    setBusy(true);
    setError("");
    setFeedback(null);
    const signal = new AbortController();
    controller.current = signal;
    try {
      const versions = await preparationRequest<{ version: number }[]>(
        `/api/preparations/${current.id}/annotations`,
        { signal: signal.signal },
      );
      if (!versions.length)
        throw new Error(
          t("Guarde o dicionário e o contexto antes de exportar."),
        );
      const response = await fetch(`/api/preparations/${current.id}/export`, {
        method: "POST",
        headers: { "X-ADS-Request": "1", "Content-Type": "application/json" },
        signal: AbortSignal.any([signal.signal, AbortSignal.timeout(60000)]),
        body: JSON.stringify({
          expected_cleaning_revision: current.provenance.cleaning_revision,
          expected_split_revision: current.provenance.split_revision,
          expected_annotation_version: versions[0].version,
        }),
      });
      if (!response.ok) {
        const value = await response.json().catch(() => ({}));
        throw new Error(
          value.message ?? t("Não foi possível validar o pacote."),
        );
      }
      const blob = await response.blob();
      if (signal.signal.aborted) return;
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "ADS_dataset_preparado.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const warnings = Number(
        response.headers.get("X-ADS-Validation-Warnings") ?? 0,
      );
      setFeedback(warnings);
      reportExport(preparationSignature(current, versions[0].version));
    } catch (e) {
      if (!signal.signal.aborted)
        setError(
          e instanceof Error ? e.message : t("Não foi possível exportar."),
        );
    } finally {
      changing.current = false;
      if (!signal.signal.aborted) setBusy(false);
    }
  }
  return (
    <section
      id="exportacao"
      className="cleaning"
      aria-labelledby="export-title"
    >
      <h3 id="export-title">{t("Exportar os dados preparados")}</h3>
      <p>
        {t(
          "O pacote contém original, limpeza, partições, dicionário, licença, proveniência e instruções para reproduzir o resultado. A descrição Croissant é validada e os três CSV são lidos pelo validador antes do download. Licença ausente continua desconhecida.",
        )}
      </p>
      <p>
        {t(
          "O relatório DQV regista linhas, vazios e duplicados antes e depois da limpeza. São medidas observadas, não uma classificação universal da qualidade científica.",
        )}
      </p>
      <button
        disabled={
          busy ||
          disabled ||
          current.status === "expired" ||
          !current.provenance.split_report
        }
        onClick={download}
      >
        {t("Validar e descarregar pacote ZIP")}
      </button>
      {busy && (
        <p role="status">
          {t("A validar metadados, ler partições e construir o pacote…")}
        </p>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {feedback !== null && (
        <p role="status">
          {t(
            "Pacote validado e descarregado.{0}",
            feedback
              ? t(" {0} avisos conservados em validation.json.", feedback)
              : "",
          )}
        </p>
      )}
    </section>
  );
}
