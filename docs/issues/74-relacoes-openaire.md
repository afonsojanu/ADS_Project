# Issue 74 — Relações científicas OpenAIRE

A ficha de um dataset OpenAIRE permite agora consultar relações no ScholeXplorer. Este serviço do ecossistema OpenAIRE complementa os metadados do Graph e as relações já disponibilizadas pelo Zenodo.

Branch: `issue/74-relacoes-openaire`, baseada na correção DCAT da issue 73.

## Visita guiada

1. Abrir uma ficha OpenAIRE na pesquisa ou numa coleção.
2. Na secção Relações científicas, carregar em **Consultar relações no OpenAIRE**.
3. Ver as ligações de entrada e saída, o tipo declarado, identificadores, fornecedor e direção.
4. Abrir uma referência externa ou repetir a consulta. As ligações externas não são descarregadas automaticamente.

A consulta é feita apenas ao carregar no botão. Não altera os metadados guardados nem cria relações por semelhança de títulos. Usa o DOI, ou o identificador OpenAIRE quando o DOI está ausente.

![Consulta real em português](../images/relacoes74/01-relacoes-reais.png)

Exemplo real: o dataset `10.7910/dvn/xptmgf` apresentou uma ligação de saída e uma de entrada para a publicação `10.2139/ssrn.4440111`. Os tipos e fornecedores são conservados, incluindo quando duas direções usam semânticas diferentes. Um artigo e um dataset podem estar relacionados; os destinos não são apresentados como se fossem todos datasets.

![Consulta em inglês](../images/relacoes74/02-relacoes-ingles.png)

## Falhas e limites

São consultadas as primeiras páginas das duas direções. O número apresentado e o total indexado aparecem separadamente. Uma direção indisponível conserva a outra e não é confundida com ausência. Registos inválidos ou páginas incompletas têm aviso. Só uma consulta completa e vazia nas duas direções permite apresentar ausência de relações indexadas.

Os resultados têm cache local durante 20 minutos; respostas com uma direção indisponível durante 60 segundos. Pedidos simultâneos ao mesmo identificador partilham a consulta. A cache tem limite de 256 identificadores. São admitidos até oito pedidos pendentes, com espera máxima de três segundos pela consulta; respostas HTTP 429 ativam uma pausa global segundo Retry-After. Cada ligação é verificada contra todos os identificadores do lado consultado, para não atribuir relações de outro recurso. A consulta não exige conta nova e continua sujeita aos limites e disponibilidade do serviço.

![Consulta no telemóvel](../images/relacoes74/03-mobile.png)

## Validação

Oito testes do conector verificam direção, resultados parciais, cache partilhada, isolamento das cópias, erros, resposta vazia e dados inválidos. Oito percursos de relações passaram em computador e telemóvel, incluindo mudança de língua, falha, repetição e preservação de resultados. O percurso completo de preparação/exportação passou nas duas dimensões com a correção DCAT. O conjunto dirigido de testes backend teve 28 aprovações e um teste PostgreSQL ignorado por falta de base de teste nesta execução.

As capturas usam respostas reais, sem simulação da rede. `docs/images/relacoes74/verificacao.json` regista as duas ligações e cinco larguras entre 320 e 1440 píxeis sem overflow da página.

Referências: [ScholeXplorer V3](https://graph.openaire.eu/docs/apis/scholexplorer/v3/version/), [parâmetros](https://graph.openaire.eu/docs/apis/scholexplorer/v3/query_params/) e [esquema Scholix](https://graph.openaire.eu/docs/apis/scholexplorer/v3/response_schema/).

A preparação continua limitada a CSV. Esta melhoria não cria um editor de relações próprias nem treina modelos; reforça a consulta de relações científicas reais pedida no enunciado.

## Apresentação das relações

Os recursos são apresentados em cartões agrupados pelo significado da relação. Uma frase explica a ligação; DOI, direção, fornecedor e códigos originais ficam em Detalhes da relação. As relações de entrada invertem a perspetiva do texto sem alterar a semântica original. Oito testes de relações passaram após a alteração, incluindo abertura dos detalhes.
