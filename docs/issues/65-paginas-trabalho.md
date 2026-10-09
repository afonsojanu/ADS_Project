# Issue 65 — Quatro páginas de trabalho com identidade própria

A revisão dá continuidade à linguagem visual do Início e de O projeto, preservando essas duas páginas. Pesquisa, Coleções, Preparação e Repositórios passam a ter pequenas composições visuais próprias, superfícies de trabalho e uma hierarquia adequada à tarefa.

## Pesquisa

A introdução liga a pergunta às fontes. Há sugestões que iniciam uma pesquisa real com a fonte e os filtros escolhidos, mantendo visíveis os critérios aplicados. Os resultados, a proveniência e as ações têm superfícies mais distintas. Continuam explícitos os conflitos, os metadados ausentes e os limites das fontes.

![Pesquisa em computador](../images/trabalho65/1440-pesquisa.png)

## Coleções

As coleções aparecem como cartões selecionáveis com nome, número de datasets e indicação da coleção ativa. O seletor continua disponível. Comparação e datasets precedem as opções de renomear e eliminar; nenhuma eliminação dispensa confirmação. A alteração do nome não altera os dados guardados.

![Coleções em computador](../images/trabalho65/1440-colecoes.png)

![Coleção de demonstração selecionada](../images/trabalho65/colecao-selecionada.png)

## Preparação

A introdução realça original, transformações e pacote. Uma preparação existente tem um acesso direto ao perfil antes do formulário de nova importação. A navegação das etapas fica numa linha horizontal, com indicação da etapa atual; em ecrãs pequenos pode ser deslocada horizontalmente. A barra acompanha o scroll e só atualiza a etapa quando a página está ativa. As secções de trabalho têm painéis próprios, mantendo os limites, confirmações, avisos e controlos existentes.

![Preparação em computador](../images/trabalho65/1440-preparacao.png)

![Perfil de CSV sintético](../images/trabalho65/perfil.png)

## Repositórios

A página explica como explorar o catálogo re3data, distinguindo repositórios de datasets. Os resultados e a ficha têm uma apresentação própria. Ao abrir uma ficha, o foco vai para o título; ao voltar, regressa ao cartão e a lista é reutilizada, conservando a consulta. Uma falha permite repetir o pedido sem perder os critérios. Uma pesquisa nova volta a consultar o catálogo.

![Repositórios em computador](../images/trabalho65/1440-repositorios.png)

## Telemóvel e movimento

As composições adaptam-se à largura disponível, as coleções reorganizam-se em cartões e os painéis mantêm controlos legíveis. As respostas à interação são discretas e respeitam a preferência por movimento reduzido. As ilustrações são decorativas; não representam tráfego, resultados ou estatísticas reais.

![Pesquisa em telemóvel](../images/trabalho65/393-pesquisa.png)

![Preparação em telemóvel](../images/trabalho65/393-preparacao.png)

## Evidências e limites

- Build TypeScript/Vite e Docker aprovados.
- Execução completa inicial: 66 de 68 testes aprovados; os dois restantes identificaram uma diferença na posição do histórico durante o foco de uma ligação. O router passou a conservar a posição no início da interação de ponteiro e os dois cenários passaram depois da correção, sem alterar a expectativa do teste.
- Testes novos de conservação da consulta/foco e repetição após erro do catálogo, nos dois perfis.
- Vinte combinações verificadas: quatro páginas em 320, 393, 768, 1024 e 1440 píxeis, sem deslocamento horizontal nem erros JavaScript.
- Revisão independente das alterações de navegação, coleções, catálogo e preparação.
- Dez capturas reais da aplicação Docker, sem simular respostas. A coleção temporária foi criada e eliminada durante a captura; o CSV é sintético e não representa dados obtidos numa fonte científica.

Branch: `issue/65-paginas-trabalho`. Script reproduzível: `frontend/scripts/capture-workspaces.mjs`. Registo de larguras: `docs/images/trabalho65/verificacao.json`. As verificações finais de integração ficam ligadas na issue e no Pull Request.

A validação com colegas continua por realizar. A aplicação mantém-se numa demonstração local; esta revisão não publica um endereço público.
