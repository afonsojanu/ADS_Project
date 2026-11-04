import {
  Search,
  Folders,
  SlidersHorizontal,
  Database,
  Layers3,
} from "lucide-react";
import { t, useLanguage } from "./i18n";
const links = [
  {
    path: "/pesquisa",
    label: "Pesquisar",
    description: "Datasets e metadados",
    Icon: Search,
  },
  {
    path: "/colecoes",
    label: "Coleções",
    description: "Histórico e seleção",
    Icon: Folders,
  },
  {
    path: "/preparacao",
    label: "Preparação",
    description: "Perfil e transformações",
    Icon: SlidersHorizontal,
  },
  {
    path: "/repositorios",
    label: "Repositórios",
    description: "Catálogo de origens",
    Icon: Database,
  },
];
export const workRoutes = links.map((link) => link.path);
export default function ResearchWorkspace({ path }: { path: string }) {
  useLanguage();
  return (
    <aside className="research-rail">
      <div className="research-rail-heading">
        <Layers3 size={20} />
        <strong>{t("Espaço de trabalho")}</strong>
      </div>
      <nav aria-label={t("Ferramentas de investigação")}>
        {links.map(({ path: href, label, description, Icon }) => (
          <a
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
          >
            <Icon size={20} />
            <span>
              <strong>{t(label)}</strong>
              <small>{t(description)}</small>
            </span>
          </a>
        ))}
      </nav>
      <div className="rail-footnote">
        <strong>{t("Proveniência preservada")}</strong>
        <p>
          {t(
            "As coleções guardam referências. A preparação só começa quando importa os dados.",
          )}
        </p>
        <a href="/diagrama">{t("Como funciona")}</a>
      </div>
    </aside>
  );
}
