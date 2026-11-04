# Issue 92 — Preparação assistida com decisão humana

Implementação de diagnóstico por regras, recomendações explicadas e contextualizadas pela tarefa, aceitação/rejeição/adiamento com notas, decisões versionadas, comparação descritiva antes/depois e exportação do plano sem ficheiros. Base conceptual: Mladenovic, Lindauer e Doerr (2026), secções 4, 5 e 7.2.3. Não é uma implementação integral de AutoML nem de um algoritmo único do survey.

As sugestões não alteram dados. A opção para duplicados pode preencher o formulário de limpeza; o utilizador tem de pré-visualizar e confirmar através do fluxo existente. Cada decisão guarda revisões de limpeza/divisão e hash do original. Revisões antigas são preservadas, mas não apresentadas como decisões sobre os dados atuais. O ZIP contém o histórico de revisões em report.json.

A revisão independente encontrou dois casos corrigidos: uma leitura antiga de decisões não pode sobrepor uma gravação recente, e a expiração dos ficheiros não pode esconder as decisões e a exportação do plano. Ambos estão cobertos pelo teste de navegador; o teste da API confirma que depois da expiração é bloqueado o diagnóstico, mantendo leitura de decisões/plano.

[Estratégia e limites](../estrategia-preparacao.md). [Visita guiada com capturas](../visita-investigacao.md).

Branch: `issue/92-preparacao-assistida`, baseada na branch da issue 91. O registo conjunto distingue validação local, respostas reais das fontes e ensaio com dados sintéticos.
