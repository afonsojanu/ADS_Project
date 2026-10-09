import { ArrowRight, Search, Layers3, SlidersHorizontal } from "lucide-react";

export default function Journey({ current }: { current: number }) {
  const steps = [
    {
      href: "/pesquisa",
      title: "Descobrir",
      text: "Pesquise e consulte a origem.",
      icon: Search,
    },
    {
      href: "/colecoes",
      title: "Escolher",
      text: "Guarde e compare metadados.",
      icon: Layers3,
    },
    {
      href: "/preparacao",
      title: "Preparar",
      text: "Trate um CSV e documente.",
      icon: SlidersHorizontal,
    },
  ];
  return (
    <nav className="journey" aria-label="Percurso dos datasets">
      {steps.map(({ href, title, text, icon: Icon }, index) => (
        <a
          key={href}
          href={href}
          aria-current={current === index ? "step" : undefined}
        >
          <span className="journey-icon">
            <Icon size={20} aria-hidden="true" />
          </span>
          <span>
            <strong>
              <small>0{index + 1}</small> {title}
            </strong>
            <span>{text}</span>
          </span>
          <ArrowRight size={16} aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
