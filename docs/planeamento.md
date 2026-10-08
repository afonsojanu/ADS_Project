# Trabalho do grupo

## Kanban

[Quadro](https://github.com/users/afonsojanu/projects/1): **Pronto → Em desenvolvimento → Em Revisão → Em Produção**.

Pronto significa que a tarefa foi definida; confirmar dependências antes de começar. Em desenvolvimento significa trabalho em curso numa branch própria. Em Revisão exige código/documento consultável e verificações registadas. Em Produção significa aceite e integrado; para software, também disponível na versão de demonstração. Não usar o último estado apenas porque um commit existe.

Não há responsáveis nem datas inventados. O grupo deve preenchê-los quando decidir a distribuição e os prazos. P0 identifica o percurso essencial; P1 completa qualidade e organização. Ambos fazem parte da entrega.

## Branches e recuperação

- Uma branch por issue: `issue/NN-descricao`, criada a partir da versão integrada mais recente.
- Commits pequenos com referência à issue. Preservar branches no remoto depois da integração.
- Pull Requests com objetivo, critérios cobertos, verificação e limitações. Revisão por colega antes de integrar trabalho funcional.
- Preferir integração com merge commit para conservar a etapa. Não reescrever histórico partilhado nem fazer push forçado.
- Consultar uma etapa: `git switch issue/08-ambiente-local`.
- Desfazer uma alteração integrada: identificar o commit com `git log --oneline --graph` e usar `git revert`; num merge, identificar primeiro o pai principal e rever o resultado. Não usar `reset --hard` no histórico partilhado.

## Entregas

1. Requisitos e desenho (#1–#7): decisões registadas, diagramas e contratos.
2. Ambiente (#8–#10): arranque local, persistência e CI reproduzíveis.
3. Descoberta (#11–#18): APIs reais, pesquisa, filtros e fichas.
4. Seleção (#19–#21): coleções, comparação e relações verificáveis.
5. Preparação e normas (#22–#26): dados, anotação e pacote exportável.
6. Qualidade e entrega (#27–#32): falhas, segurança, demonstração e relatório.

A numeração não substitui dependências. A revisão de usabilidade (#18), por exemplo, precisa das páginas posteriores. Limitar trabalho em curso a uma tarefa principal por membro; usar uma segunda apenas quando a primeira depende de outra pessoa.

## Conclusão de uma tarefa

Critérios de aceitação cumpridos, verificações adequadas realizadas, contratos/documentação atualizados e nenhum segredo versionado. Registar o que ainda falta. Issues com confirmação externa pendente não são fechadas como se a confirmação existisse.
