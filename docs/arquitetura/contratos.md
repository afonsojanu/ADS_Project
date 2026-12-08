# Contratos e sequências implementados

O contrato executável está em /api/openapi.json e a interface interativa em /api/docs. Os caminhos abaixo correspondem à implementação, sem endpoints futuros /run ou anotação livre do dataset.

| Método / caminho | Entrada e comportamento |
| --- | --- |
| GET /api/health, /api/ready | Processo e prontidão PostgreSQL; prontidão não implica APIs externas disponíveis. |
| GET /api/preparation-limits | Upload e retenção configurados, sem criar sessão. |
| GET /api/datasets | q, page, page_size por fonte, source, subject, access, license, format, sort. Resultados e totais por fonte, proveniência, cache, erros e complete. |
| GET /api/sources/{source}/datasets e /{identifier} | Consultas por fonte, IDs externos conservados. |
| GET /api/repositories e /{identifier} | Catálogo/ficha re3data, com limites de capacidades verificados. |
| GET/POST /api/collections | Listar/criar na sessão; criação 201. |
| GET/PATCH/DELETE /api/collections/{id} | Snapshot, renomeação ou eliminação 204. |
| POST /api/collections/{id}/items | source e external_id; consulta a fonte e guarda snapshot. |
| DELETE /api/collections/{id}/items/{dataset_id} | Remove seleção, não elimina datasets de outras coleções. |
| GET /api/datasets/{uuid} e /relations | Snapshot/relações apenas se o dataset está numa coleção da sessão. |
| POST /api/preparations | Corpo CSV/TSV; name, separator, rights_confirmed, license opcional; original preservado e perfil. |
| POST /api/preparations/zenodo | record_id, filename, separator, rights_confirmed; distribuição pública CSV/TSV validada. |
| GET /api/preparations e /{id} | Lista/resumo e perfil/proveniência; expirados conservam metadados. |
| GET /api/preparations/{id}/original | Descarga privada; 410 após prazo. |
| DELETE /api/preparations/{id} | Remove preparação, assets e versões de anotação. |
| POST /api/preparations/{id}/cleaning/preview | Plano de colunas, duplicados e vazios; relatório/hash sem guardar alterações. |
| POST /api/preparations/{id}/cleaning/confirm | plan, expected_sha256 do resultado, expected_revision; recalcula e confirma atomicamente. |
| POST /api/preparations/{id}/split | Alvo/tarefa, método, coluna de unidade, proporções, semente, transformações e revisões esperadas. |
| GET/PUT /api/preparations/{id}/annotations | História e gravação de nova versão com expected_version e content. |
| POST /api/preparations/{id}/export | Revisões limpeza/divisão/anotação esperadas; ZIP validado e sem armazenamento público. |

## Sessão e erros

Leituras privadas verificam o cookie ads_session; sem cookie não criam sessão. Escritas exigem X-ADS-Request: 1. O cookie é HttpOnly/SameSite Strict e Secure em produção; pedidos inválidos tratados podem conservar um cookie recém-criado. Respostas privadas são no-store.

Erros incluem code, message e request_id. Validação não devolve valores de entrada ou segredos. 401 indica sessão inválida/expirada; 404 oculta recursos de outra sessão; 409 indica revisão em conflito; 410 significa conteúdo expirado; 413 tamanho excedido; 422 entrada/tipo incompatível; 429 admissão ou fonte limitada; 503 indisponibilidade ou fila cheia.

Na pesquisa federada, uma fonte que falha aparece em sources com error e as restantes continuam. Se todas falharem, a API devolve 503. Retry-After da fonte controla espera limitada; não há repetição automática. A cache válida é identificada e a cache expirada não mascara falha de atualização.

## Pesquisa

```mermaid
sequenceDiagram
 actor U as Utilizador
 participant UI as React
 participant API as FastAPI / Discovery
 participant O as OpenAIRE
 participant Z as Zenodo
 U->>UI: Tema e filtros
 UI->>API: GET /api/datasets
 par OpenAIRE
  API->>O: Consulta paginada com prazo
  O-->>API: Dados ou erro
 and Zenodo
  API->>Z: Consulta paginada com prazo
  Z-->>API: Dados ou erro
 end
 API->>API: Agregar identidade e conservar proveniência
 API-->>UI: Completo/parcial, totais por fonte e avisos
```

## Preparação e exportação

```mermaid
sequenceDiagram
 actor U as Utilizador
 participant UI as React
 participant API as FastAPI
 participant DB as PostgreSQL
 participant CSV as Funções CSV
 participant SDK as mlcroissant / RDFLib
 U->>UI: CSV e condições de reutilização
 UI->>API: Importar
 API->>CSV: Validar e obter perfil
 API->>DB: Guardar original e proveniência
 U->>UI: Pré-visualizar e confirmar limpeza
 UI->>API: Plano, hash e revisão
 API->>CSV: Recalcular limpeza
 API->>DB: Verificar revisão e guardar derivados
 U->>UI: Dividir e documentar
 UI->>API: Plano e anotação versionada
 API->>CSV: Dividir, ajustar só no treino
 API->>DB: Partições e anotação
 U->>UI: Exportar
 UI->>API: Revisões esperadas
 API->>DB: Copiar snapshot autorizado e libertar transação
 API->>SDK: Validar ficheiros locais e descrição
 API->>DB: Revalidar prazo e revisões
 API-->>UI: ZIP privado validado
```
