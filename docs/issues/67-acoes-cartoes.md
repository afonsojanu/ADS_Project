# Issue 67 — Botão Ver ficha legível

O texto de “Criar uma coleção para guardar este dataset” comprimia o botão vizinho e fazia “Ver ficha” partir em várias linhas. As ações passam a ocupar linhas próprias: botão de consulta com texto numa linha e seta; ação de guardar ou criar coleção por baixo. O botão tem altura mínima de 44 píxeis e o nome acessível continua a identificar o dataset.

![Cartões com resultados reais em computador](../images/cartoes67/1440.png)

![Cartões com resultados reais em telemóvel](../images/cartoes67/393.png)

Verificação: build Docker/TypeScript aprovado; 14 testes existentes da pesquisa aprovados nos dois perfis. Pesquisa real por climate nas fontes da aplicação, sem respostas simuladas: 120 botões verificados em 320, 393, 768, 1024 e 1440 píxeis, todos com o texto numa linha e sem overflow interno. Registo em `docs/images/cartoes67/verificacao.json`.

Branch: `issue/67-acoes-cartoes`. Esta correção não altera a pesquisa nem as operações de guardar. Demonstração local; ensaios humanos anteriores continuam pendentes.
