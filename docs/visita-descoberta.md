# Visita guiada — Descoberta de datasets

Esta etapa corresponde às issues #13, #14 e #15. O catálogo de repositórios e a pesquisa de datasets estão disponíveis na aplicação local em `http://localhost:5180`. As capturas identificadas como reais foram obtidas com consultas às fontes em 8 de outubro de 2026.

## 1. Pesquisar um tema

No menu, escolher “Pesquisar datasets”, escrever `climate` e carregar em “Pesquisar datasets”. Pode consultar OpenAIRE e Zenodo em conjunto ou escolher apenas uma fonte. Os resultados apresentam título, descrição, DOI ou identificador, acesso, licença e ligações aos registos originais.

![Pesquisa real com resultados OpenAIRE e Zenodo](images/descoberta/01-pesquisa-desktop.png)

## 2. Percorrer as páginas

No fim dos resultados, usar “Resultados seguintes”. A página mantém o termo e as fontes submetidos. Cada fonte tem o seu total e limite de continuação; não existe um total global deduplicado. DOIs iguais com versão compatível são unidos dentro da página, conservando as referências originais. Versões e registos sem identidade fiável ficam separados.

![Segunda página de uma pesquisa real](images/descoberta/02-paginacao-real.png)

## 3. Conhecer um repositório

Na secção “Repositórios”, pesquisar `Zenodo` e escolher “Consultar Zenodo”. A ficha apresenta informação do re3data, incluindo descrição, áreas científicas e acesso declarado. As ligações permitem visitar o repositório e conferir a ficha original. Estas condições gerais não substituem as restrições de cada dataset.

![Ficha real do Zenodo consultada através do catálogo re3data](images/descoberta/03-repositorio-real.png)

## 4. Usar no telemóvel

O mesmo formulário, critérios e resultados estão disponíveis em ecrãs pequenos. A captura usa emulação Pixel 7; não é um teste num dispositivo físico. Foi verificada ausência de deslocamento horizontal e foram executados os percursos automatizados nos dois tamanhos.

![Pesquisa real em ecrã móvel emulado](images/descoberta/04-pesquisa-mobile.png)

## 5. Reconhecer uma pesquisa parcial

Se uma fonte falhar, os dados obtidos da outra continuam disponíveis, com aviso. Se todas as fontes falharem, a aplicação apresenta indisponibilidade e permite tentar novamente. Uma falha não é apresentada como “nenhum dataset encontrado”.

A captura seguinte simula timeout do OpenAIRE apenas no navegador e conserva os registos Zenodo da consulta real. Serve para demonstrar o comportamento de erro; não prova uma falha real do serviço.

![Timeout OpenAIRE simulado no navegador com resultados Zenodo conservados](images/descoberta/05-falha-simulada.png)

## Verificações e limites

Testes do backend verificam identidade, versões, conflitos, falhas, cache, expiração e limpeza de consultas canceladas. Os testes de navegador verificam pesquisa, paginação, nova tentativa, catálogo e campos ausentes em computador e telemóvel. As fontes externas são verificadas separadamente; os testes de rotina usam fixtures e respostas controladas.

O índice re3data é cacheado por uma hora; resultados OpenAIRE/Zenodo por cinco minutos. A UI identifica consultas em cache. Esta etapa não entrega ainda filtros avançados, ficha interna, coleções, comparação ou preparação.

Para repetir as capturas: `node frontend/scripts/capture-discovery.mjs`, com a aplicação em execução. O script consulta serviços reais; respeitar quotas e evitar repetições desnecessárias. Datas, origem e simulação estão registadas em `docs/images/descoberta/capturas.json`.

Registos das issues: [#13](issues/13-catalogo-re3data.md), [#14](issues/14-agregacao-datasets.md) e [#15](issues/15-pesquisa-federada.md).
