# Issue 87 — Integração final

Objetivo: levar à branch principal as melhorias das issues 69, 71, 73, 74, 77, 78, 79, 80 e 85, preservando commits e branches de cada trabalho.

Os PRs estão encadeados. A integração faz-se das branches mais recentes para as anteriores, até o PR 70 reunir a árvore final. A árvore completa passa pelos três grupos do CI antes de chegar a main; depois verifica-se também o CI do push em main. Isto incorpora as correções descendentes e evita aprovar versões antigas apenas com base em testes de outra versão.

A revisão dos logs identificou uma falha de contraste no indicador Serviço disponível: #61726b sobre #eaeeea tem contraste insuficiente. O texto passa para #4c5f54, com mais margem sobre os fundos do cabeçalho. As verificações de acessibilidade existentes cobrem o cabeçalho e o formulário de preparação.

As issues implementadas passam a Em Produção após a integração e validação de main. Neste projeto, o estado indica versão integrada para demonstração local em Docker, não publicação na Internet. As tarefas que dependem de ensaio com colegas ou entrega ao docente conservam essas pendências.

Branch: `issue/87-integracao-main`.
