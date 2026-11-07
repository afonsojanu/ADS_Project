import { t } from "./i18n";
export type View = "usage" | "architecture";
export interface DiagramNode {
  id: string;
  title: string;
  label: string;
  x: number;
  y: number;
  tone: string;
  description: string;
  outcome: string;
  facts: string[];
  href?: string;
}
export interface DiagramEdge {
  from: string;
  to: string;
  label: string;
}
const usage: DiagramNode[] = [
  {
    id: "discover",
    title: "Descobrir",
    label: "01 / PERGUNTAR",
    x: 40,
    y: 75,
    tone: "sage",
    description:
      "Comece com uma pergunta. Pesquise datasets no OpenAIRE e no Zenodo e refine os critérios disponíveis em cada fonte.",
    outcome: "Resultados com identificadores e origem.",
    facts: [
      "Os filtros são aplicados nas fontes antes da paginação.",
      "Uma falha parcial não esconde os resultados das outras fontes.",
    ],
    href: "/pesquisa",
  },
  {
    id: "choose",
    title: "Guardar",
    label: "02 / SELECIONAR",
    x: 300,
    y: 75,
    tone: "gold",
    description:
      "Reúna alternativas numa coleção da sua sessão. Os metadados guardados mantêm as referências às fontes.",
    outcome: "Uma coleção para o seu estudo.",
    facts: [
      "Guardar um registo não descarrega automaticamente os ficheiros.",
      "As coleções dependem da sessão do navegador.",
    ],
    href: "/colecoes",
  },
  {
    id: "compare",
    title: "Comparar",
    label: "03 / DECIDIR",
    x: 560,
    y: 75,
    tone: "gold",
    description:
      "Compare dois a quatro datasets e explore as relações declaradas. Diferencie informação ausente, diferenças e condições de acesso.",
    outcome: "Alternativas avaliadas com contexto.",
    facts: [
      "A comparação usa os metadados guardados.",
      "Não há ranking automático de qualidade ou adequação.",
    ],
    href: "/colecoes",
  },
  {
    id: "import",
    title: "Inspecionar CSV",
    label: "04 / CONHECER",
    x: 820,
    y: 75,
    tone: "teal",
    description:
      "Escolha um CSV local ou um ficheiro público do Zenodo. Confirme a autorização e consulte o perfil antes de transformar.",
    outcome: "Original preservado e perfil dos dados.",
    facts: [
      "A importação tem limites de dimensão, linhas e colunas.",
      "Licença ausente não significa autorização.",
    ],
    href: "/preparacao",
  },
  {
    id: "clean",
    title: "Limpar",
    label: "05 / CONFIRMAR",
    x: 820,
    y: 310,
    tone: "teal",
    description:
      "Escolha colunas, tratamento de valores em falta e duplicados. Pré-visualize o resultado e confirme a configuração.",
    outcome: "Limpeza registada, sem substituir o original.",
    facts: [
      "A pré-visualização não confirma a transformação.",
      "Alterar a limpeza invalida a divisão anterior.",
    ],
    href: "/preparacao",
  },
  {
    id: "split",
    title: "Dividir",
    label: "06 / SEPARAR",
    x: 560,
    y: 310,
    tone: "teal",
    description:
      "Defina a tarefa e a estratégia de divisão em treino, validação e teste. Os parâmetros ajustados aos dados usam apenas o treino.",
    outcome: "Partições e parâmetros reproduzíveis.",
    facts: [
      "A aplicação prepara dados; não treina modelos.",
      "A configuração e a linhagem das linhas ficam registadas.",
    ],
    href: "/preparacao",
  },
  {
    id: "annotate",
    title: "Documentar",
    label: "07 / EXPLICAR",
    x: 300,
    y: 310,
    tone: "gold",
    description:
      "Registe finalidade, limitações, autoria das anotações e significado das colunas. Guarde o dicionário e o contexto.",
    outcome: "Anotação versionada do dataset preparado.",
    facts: [
      "Os metadados da fonte são conservados separadamente.",
      "A versão usada na exportação deve ser compatível com a preparação.",
    ],
    href: "/preparacao",
  },
  {
    id: "export",
    title: "Exportar",
    label: "08 / REPRODUZIR",
    x: 40,
    y: 310,
    tone: "sage",
    description:
      "Valide e descarregue um ZIP com dados, documentação e instruções para reproduzir as transformações.",
    outcome: "Um pacote documentado para o próximo trabalho.",
    facts: [
      "Inclui Croissant, DCAT, dicionário, proveniência e registo de validação.",
      "A validação estrutural não garante adequação científica.",
    ],
    href: "/preparacao",
  },
];
const architecture: DiagramNode[] = [
  {
    id: "browser",
    title: "Interface",
    label: "NAVEGADOR / REACT",
    x: 45,
    y: 60,
    tone: "sage",
    description:
      "A interface React e TypeScript apresenta as páginas, conserva os rascunhos enquanto navega e envia pedidos à API na mesma origem.",
    outcome: "Interação com o utilizador.",
    facts: [
      "O estado não guardado perde-se ao recarregar.",
      "As contas usam sessões privadas. Coleções e histórico pertencem ao utilizador.",
    ],
    href: "/pesquisa",
  },
  {
    id: "nginx",
    title: "Servidor web",
    label: "DOCKER / NGINX",
    x: 365,
    y: 60,
    tone: "sage",
    description:
      "O Nginx serve a interface compilada e encaminha os pedidos /api para o backend. Os URLs das páginas abrem diretamente.",
    outcome: "Interface e API acessíveis pela mesma origem.",
    facts: [
      "A demonstração está ligada a 127.0.0.1:5180.",
      "A configuração está em frontend/nginx.conf e compose.yaml.",
    ],
  },
  {
    id: "api",
    title: "API",
    label: "BACKEND / FASTAPI",
    x: 685,
    y: 60,
    tone: "teal",
    description:
      "O backend coordena a descoberta, as sessões, as coleções e as preparações. Verifica permissões da sessão e valida os pedidos.",
    outcome: "Operações coordenadas no servidor.",
    facts: [
      "Organiza rotas de datasets, repositórios, coleções e preparações.",
      "Controla limites e condições de acesso aos recursos privados.",
    ],
  },
  {
    id: "connectors",
    title: "Conectores",
    label: "ADAPTADORES / HTTP",
    x: 685,
    y: 260,
    tone: "teal",
    description:
      "Adaptadores separados consultam OpenAIRE, Zenodo e re3data, normalizando as respostas e conservando a origem.",
    outcome: "Respostas externas com contexto.",
    facts: [
      "OpenAIRE e Zenodo suportam a descoberta de datasets.",
      "re3data descreve repositórios e tem um percurso separado.",
    ],
    href: "/repositorios",
  },
  {
    id: "sources",
    title: "Ciência aberta",
    label: "SERVIÇOS EXTERNOS",
    x: 685,
    y: 460,
    tone: "sage",
    description:
      "OpenAIRE Graph fornece metadados e ligações aos datasets; Zenodo fornece registos, relações declaradas e ficheiros públicos; re3data fornece o catálogo de repositórios.",
    outcome: "Metadados e ligações às origens.",
    facts: [
      "A disponibilidade e os limites dependem de cada serviço.",
      "Os ficheiros remotos para preparação são CSV públicos do Zenodo.",
    ],
    href: "/repositorios",
  },
  {
    id: "cache",
    title: "Cache de consultas",
    label: "MEMÓRIA DO BACKEND",
    x: 365,
    y: 260,
    tone: "gold",
    description:
      "Consultas reutilizadas evitam pedidos desnecessários às fontes. A descoberta tem cache em memória; o índice re3data tem a sua própria cache.",
    outcome: "Reutilização temporária das consultas.",
    facts: [
      "A cache de pesquisa de datasets dura até cinco minutos.",
      "Não é um serviço Redis nem armazenamento permanente.",
    ],
  },
  {
    id: "database",
    title: "PostgreSQL",
    label: "PERSISTÊNCIA / PRIVADA",
    x: 365,
    y: 460,
    tone: "gold",
    description:
      "Guarda sessões, coleções, metadados, anotações e proveniência. Os ficheiros originais, limpos e as partições ficam em BYTEA.",
    outcome: "Dados guardados e ativos temporários da sessão.",
    facts: [
      "Os ativos preparados expiram por defeito após 24 horas.",
      "A proveniência é conservada após a expiração dos ficheiros, até à limpeza da sessão.",
    ],
  },
  {
    id: "processing",
    title: "Preparação CSV",
    label: "PERFIL / LIMPEZA / DIVISÃO",
    x: 45,
    y: 260,
    tone: "teal",
    description:
      "Funções de processamento inspecionam o CSV, pré-visualizam e confirmam a limpeza e criam partições com parâmetros registados.",
    outcome: "Transformações explícitas e reproduzíveis.",
    facts: [
      "O original é preservado; os resultados têm revisões.",
      "Imputação e normalização ajustam parâmetros apenas no treino.",
    ],
    href: "/preparacao",
  },
  {
    id: "bundle",
    title: "Validação e ZIP",
    label: "CROISSANT / DCAT",
    x: 45,
    y: 460,
    tone: "sage",
    description:
      "A exportação confirma revisões e checksums, valida a documentação e constrói o pacote privado para descarregar.",
    outcome: "ZIP com dados e evidências de reprodução.",
    facts: [
      "Usa validação Croissant e DCAT/RDF no servidor.",
      "Um diretório temporário auxilia a validação; não é o armazenamento dos datasets.",
    ],
    href: "/preparacao",
  },
];
export const diagrams: Record<
  View,
  {
    title: string;
    subtitle: string;
    width: number;
    height: number;
    nodes: DiagramNode[];
    edges: DiagramEdge[];
  }
