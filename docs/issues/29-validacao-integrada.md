# Issue #29 — Validação integrada

O novo percurso executa pela interface importação, perfil, pré-visualização/confirmação da limpeza, divisão, anotação e descarga do ZIP. Verifica o original, contagens 21/4/5 num CSV sintético de 30 linhas, recuperação após reload e acessibilidade dos formulários preenchidos. Passou em desktop e mobile.

A regressão completa passou: 101 testes da API/persistência, cinco testes unitários frontend e 52 percursos Playwright. Formatação, tipos e build também passaram. Os testes isolados cobrem grupos/classes/tempo, aprendizagem apenas no treino, versões antigas e privacidade.

A matriz de rastreabilidade liga RF01–RF12 e RQ01–RQ08 aos testes, visitas reais e limites. Os dados reais do Zenodo foram preparados e reproduzidos; a pesquisa real consulta OpenAIRE/Zenodo e o catálogo re3data tem captura própria. CI usa fixtures, sem depender de serviços externos.

[Mapa de evidências](../rastreabilidade.md). A validação com um colega continua pendente na issue 18, conforme resposta do grupo; não é apresentada como um teste já executado.
