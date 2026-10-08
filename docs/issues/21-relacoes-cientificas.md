# Issue #21 — Relações científicas

A ficha apresenta as relações declaradas pelo Zenodo, incluindo tipo, identificador de destino, esquema, tipo de recurso e proveniência. São conservados o sentido e o código original da relação. A interface traduz tipos conhecidos, como `isDerivedFrom`, sem criar a relação inversa ou ligar recursos por semelhança textual.

## Fontes e contrato

`metadata.related_identifiers` do Zenodo contém relações explícitas, conforme a [documentação de metadados](https://developers.zenodo.org/). O campo `links` do OpenAIRE não é usado como evidência de relações entre produtos científicos: a [documentação dos campos](https://graph.openaire.eu/docs/apis/graph-api-v4/research-products/select/) descreve ligações a projetos. Os valores originais continuam no payload conservado. A interface informa que esta integração OpenAIRE não disponibiliza relações entre recursos; não afirma que o dataset não tem relações. A integração ScholeXplorer não está implementada nesta etapa.

`GET /api/datasets/{uuid}/relations` consulta as relações dos metadados guardados, com o mesmo controlo de propriedade da ficha. Devolve proveniência, fontes sem suporte e avisos de metadados inválidos. Metadados malformados não são confundidos com ausência comprovada de relações.

## Destinos externos

URLs HTTP/HTTPS e DOI sintaticamente válidos podem ser seguidos numa nova janela. Outros identificadores ficam visíveis para consulta manual. Protocolos executáveis são rejeitados. A interface avisa que o destino externo pode não estar disponível e não foi validado como parte de cada consulta. Não promete resolver todos os identificadores ou autenticar o conteúdo do destino.

## Evidência

O registo real `23077368` declara três relações: `isIdenticalTo` para a versão original em publicdata.au, `isVersionOf` para a série do dataset e `isDerivedFrom` para a página do catálogo de dados de Victoria. A visita guiada apresenta as três e segue a primeira até ao recurso externo.

Testes do backend verificam a direção, a conservação de identificadores desconhecidos, a ausência de relações inventadas a partir de projetos OpenAIRE, metadados inválidos e isolamento do endpoint por sessão. Testes desktop/mobile verificam DOI, destino não resolvido, protocolo perigoso, proveniência e distinção entre ausência e integração sem suporte.

Ver [visita guiada das relações](../visita-relacoes.md). Branch: `issue/21-relacoes-cientificas`.
