# Issue 85 — Pesquisa vazia após recarregamento

A pesquisa usa estado React em memória: não grava termo, filtros ou resultados em localStorage, sessionStorage ou no URL. A navegação interna conserva o estado enquanto a página permanece montada. Um recarregamento completo cria uma pesquisa inicial vazia.

Foi desativado o preenchimento automático do formulário para evitar a recuperação de campos pelo navegador. A cache de respostas do servidor continua a evitar pedidos externos repetidos; não restaura a pesquisa nem a executa automaticamente.

Validação: TypeScript e build Docker aprovados. O teste de navegador efetua uma pesquisa, recarrega a página e verifica termo vazio, fonte inicial, ausência de cartões e ausência de uma segunda consulta automática, em computador e telemóvel. As respostas deste teste são simuladas, para controlar a contagem de pedidos sem depender das fontes externas.

Branch: `issue/85-pesquisa-sem-restauro`, baseada em `issue/80-preparacao-guiada`.
