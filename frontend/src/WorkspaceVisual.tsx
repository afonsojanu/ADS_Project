import { useLanguage, t } from "./i18n";
import {
  Database,
  FileCheck2,
  FolderOpen,
  GitCompareArrows,
  Globe2,
  Search,
  SlidersHorizontal,
} from "lucide-react";

const content = {
  "/pesquisa": {
    label: "DESCOBRIR",
    title: "Ligue a pergunta à origem.",
    icon: Search,
    notes: ["OpenAIRE", "Zenodo", "Metadados"],
    caption: "Uma pesquisa. Fontes identificadas.",
  },
  "/colecoes": {
    label: "ESCOLHER",
    title: "Construa a sua seleção.",
    icon: FolderOpen,
    notes: ["Guardar", "Comparar", "Relacionar"],
    caption: "Alternativas lado a lado, com contexto.",
  },
  "/preparacao": {
    label: "PREPARAR",
    title: "Cada decisão deixa um rasto.",
    icon: SlidersHorizontal,
    notes: ["Original", "Transformações", "Pacote"],
    caption: "Do CSV à documentação do resultado.",
  },
  "/repositorios": {
    label: "EXPLORAR",
    title: "Encontre outras origens.",
    icon: Globe2,
    notes: ["Nome", "Repositório", "Ficha re3data"],
    caption: "Um catálogo para conhecer repositórios.",
  },
};
export default function WorkspaceVisual({ path }: { path: string }) {
  useLanguage();
  const value = content[path as keyof typeof content];
  if (!value) return null;
  const Icon = value.icon;
  return (
    <div
      className={`workspace-visual visual-${value.label.toLowerCase()}`}
      aria-hidden="true"
    >
      <div className="visual-top">
        <span>{t(value.label)}</span>
        <span className="visual-dots">•••</span>
      </div>
      <div className="visual-network">
        <span className="visual-orbit" />
        <span className="visual-orbit second" />
        <span className="visual-center">
          <Icon size={36} strokeWidth={1.3} />
        </span>
        <span className="visual-satellite">
          <Database size={18} />
        </span>
        <span className="visual-satellite last">
          {path === "/colecoes" ? (
            <GitCompareArrows size={18} />
          ) : (
            <FileCheck2 size={18} />
          )}
        </span>
      </div>
      <strong>{t(value.title)}</strong>
      <div className="visual-labels">
        {value.notes.map((note) => (
          <span key={t(note)}>{t(note)}</span>
        ))}
      </div>
      <p>{t(value.caption)}</p>
    </div>
  );
}
