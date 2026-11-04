# Issue 91 — Histórico de pesquisas nas coleções

Cada pesquisa guardada conserva os critérios aplicados pelo servidor, data, página e tamanho de página, estado das fontes e índice ordenado de referências (identificadores, DOI, versão, título e origem). Não guarda nem descarrega ficheiros dos datasets. O histórico é separado da seleção de datasets já existente.

A resposta da pesquisa inclui um recibo autenticado por HMAC, válido durante uma hora e apenas enquanto a instância da API não reiniciar. O cliente envia esse recibo ao guardar: não pode substituir filtros ou referências dentro dele. A assinatura atesta a resposta da nossa API, não a autenticidade científica dos metadados externos. A cache normal e a data de recolha de cada fonte permanecem explícitas. Um índice acima de 64 KiB não recebe recibo; não é truncado silenciosamente.

Os registos são imutáveis, associados à coleção e acessíveis apenas pela respetiva sessão. A mesma resposta guardada duas vezes na mesma coleção é idempotente. Há limites de 30 pesquisas por coleção, 100 por sessão e 5000 globais, com listagem de dez registos por página. Excluir uma coleção ou expirar a sessão remove o histórico associado; exportar JSON permite conservar o índice fora da aplicação.

A interface distingue índice guardado de pesquisa repetida. Repetir faz uma consulta nova com os critérios e a página anteriores; resultados podem mudar. Guardar uma nova execução é uma ação explícita. Não se restaura a última pesquisa ao recarregar o site.

Branch: `issue/91-historico-pesquisas`. A validação integrada, capturas e preparação assistida são documentadas na entrega conjunta.

[Visita conjunta com capturas e passos de utilização](../visita-investigacao.md). A assinatura identifica a resposta da nossa API, sem certificar a fonte científica. A pesquisa simultânea das duas fontes mantém o comportamento anterior.
