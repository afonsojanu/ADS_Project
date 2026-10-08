# Issue #18 — Usabilidade e acessibilidade

Os formulários têm campos e legendas alinhados, largura adequada em mobile e tipos/papéis do dicionário em português. O foco visível aplica-se também a select, textarea e summary. Foram corrigidos contrastes insuficientes em textos secundários sem mudar a identidade visual. A página descreve agora as funcionalidades realmente disponíveis.

A ferramenta axe-core verifica a página inicial e os formulários após importar um CSV, com regras WCAG 2 A/AA, 2.1 A/AA e 2.2 AA. O percurso de teclado alcança a pesquisa, autorização, importação e título da anotação através de Tab, Space e Enter. Verifica ainda IDs únicos e ausência de overflow de página. Passou em desktop e mobile. Os 12 percursos existentes de pesquisa e anotação também passaram após as melhorias.

A seleção do ficheiro usa a API de teste do navegador, porque o seletor de ficheiros pertence ao sistema operativo. Os restantes controlos deste percurso usam teclado. A verificação automática não certifica acessibilidade integral; tabelas com largura superior ao ecrã têm deslocação horizontal própria.

## Experiência com um colega — por validar

1. Arrancar a aplicação seguindo o README e abrir http://127.0.0.1:5180.
2. Pesquisar climate, abrir uma ficha e explicar a origem e a licença.
3. Guardar duas opções numa coleção e compará-las.
4. Importar o CSV de demonstração, configurar limpeza/divisão e guardar um dicionário.
5. Descarregar o pacote e indicar onde estão os dados e o relatório.
6. Repetir a navegação principal com teclado; registar onde o foco deixa de ser claro.

Registar duração, dificuldade, erro observado e sugestão concreta. Este ensaio não foi realizado por um colega nesta sessão; não está marcado como concluído. O grupo pode enviar feedback para corrigir problemas antes da apresentação.
