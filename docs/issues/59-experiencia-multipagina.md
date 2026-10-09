# Issue 59 — Interface por páginas e globo animado

O projeto tinha todas as ferramentas na mesma landing page. A alteração separa a apresentação do trabalho: início, pesquisa, coleções, preparação, repositórios e informação do projeto têm páginas próprias.

## Navegação

- Endereços diretos para cada área, com recarregamento suportado pelo Nginx.
- Menu com página atual identificada; no telemóvel abre num painel que não desloca o conteúdo.
- Resultados, fichas e rascunhos conservam-se ao navegar; Voltar/Avançar recuperam o estado e a posição de leitura.
- A escolha de um CSV Zenodo abre a preparação sem perder o ficheiro escolhido.
- O foco acompanha o título da página; Escape fecha o menu e devolve o foco ao botão.
- Links antigos por âncora são encaminhados para a página correspondente. URLs desconhecidos mostram uma página de orientação.

## Experiência visual

O início combina uma apresentação mais focada, um globo com projeção de pontos, ligações e partículas animadas, cartões interativos e uma apresentação das três etapas. O globo é uma ilustração do ecossistema: não representa atividade real dos repositórios ou a localização dos datasets. Os contornos são estilizados, sem dependência de um serviço cartográfico.

O botão de pausa suspende o canvas e as animações CSS. Movimento reduzido impede animação contínua. Fora da área visível, ou ao sair do início, o ciclo de desenho é interrompido. As ferramentas têm cabeçalho próprio e a preparação dispõe de uma barra de etapas.

## Verificação

Passaram 60 testes de navegador em desktop e telemóvel, incluindo a preparação completa e a exportação. Cinco testes frontend e a compilação TypeScript/Vite passaram. Foram acrescentados percursos que atravessam páginas, verificam a preservação de rascunhos, o histórico, o foco e a abertura de CSV a partir de uma ficha. A análise automática de acessibilidade cobre o início, páginas informativas e formulários preenchidos; não equivale a certificação ou ensaio por um colega.

A visita guiada inclui screenshots reais e a verificação do layout em cinco larguras. Os scripts anteriores foram adaptados aos novos endereços; não foi repetida a recolha de todas as evidências históricas.

## Limites

O trabalho ainda não guardado permanece apenas em memória durante a visita. Atualizar ou fechar o separador perde os rascunhos; coleções e preparações guardadas continuam na sessão. Mantém-se a necessidade de ensaio por um colega registada nas issues 18, 31 e 32.

Branch: `issue/59-experiencia-multipagina`. A primeira entrega continua preservada na tag `v1.0.0`, e a melhoria anterior do mapa está na branch da issue 57.

[Visita guiada](../visita-experiencia.md) · [Decisão de arquitetura](../arquitetura/decisoes.md)
