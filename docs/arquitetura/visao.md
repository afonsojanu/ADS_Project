# Arquitetura implementada

A aplicação é um monólito modular: uma API coordena fontes, coleções e preparação, enquanto a interface apresenta os mesmos contratos. O desenho evita microserviços porque a carga e a operação local não justificam coordenação distribuída.

![Visão de contexto e contentores](arquitetura.svg)

## Contexto

```mermaid
flowchart LR
 U[Estudante ou investigador] --> A[ADS_Project]
 A --> O[OpenAIRE Graph: metadados de datasets]
 A --> Z[Zenodo: metadados e CSV públicos]
 A --> R[re3data: catálogo de repositórios]
```

## Contentores

```mermaid
flowchart LR
 B[Navegador] --> W[React e TypeScript no Nginx]
 W -->|Mesma origem HTTP /api| API[FastAPI e Python]
 API --> DB[(PostgreSQL: metadados JSONB e conteúdos BYTEA)]
 API -->|HTTPS limitado| EXT[OpenAIRE / Zenodo / re3data]
 API --> C[Validador Croissant local e RDFLib]
```

## Componentes e dependências

```mermaid
flowchart TB
 UI[Pesquisa, fichas, coleções e formulários] --> Routes[Rotas FastAPI e schemas Pydantic]
 Routes --> Discovery[Discovery: cache, coordenação e agregação]
 Discovery --> Connectors[Adaptadores OpenAIRE / Zenodo / re3data]
 Routes --> Collections[Coleções e verificação da sessão]
 Routes --> Preparation[Preparação e revisões]
 Preparation --> Pure[Funções puras: perfil, limpeza e divisão]
 Routes --> Annotation[Anotação versionada]
 Routes --> Export[Exportação e validação]
 Export --> Pure
 Collections --> DB[SQLAlchemy e transações PostgreSQL]
 Preparation --> DB
 Annotation --> DB
 Export --> DB
```

Os conectores adaptam protocolos externos ao modelo SourceDataset; Discovery funciona como fachada de pesquisa, preservando origem e falhas parciais. As rotas fazem validação e orquestração transacional. Perfil, limpeza e divisão são funções independentes de HTTP e da base de dados, utilizadas também na reprodução exportada. Não existe uma camada Repository abstrata ou uma fila distribuída: o código usa SQLAlchemy diretamente e duas posições de processamento por processo.

## Fronteiras e falhas

O navegador não recebe tokens externos. A API valida a sessão em cada acesso privado e não considera UUID uma autorização. A pesquisa tem cache limitada e prazo de 15 s por fonte; 429 impõe espera. O download CSV remoto aceita apenas endpoints Zenodo validados, sem redirecionamentos. O SDK recebe ficheiros locais privados e não consulta URLs livres do utilizador.

A importação/limpeza/divisão guardam conteúdo e metadados na mesma transação, com revisões otimistas para impedir confirmação sobre um estado antigo. A exportação copia um snapshot, liberta a transação antes do processamento pesado e verifica novamente proprietário, prazo e revisões antes de responder.
