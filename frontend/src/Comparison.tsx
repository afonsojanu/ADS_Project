import { useRef, useState } from "react";
import { type Dataset, type Source, plainText, sourceName } from "./metadata";
import DatasetDetail from "./DatasetDetail";

const missing = "Não disponibilizado";
const fields: { label: string; value: (source: Source) => string }[] = [
  { label: "Título", value: (s) => s.title || missing },
  { label: "DOI", value: (s) => s.doi || missing },
  { label: "Versão", value: (s) => s.version || missing },
  { label: "Temas", value: (s) => s.subjects?.join(" · ") || missing },
  { label: "Autores", value: (s) => s.authors?.join(" · ") || missing },
  {
    label: "Formato declarado",
    value: (s) =>
      s.distributions?.map((d) => d.format || missing).join(" · ") || missing,
  },
  { label: "Licença", value: (s) => s.license || missing },
  { label: "Acesso declarado", value: (s) => s.access || missing },
  {
    label: "Ficheiros",
    value: (s) =>
      s.distributions
        ?.map((d) => d.name || "Nome não disponibilizado")
        .join(" · ") || missing,
  },
  {
    label: "Tamanho dos ficheiros",
    value: (s) =>
      s.distributions
        ?.map((d) =>
          d.size_bytes == null
            ? missing
            : `${d.size_bytes.toLocaleString("pt-PT")} bytes`,
        )
        .join(" · ") || missing,
  },
  {
    label: "Descrição",
    value: (s) => (s.description ? plainText(s.description) : missing),
  },
];

export default function Comparison({ items }: { items: Dataset[] }) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [opened, setOpened] = useState(false);
  const [detail, setDetail] = useState<Dataset | null>(null);
  const current = selected.filter((id) => items.some((item) => item.id === id));
  const datasets = items.filter((item) => current.includes(item.id));
  function toggle(id: string) {
    setSelected(
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
    setDetail(null);
  }
  return (
    <section className="comparison" aria-labelledby="comparison-title">
      <h3 id="comparison-title">Comparar a seleção</h3>
      <p>
        Escolha entre dois e quatro datasets desta coleção. Cada valor conserva
        a sua fonte; não é atribuído um ranking automático.
      </p>
      <fieldset className="comparison-choices">
        <legend>Datasets para comparar</legend>
        {items.map((item) => (
          <label key={item.id}>
            <input
              type="checkbox"
              checked={current.includes(item.id)}
              disabled={!current.includes(item.id) && current.length >= 4}
              onChange={() => toggle(item.id)}
            />
            {item.title ?? item.sources.find((s) => s.title)?.title ?? item.id}
          </label>
        ))}
        {!items.length && <p>Guarde datasets na coleção para os comparar.</p>}
      </fieldset>
      <button
        disabled={datasets.length < 2}
        onClick={() => {
          setOpened(true);
          setDetail(null);
        }}
      >
        Comparar datasets ({datasets.length})
      </button>
      {opened && datasets.length < 2 && (
        <p role="status">
          Selecione pelo menos dois datasets para apresentar a comparação.
        </p>
      )}
      {opened && datasets.length >= 2 && (
        <>
          <p className="metadata-note">
            Comparação dos metadados guardados. “Não disponibilizado” significa
            desconhecido; não significa “não aplicável”. Não são inferidos
            formatos, qualidade ou permissões a partir de nomes de ficheiros.
          </p>
          <div
            className="comparison-scroll"
            tabIndex={0}
            role="region"
            aria-label="Tabela de comparação; desloque horizontalmente se necessário"
          >
            <table>
              <caption>
                Metadados dos {datasets.length} datasets selecionados
              </caption>
              <thead>
                <tr>
                  <th scope="col">Campo</th>
                  {datasets.map((item) => (
                    <th scope="col" key={item.id}>
                      {item.title ?? item.id}
                      <button
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          setDetail(item);
                        }}
                      >
                        Abrir ficha guardada
                        <span className="sr-only">
                          : {item.title ?? item.id}
                        </span>
                      </button>
                      <button
                        className="secondary-action"
                        onClick={() => toggle(item.id)}
                      >
                        Retirar da comparação
                        <span className="sr-only">
                          : {item.title ?? item.id}
                        </span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Proveniência</th>
                  {datasets.map((item) => (
                    <td key={item.id}>
                      {item.sources.map((s) => (
                        <p key={`${s.source}:${s.external_id}`}>
                          {sourceName(s.source)} · {s.external_id}
                        </p>
                      ))}
                    </td>
                  ))}
                </tr>
                {fields.map((field) => (
                  <tr key={field.label}>
                    <th scope="row">{field.label}</th>
                    {datasets.map((item) => (
                      <td key={item.id}>
                        {item.sources.map((s) => (
                          <div
                            className="comparison-value"
                            key={`${s.source}:${s.external_id}`}
                          >
                            <span className="eyebrow">
                              {sourceName(s.source)}
                            </span>
                            <p>{field.value(s)}</p>
                          </div>
                        ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {detail && (
            <DatasetDetail
              dataset={detail}
              refresh={false}
              onClose={() => {
                setDetail(null);
                requestAnimationFrame(() => trigger.current?.focus());
              }}
            />
          )}
        </>
      )}
    </section>
  );
}
