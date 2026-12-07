import { useState } from "react";
import { collectionRequest } from "./Collections";
import { t, useLanguage } from "./i18n";

export default function CollectionArchive({
  collectionId,
  onImported,
}: {
  collectionId: string;
  onImported: (id: string) => Promise<boolean>;
}) {
  useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function exportArchive() {
    setBusy(true);
    setMessage("");
    try {
      const archive = await collectionRequest<unknown>(
        `/api/collections/${collectionId}/archive`,
      );
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(archive, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "ads-colecao.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : t("Não foi possível exportar a coleção."),
      );
    } finally {
      setBusy(false);
    }
  }
  async function importArchive(file: File) {
    setBusy(true);
    setMessage("");
    try {
      if (file.size > 5_000_000) throw new Error(t("O arquivo excede 5 MB."));
      const data: unknown = JSON.parse(await file.text());
      const imported = await collectionRequest<{ id: string }>(
        "/api/collections/import",
        "POST",
        data,
      );
      await onImported(imported.id);
      setMessage(
        t("Coleção importada. Confirme os metadados e ligações à origem."),
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : t("Não foi possível importar a coleção."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="collection-archive"
      aria-labelledby="collection-archive-title"
    >
      <h3 id="collection-archive-title">{t("Transportar coleções")}</h3>
      <p>
        {t(
          "O arquivo guarda referências, decisões, histórico de alterações e índices de pesquisa; não inclui os ficheiros dos datasets. Os metadados importados ficam privados nesta coleção e devem ser confirmados na origem.",
        )}
      </p>
      <div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void exportArchive()}
        >
          {t("Exportar coleção JSON")}
        </button>
        <label>
          {t("Importar arquivo JSON")}
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importArchive(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
