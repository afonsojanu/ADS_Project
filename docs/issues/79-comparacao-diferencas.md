# Issue 79 — Comparação orientada às diferenças

A comparação prioriza licença, acesso, formato e ficheiros. Os campos com valores diferentes têm uma indicação textual e fundo discreto; Mostrar apenas diferenças conserva sempre a proveniência e remove apenas linhas coincidentes. A comparação verifica conjuntos de valores e, nas fontes partilhadas, verifica também a correspondência fonte–valor. Há uma regressão para licenças trocadas entre duas fontes. Não atribui pontuações nem converte ausência em qualidade.

Branch: `issue/79-comparacao-diferencas`.

Descrições extensas têm leitura progressiva. A tabela mantém cabeçalhos e deslocamento interno, com a primeira coluna fixa para conservar o contexto. A seleção de dois a quatro datasets e o regresso da ficha conservam o comportamento existente.

O teste de comparação verifica o filtro, a recuperação das linhas e valores originais. A visita conjunta contém as capturas e resultados.

## Evidência de revisão

[Visita guiada com capturas, verificações e limites](../visita-ferramentas.md). Capturas reproduzíveis em `frontend/scripts/capture-tools.mjs`; o CSV da preparação é identificado como sintético. A avaliação com um colega permanece pendente.
