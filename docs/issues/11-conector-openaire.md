# Issue #11 — Conector OpenAIRE Graph

O backend consulta a API Graph V3 pública e limita a pesquisa a recursos `dataset`. A pesquisa por fonte está em `GET /api/sources/openaire/datasets?q=climate&page=1&page_size=20`; a ficha usa `/api/sources/openaire/datasets/{identifier}`. Estes endpoints são a base da pesquisa federada da issue #15, ainda não implementada.

São preservados identificador, DOI, versão, autores, temas, licença, acesso, ligações de origem e resposta original. URLs das instâncias são páginas de destino, não downloads prometidos. Os campos `links` são conservados como relações declaradas pela fonte; a navegação das relações será tratada na issue #21.

## Verificação

Em 8 de outubro de 2026, uma consulta anónima real por `climate`, com duas entradas, devolveu HTTP 200 e 126 017 resultados declarados pela fonte. A fixture reduzida conserva dois registos: DOI `10.7910/dvn/xptmgf`, licença `CC 0`, e DOI `10.15493/sarva.24092023`, sem licença declarada. O total é uma observação datada, não um valor fixo da aplicação.

Os testes usam essas respostas e verificam paginação, metadados ausentes, timeout, resposta inválida, 404, 429 e falha externa. Não contactam o serviço em CI. A API não devolve corpo de erro externo nem credenciais.

## Acesso e limites

A pesquisa pública funcionou sem conta. `ADS_OPENAIRE_TOKEN` permite fornecer um token opcional apenas no backend. O cliente tem timeout configurável até 15 segundos, não segue redirecionamentos e não repete pedidos automaticamente. A paginação por offset é limitada a 10 000 resultados; acima disso responde com erro explícito. Cursor e cache ficam para a agregação, sem promessa de percorrer todo o Graph nesta etapa.

Referências: [API Graph](https://graph.openaire.eu/docs/apis/graph-api/), [paginação](https://graph.openaire.eu/docs/apis/graph-api/paging/), [termos de acesso](https://graph.openaire.eu/docs/apis/terms/). Respeitar as quotas atuais, incluindo 429; verificar os termos antes de aumentar tráfego ou publicar o serviço.

Branch: `issue/11-conector-openaire`. A interface de pesquisa será construída nas issues seguintes.
