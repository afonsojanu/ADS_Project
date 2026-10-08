# Visita guiada — OpenAIRE e Zenodo

Esta etapa acrescenta leitura real de datasets ao backend. A página inicial mantém o percurso previsto; o formulário de pesquisa e as fichas visuais serão implementados nas próximas issues. As capturas seguintes mostram a API local, sem dados inventados nem respostas simuladas.

## 1. Consultar os endpoints disponíveis

No ambiente de desenvolvimento, abrir `/docs` na porta da API. O grupo Fontes apresenta pesquisa e ficha dos dois serviços. Usar “Try it out” para preencher os parâmetros e “Execute” para consultar. Em Docker, os endpoints `/api/sources/...` estão acessíveis em `http://localhost:5180`; a documentação `/docs` usa o servidor de desenvolvimento descrito no README.

![Documentação OpenAPI com os endpoints das fontes](images/conectores/01-api-fontes.png)

## 2. Pesquisar no OpenAIRE

Abrir `http://localhost:5180/api/sources/openaire/datasets?q=climate&page=1&page_size=2`. O resultado identifica a fonte, página, total declarado e possibilidade de avançar. Cada entrada conserva os metadados normalizados e a resposta original em `raw`. O DOI permite voltar à origem; páginas de destino não são tratadas como ficheiros de download.

Para a ficha capturada, usar `/api/sources/openaire/datasets/doi_________::49947e5d1a303ddc1a24a0284b4eb671`.

![Ficha real OpenAIRE com identificador, DOI e metadados](images/conectores/02-openaire-ficha.png)

## 3. Consultar ficheiros no Zenodo

Abrir `http://localhost:5180/api/sources/zenodo/datasets?q=climate&page=1&page_size=2`, depois `/api/sources/zenodo/datasets/23077368`. A ficha tem versão `2025-10-31`, licença `cc-by-4.0` e seis distribuições declaradas. O CSV ainda não é importado ou preparado; esses passos têm issues próprias.

![Ficha real Zenodo com versão, licença e distribuições](images/conectores/02-zenodo-ficha.png)

## 4. Interpretar acesso e falhas

Licença ausente permanece `null`. Acesso restrito não recebe URL de download normalizada. Uma falha externa produz código, fonte e identificador de pedido, sem conteúdo interno do erro. A paginação termina na janela suportada de 10 000 resultados; totais com `total_relation=gte` são limites inferiores, não contagens exatas.

## Evidências e reprodução

As fixtures dos testes são respostas reais reduzidas, capturadas a 8 de outubro de 2026. Testes automatizados cobrem mapeamento, campos ausentes, restrições, paginação, limites, timeout e erros. Consultar os registos das [issues #11](issues/11-conector-openaire.md) e [#12](issues/12-conector-zenodo.md).

Para reproduzir capturas com a API local na porta 8011: `node frontend/scripts/capture-connectors.mjs`. Pode definir `ADS_API_URL` para outra porta. O script faz consultas reais, sujeitas às quotas externas, e guarda data e contexto em `docs/images/conectores/capturas.json`. Não repetir desnecessariamente.
