# Contratos da API e sequências

Os endpoints abaixo são o contrato alvo. A documentação OpenAPI executável em `/docs` mostra apenas endpoints já implementados. Alterações ao contrato devem atualizar este documento e os tipos do frontend.

| Método / caminho | Entrada | Resposta |
| --- | --- | --- |
| GET /api/health | — | Estado do processo e versão. Não implica disponibilidade das APIs externas. |
| GET /api/ready | — | 200 quando PostgreSQL responde; 503 quando não está pronto. |
| GET /api/datasets | q, fonte, filtros, cursor/página, page_size | Resultados, paginação por fonte, avisos e completude. |
| GET /api/datasets/{id} | UUID local guardado numa coleção da sessão | Metadados normalizados, referências, distribuições e campos ausentes. |
| GET /api/datasets/{id}/relations | UUID guardado / sessão | Relações declaradas, tipo, destino, proveniência e avisos; sem paginação adicional. |
| GET /api/repositories | pesquisa / página | Repositórios re3data; capacidades limitadas à API verificada. |
| POST /api/collections | nome | Coleção da sessão, 201. |
| GET /api/collections | sessão | Coleções visíveis à sessão. |
| PATCH /api/collections/{id} | nome | Coleção atualizada. |
| DELETE /api/collections/{id} | sessão | 204. |
| GET /api/collections/{id} | sessão | Coleção com snapshots dos datasets. |
| POST /api/collections/{id}/items | source, external_id | Seleção idempotente; sem duplicados. |
| DELETE /api/collections/{id}/items/{dataset_id} | sessão | 204. |
| POST /api/preparations | corpo CSV limitado; name, separator, rights_confirmed, license opcional | 201 com ID, estado, perfil e proveniência; 413/422 para entradas inválidas. |
| POST /api/preparations/zenodo | record_id, filename, separator, rights_confirmed | 201; apenas distribuição pública e endpoint Zenodo validado. |
| GET /api/preparations | sessão | Lista de resumos, incluindo registos expirados. |
| GET /api/preparations/{id} | sessão | Perfil/proveniência; estado expirado quando aplicável. |
| GET /api/preparations/{id}/original | sessão | Original sem transformação; 410 após expiração. |
| DELETE /api/preparations/{id} | sessão | 204, remove registo e conteúdo. |
| POST /api/preparations/{id}/run | operações, tarefa, alvo, proporções, semente | Resultado ou estado consultável se execução assíncrona for necessária. |
| PUT /api/datasets/{id}/annotation | dicionário, classes, autoria, origem | Anotação versionada e isolada. |
| GET /api/preparations/{id}/export | sessão | Pacote autorizado, ou 410 se os ficheiros expiraram. |

## Schemas e erros

Implementado na issue #19: CRUD de coleções e itens, com cookie de sessão anónima HttpOnly/SameSite Strict, expiração de 30 dias verificada no servidor e cabeçalho `X-ADS-Request: 1` nas escritas. A seleção recebe `{source, external_id}` e o backend consulta o conector; não recebe metadados livres do cliente. `GET /api/collections/{id}` inclui `items` e `metadata_scope`; a ficha guardada é um snapshot e não uma consulta atual. Leituras sem cookie devolvem lista vazia ou 404, sem criar sessão. Limites: 50 coleções por sessão e 100 datasets por coleção. Ver [seleção e sessões](../issues/19-colecoes-selecao.md).


Implementados na issue #16: parâmetros de pesquisa `subject`, `access` (`open`, `closed`, `restricted`, `embargoed`), `license`, `format` (`csv`, `tsv`, `json`, `parquet`, `xlsx`) e `sort` (`relevance`, `newest`, `oldest`). Licença específica/formato exigem `source=zenodo`; combinações incompatíveis recebem 422 antes de consultar a fonte. Os critérios entram na chave da cache e são enviados às fontes antes da paginação. A ficha da issue #17 consulta os endpoints por fonte usando os IDs preservados; não depende de um UUID local persistido. A issue #19 implementa `/api/datasets/{id}` para snapshots guardados numa coleção da sessão, com UUID local e verificação de acesso.

