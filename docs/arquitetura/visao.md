# Arquitetura

A aplicação usa um monólito modular. A interface não consulta diretamente as fontes externas: a API coordena conectores, normalização e persistência. A preparação é separada da pesquisa porque trata ficheiros e tem limites diferentes.

## Contexto

```mermaid
flowchart LR
  U[Estudante / investigador] --> A[ADS_Project]
  A --> O[OpenAIRE Graph: datasets e relações]
  A --> Z[Zenodo: registos e distribuições]
  A --> R[re3data: catálogo de repositórios]
```

## Contentores

```mermaid
flowchart LR
  B[Navegador] --> W[React / TypeScript]
  W -->|HTTP JSON /api| API[FastAPI]
  API --> DB[(PostgreSQL)]
  API --> FS[(Conteúdo privado BYTEA limitado)]
  FS --> DB
  API -->|HTTPS| EXT[OpenAIRE / Zenodo / re3data]
```

## Componentes

```mermaid
flowchart TB
  Routes[Rotas e validação] --> Search[Serviço de pesquisa]
  Routes --> Collections[Serviço de coleções]
  Routes --> Prep[Serviço de preparação]
  Routes --> Annotation[Anotação e exportação]
  Search --> Adapters[Conectores externos]
  Adapters --> Normalization[Modelo comum / proveniência]
  Collections --> Repo[Repositórios de persistência]
  Prep --> Repo
  Prep --> Files[Armazenamento privado e limites]
  Annotation --> Repo
  Annotation --> Files
```

## Responsabilidades

- Rotas: schemas, erros HTTP, limites e identificação da sessão; sem regras científicas no controlador.
- Conectores: protocolo, paginação, timeout e tradução específica; não decidem operações de preparação.
- Pesquisa: coordenação, cache, deduplicação e aviso de resultados parciais.
- Coleções: seleção e isolamento; não descarrega ficheiros automaticamente.
- Preparação: importação, perfil e pipeline reproduzível; original imutável.
- Anotação/exportação: dicionário, rótulos, relatório e validação da descrição Croissant.
- Persistência: transações e restrições; metadados externos guardados com origem/data.

## Falhas e fronteiras

O backend deve impor timeout e tentativas limitadas; o frontend mostra a fonte que falhou. Cada fonte mantém a sua paginação até existir uma estratégia federada comprovada. Um erro não é uma pesquisa sem resultados. Ficheiros nunca ficam numa pasta pública. A API e os serviços externos são fronteiras de confiança; URLs recebidas não podem ser descarregadas sem validação.

Nesta etapa os componentes representam o desenho alvo, não funcionalidades já implementadas. O README distingue o que está executável do planeamento.
