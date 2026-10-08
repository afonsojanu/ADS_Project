# Visita guiada — primeira etapa do ADS_Project

Esta visita mostra o que existe na versão `534856e`, capturada a 8 de outubro de 2026. Abrange apenas as issues #1–#10: sete documentos em revisão e três issues de infraestrutura concluídas. As restantes funcionalidades ainda não estão implementadas.

## 1. Abrir a aplicação

Com o Docker a funcionar, executar `docker compose up --build -d` na raiz e abrir http://localhost:5180. A página apresenta o projeto e indica se a API e a base de dados estão prontas. O botão “Conhecer as fontes” leva à secção seguinte; ainda não inicia uma pesquisa.

![Página inicial em desktop](images/visita-guiada/01-inicio-desktop.png)

Ligação ao trabalho: [issue #8](issues/08-ambiente-local.md).

## 2. Conhecer as fontes

Os cartões OpenAIRE, Zenodo e re3data têm descrições e ligações aos serviços reais, abertas noutra janela. O re3data é apresentado como catálogo de repositórios. Estes cartões são navegação externa: ainda não consultam nem agregam datasets através das APIs.

![Secção de fontes](images/visita-guiada/02-fontes.png)

## 3. Perceber o percurso previsto

A secção “Um percurso com contexto” mostra Encontrar, Comparar, Relacionar e Preparar. O selo “Em desenvolvimento” e o texto abaixo assinalam que são próximas etapas. Nesta versão não há resultados de pesquisa, coleções, comparação ou exportação para mostrar.

![Percurso previsto, marcado em desenvolvimento](images/visita-guiada/03-percurso-previsto.png)

Ligação ao desenho: [requisitos](issues/02-requisitos.md), [arquitetura](issues/04-arquitetura.md) e [contratos](issues/06-contratos-api.md).

## 4. Abrir no telemóvel

A mesma página adapta a navegação e os cartões a um ecrã estreito. A imagem é uma emulação Pixel 7 no Chromium, não uma fotografia de um dispositivo físico. O estado do serviço continua visível. Os testes de navegador verificaram também que a página não cria scroll horizontal.

![Primeiro ecrã em mobile](images/visita-guiada/04-mobile-primeiro-ecra.png)

[Ver a captura mobile integral](images/visita-guiada/04-inicio-mobile.png).

## 5. Ver o estado indisponível

Esta captura usa a interface real com uma resposta HTTP 503 simulada no navegador para `/api/ready`. A aplicação mostra “Serviço indisponível”. A base de dados não foi desligada e este cenário não valida todos os tipos de falha: documenta o comportamento visível da UI perante essa resposta.

![Interface com resposta de indisponibilidade simulada](images/visita-guiada/05-indisponibilidade-simulada.png)

Ligação aos testes: [issue #10](issues/10-integracao-continua.md).

## 6. Confirmar a API e a base

No mesmo endereço, abrir `/api/ready`. A resposta real capturada foi HTTP 200:

```json
{"status":"ready","version":"0.1.0"}
```

O endpoint faz uma consulta de prontidão a PostgreSQL. `/api/health` confirma apenas que o processo da API responde; são verificações diferentes. Nenhuma destas respostas significa que OpenAIRE ou Zenodo estejam disponíveis, nem certifica funcionalidades futuras.

![Resposta real da API, com zoom de leitura de 200%](images/visita-guiada/06-api-prontidao.png)

A estrutura de dados está em [models.py](../backend/src/ads/models.py), com a [migração inicial](../backend/migrations/versions/0001_initial_schema.py). A [issue #9](issues/09-persistencia.md) explica as restrições e os três testes de persistência.

## 7. Consultar a verificação no GitHub

A [execução de CI de main](https://github.com/afonsojanu/ADS_Project/actions/runs/37833912701) passou nos três jobs. Nela podem ser consultadas as etapas de instalação, migração, testes, build e navegador. Foram executados 9 testes backend, 3 frontend e 8 verificações Playwright. São evidências da base atual, não do percurso completo de descoberta e preparação.

O [Pull Request #33](https://github.com/afonsojanu/ADS_Project/pull/33) conserva a integração da configuração de CI. As branches das dez issues permanecem no repositório. O significado de “Em Produção” aqui é integrado na versão de demonstração local; não existe publicação pública na web.

## 8. Consultar o que foi desenhado antes do código

Os documentos das issues #1–#7 cobrem âmbito, requisitos, planeamento, diagramas, modelo, contratos e decisões. Permanecem em revisão. O enunciado recebido é o único disponível; os documentos não inventam uma grelha de avaliação nem confirmações do docente.

[Índice com registo detalhado das dez issues](issues/README.md).

## Reproduzir as capturas

Na pasta `frontend`, executar `npm ci` e `npx playwright install chromium`. Com a aplicação em execução, usar:

```sh
node frontend/scripts/capture-tour.mjs
```

O comando acima deve ser executado a partir da raiz do repositório. Guarda as imagens em `docs/images/visita-guiada` e a origem das capturas em [capturas.json](images/visita-guiada/capturas.json). Não altera os dados da aplicação. A simulação de 503 existe apenas no contexto de navegador criado pelo script.