Implementados nas issues #13–#15: `GET /api/repositories` e `/api/repositories/{id}` consultam o catálogo re3data; `GET /api/datasets?q=...&page=1&page_size=12&source=all` consulta OpenAIRE e Zenodo em paralelo. `page_size` é por fonte, até 50; total e precisão são fornecidos por fonte, sem total global. A resposta inclui `sources`, erros parciais, `complete`, `returned_count`, metadados agregados e referências originais. Se todas as fontes falharem, devolve 503 `ALL_SOURCES_UNAVAILABLE`. Cache de cinco minutos e limite de 128 entradas/consultas em curso por processo; catálogo tem cache de uma hora. Ver [decisões de agregação](../issues/14-agregacao-datasets.md).

Implementados nas issues #11 e #12: `GET /api/sources/{openaire|zenodo}/datasets?q=...&page=1&page_size=20` e `GET /api/sources/{openaire|zenodo}/datasets/{identifier}`. São consultas independentes por fonte, sem deduplicação ou persistência. `SourcePage` contém total declarado pela fonte, página e `has_next`; `SourceDataset` conserva metadados e `raw`. Não representam ainda o contrato federado `/api/datasets`. Pesquisa por offset limitada a 10 000 resultados; para OpenAIRE usar identificador Graph, para Zenodo um inteiro positivo.

Dataset: `id`, `title`, `description`, `doi`, `version`, `authors[]`, `subjects[]`, `license`, `access`, `sources[]`, `distributions[]`. Campos desconhecidos são `null`/listas vazias conforme schema e não strings que se confundam com valores reais. A interface traduz ausência para texto legível.

Erro: `code`, `message`, `request_id` e detalhes seguros opcionais. Validação usa 422; tamanho 413; sem autorização 401/403; recurso invisível/inexistente 404; limite de fonte 429 ou aviso parcial; erro externo 502/503. Não devolver stack traces, tokens nem caminhos internos. Paginação não pode anunciar um total global exato enquanto a agregação não o consegue provar.

```mermaid
sequenceDiagram
  actor U as Utilizador
  participant UI as Interface
  participant API as API
  participant S as Pesquisa
  participant O as OpenAIRE
  participant Z as Zenodo
  U->>UI: Tema e filtros
  UI->>API: GET /api/datasets
  API->>S: Validar e pesquisar
  par Fonte OpenAIRE
    S->>O: Consulta paginada
    O-->>S: Resultados ou falha
  and Fonte Zenodo
    S->>Z: Consulta paginada
    Z-->>S: Resultados ou falha
  end
  S-->>API: Modelo comum, proveniência e avisos
  API-->>UI: Resultado completo/parcial
```

```mermaid
sequenceDiagram
  actor U as Utilizador
  participant UI as Interface
  participant API as API
  participant P as Preparação
  participant F as Ficheiros privados
  U->>UI: Importar CSV
  UI->>API: Upload limitado
  API->>P: Validar ficheiro e sessão
  P->>F: Preservar original
  P-->>UI: Perfil
  U->>UI: Configurar operações e divisão
  UI->>API: Executar
  API->>P: Aplicar pipeline
  P->>P: Dividir e ajustar parâmetros só no treino
  P->>F: Guardar partições e documentação
  U->>UI: Exportar
  UI->>API: Pedido autorizado
  API-->>UI: Pacote validado
```

Comparação usa a seleção persistente e as mesmas fichas normalizadas, sem uma segunda cópia divergente dos metadados. O frontend não mantém segredos de serviços externos.

## Limpeza — implementada na issue #23

`POST /api/preparations/{id}/cleaning/preview` recebe `columns`, `drop_duplicates`, `missing_policy` (`keep`, `drop`, `constant`) e `constant`. Devolve plano, relatório, SHA-256 do original e revisão da limpeza, sem guardar alterações.

`POST /api/preparations/{id}/cleaning/confirm` recebe `plan`, `expected_sha256` do resultado e `expected_revision`. Recalcula e verifica o resultado; conflitos de checksum/revisão recebem 409. Uma confirmação sem linhas recebe 422. Propriedade e validade são verificadas, e originais nunca são substituídos. Parâmetros, ordem e índices das linhas de origem ficam associados à preparação.
