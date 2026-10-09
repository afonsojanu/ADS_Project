# Issue 57 — Página inicial e mapa animado

A rede da página inicial era uma ilustração estática. Agora apresenta fluxos em movimento entre as etapas, pontos em órbita, cartões com flutuação suave e um pequeno gráfico animado. O objetivo é dar vida ao percurso dos dados sem desviar a atenção da pesquisa.

## O que mudou

- Novo componente `DatasetMap`, com SVG e animações CSS, sem dependências adicionais.
- Atalhos «Descobrir», «Comparar» e «Preparar» para pesquisa, coleções e preparação.
- Botão «Pausar»/«Retomar» acessível por teclado; os atalhos param de flutuar quando recebem foco ou o rato.
- A preferência de movimento reduzido desativa as animações, inclusive quando muda durante a utilização.
- O mapa suspende as animações quando sai da área visível.
- Layout adaptado a ecrãs pequenos, com cartões simplificados e navegação que passa para outra linha quando necessário.
- Sombra e movimento discreto no botão principal ao passar o rato.

## Verificação

O frontend compila no Docker e os cinco testes unitários passam. Os 14 testes de navegador da página inicial e acessibilidade passaram em desktop e telemóvel. Incluem pausa e retoma por teclado, o atalho para preparação, movimento reduzido e ausência de cortes/deslocamento horizontal a 320 px. A análise automática de acessibilidade cobre a página inicial e os formulários de preparação; não substitui um ensaio humano.

As screenshots foram obtidas na aplicação local em execução, em 09/10/2026. A visita guiada permite comparar os formatos e experimentar os controlos.

Branch: `issue/57-inicio-animado`. A versão anterior continua preservada na tag `v1.0.0`.

[Visita guiada](../visita-inicio.md)
