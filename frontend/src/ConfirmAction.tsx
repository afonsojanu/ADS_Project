import { useEffect, useRef } from "react";
import { t } from "./i18n";
export default function ConfirmAction({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="research-confirm"
      aria-labelledby="context-confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="context-confirm-title">
        {t("Alterar o contexto da preparação?")}
      </h2>
      <p>
        {t(
          "Tem decisões ou notas por guardar. Ao alterar a tarefa ou a coluna alvo, este rascunho será substituído por um novo diagnóstico.",
        )}
      </p>
      <div>
        <button autoFocus onClick={onCancel}>
          {t("Conservar rascunho")}
        </button>
        <button onClick={onConfirm}>{t("Alterar contexto")}</button>
      </div>
    </dialog>
  );
}
