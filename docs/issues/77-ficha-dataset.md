# Issue 77 — Ficha de dataset

A ficha apresenta imediatamente o snapshot disponível enquanto atualiza as fontes. Cada fonte conserva os seus valores. A leitura começa no contexto e nas condições de utilização, segue para os ficheiros e relações; DOI, identificadores e checksums ficam acessíveis em detalhes expansíveis. Descrições extensas permitem continuar a leitura.

Branch: `issue/77-ficha-dataset`.

A atualização substitui cada registo quando chega e conserva o snapshot em caso de falha. As ações de importação e acesso à origem continuam sujeitas às condições da fonte, sem inferir licença ou disponibilidade. O foco inicial e o regresso à pesquisa são preservados.

A validação conjunta das quatro melhorias e as capturas serão registadas na visita de ferramentas.

## Evidência de revisão

[Visita guiada com capturas, verificações e limites](../visita-ferramentas.md). Capturas reproduzíveis em `frontend/scripts/capture-tools.mjs`; o CSV da preparação é identificado como sintético. A avaliação com um colega permanece pendente.
