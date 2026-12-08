# Domínio e persistência implementados

```mermaid
erDiagram
 DATASET ||--o{ SOURCE_REFERENCE : tem
 REPOSITORY o|--o{ SOURCE_REFERENCE : referencia
 DATASET ||--o{ DISTRIBUTION : disponibiliza
 DATASET ||--o{ RELATION : origem
 DATASET ||--o{ COLLECTION_ITEM : selecionado
 COLLECTION ||--o{ COLLECTION_ITEM : contem
 COLLECTION o|--o{ PREPARATION : organiza
 DISTRIBUTION o|--o{ PREPARATION : utiliza
 PREPARATION ||--o{ PREPARATION_ASSET : guarda
 PREPARATION ||--o{ PREPARATION_ANNOTATION : documenta
 DATASET ||--o{ ANNOTATION : previsto
```

| Entidade | Utilização atual |
| --- | --- |
| AnonymousSession | Hash do token, criação e expiração. owner_id das coleções/preparações é verificado na aplicação, não uma FK para sessões. |
| Dataset / SourceReference | Identidade local e snapshot da origem com metadados JSONB; referência única por fonte/ID. |
| Collection / CollectionItem | Coleções por sessão; par coleção/dataset único e transações protegidas contra duplicação. |
| Preparation | Estado, prazo, parâmetros, relatórios/proveniência e revisões. CSV/TSV local não exige dataset guardado. |
| PreparationAsset | PK composta preparação/tipo e conteúdo BYTEA: original, limpeza, índices e partições. FK com cascade. |
| PreparationAnnotation | PK preparação/versão, conteúdo JSONB e data; versões imutáveis e origem separada da anotação local. |
| Repository / Distribution / Relation / Annotation | Tabelas do modelo inicial. Nesta versão o catálogo é consultado/cacheado; distribuições e relações são apresentadas a partir dos snapshots, e as anotações do pipeline usam PreparationAnnotation. Estas tabelas não são descritas como fluxos operacionais preenchidos. |

O UUID local identifica um registo; fonte/ID externo identifica a referência. DOI equivalente e mesma versão permitem agregação. Título nunca é identidade; versões e DOIs diferentes não se juntam por semelhança. Comparação conserva campos por fonte e torna conflitos explícitos.

SQLAlchemy define restrições e Alembic regista quatro migrações. JSONB conserva metadados variáveis; BYTEA simplifica confirmação atómica e eliminação dentro dos limites definidos. As relações opcionais coleção/distribuição da preparação não são preenchidas automaticamente pelo fluxo CSV atual. Caminhos legados permanecem nulos e não são expostos ao navegador.

A expiração remove conteúdos e amostras, conservando contagens/operações enquanto a sessão for válida. A remoção da preparação elimina assets e versões de anotação. A limpeza de sessões inválidas remove preparações; coleções expiradas são removidas durante nova admissão. A aplicação local não fornece autenticação, colaboração entre contas ou partilha de cookies.
