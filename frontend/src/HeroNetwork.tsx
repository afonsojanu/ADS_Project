import {
  ArrowUpRight,
  Database,
  FolderOpen,
  SlidersHorizontal,
} from "lucide-react";
import { t, useLanguage } from "./i18n";

export default function HeroNetwork() {
  useLanguage();
  return (
    <div
      className="hero-network"
      role="img"
      aria-label={t(
        "Esquema ilustrativo: OpenAIRE e Zenodo fornecem metadados de datasets; re3data descreve repositórios. As referências podem ser organizadas em coleções e usadas na preparação.",
      )}
    >
      <div className="hero-network-header">
        <span>{t("Fontes e percursos")}</span>
        <span className="hero-network-status">
          <i /> {t("Esquema ilustrativo")}
        </span>
      </div>
      <svg
        className="hero-network-lines"
        viewBox="0 0 600 470"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle className="hero-network-ring" cx="296" cy="235" r="165" />
        <circle
          className="hero-network-ring hero-network-ring-inner"
          cx="296"
          cy="235"
          r="110"
        />
        <path
          className="hero-network-path"
          d="M86 122 C200 122 205 235 296 235"
        />
        <path
          className="hero-network-path"
          d="M82 280 C180 280 210 235 296 235"
        />
        <path
          className="hero-network-path"
          d="M124 386 C205 386 211 235 296 235"
        />
        <path
          className="hero-network-path"
          d="M296 235 C390 235 410 142 510 142"
        />
        <path
          className="hero-network-path"
          d="M296 235 C390 235 410 338 510 338"
        />
        <path
          className="hero-network-flow"
          d="M86 122 C200 122 205 235 296 235 C390 235 410 142 510 142"
        />
        <path
          className="hero-network-flow hero-network-flow-second"
          d="M82 280 C180 280 210 235 296 235 C390 235 410 338 510 338"
        />
      </svg>
      <span className="hero-network-node hero-network-open" aria-hidden="true">
        OpenAIRE
      </span>
      <span
        className="hero-network-node hero-network-zenodo"
        aria-hidden="true"
      >
        Zenodo
      </span>
      <span className="hero-network-node hero-network-re3" aria-hidden="true">
        re3data
      </span>
      <div className="hero-network-core" aria-hidden="true">
        <span className="hero-network-core-icon">
          <Database size={28} strokeWidth={1.5} />
        </span>
        <strong>{t("Metadados")}</strong>
        <small>{t("Fontes identificadas")}</small>
      </div>
      <div
        className="hero-network-result hero-network-collection"
        aria-hidden="true"
      >
        <FolderOpen size={19} strokeWidth={1.7} />
        <span>{t("Coleções")}</span>
        <ArrowUpRight size={15} />
      </div>
      <div
        className="hero-network-result hero-network-preparation"
        aria-hidden="true"
      >
        <SlidersHorizontal size={19} strokeWidth={1.7} />
        <span>{t("Preparação")}</span>
        <ArrowUpRight size={15} />
      </div>
      <p className="hero-network-caption">
        {t("re3data descreve repositórios; os ficheiros permanecem na origem.")}
      </p>
    </div>
  );
}