> = {
  usage: {
    title: "Da pergunta ao pacote preparado",
    subtitle: "O percurso de quem utiliza a aplicação",
    width: 1080,
    height: 515,
    nodes: usage,
    edges: usage.slice(1).map((node, i) => ({
      from: usage[i].id,
      to: node.id,
      label: [
        "selecionar",
        "avaliar",
        "escolher CSV",
        "confirmar",
        "configurar",
        "anotar",
        "validar",
      ][i],
    })),
  },
  architecture: {
    title: "As peças que tornam o percurso possível",
    subtitle: "Componentes e responsabilidades da implementação",
    width: 970,
    height: 650,
    nodes: architecture,
    edges: [
      { from: "browser", to: "nginx", label: "mesma origem" },
      { from: "nginx", to: "api", label: "/api" },
      { from: "api", to: "connectors", label: "consultar" },
      { from: "connectors", to: "sources", label: "APIs externas" },
      { from: "connectors", to: "cache", label: "reutilizar" },
      { from: "api", to: "processing", label: "preparar" },
      { from: "processing", to: "database", label: "guardar ativos" },
      { from: "processing", to: "bundle", label: "exportar" },
      { from: "bundle", to: "database", label: "ler revisões" },
      { from: "api", to: "database", label: "sessões e coleções" },
    ].filter((edge) => edge.label),
  },
};

export function getDiagram(view: View) {
  const graph = diagrams[view];
  return {
    ...graph,
    title: t(graph.title),
    subtitle: t(graph.subtitle),
    nodes: graph.nodes.map((node) => ({
      ...node,
      title: t(node.title),
      label: t(node.label),
      description: t(node.description),
      outcome: t(node.outcome),
      facts: node.facts.map((fact) => t(fact)),
    })),
    edges: graph.edges.map((edge) => ({ ...edge, label: t(edge.label) })),
  };
}
