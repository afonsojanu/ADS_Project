# Issue 63 — Explicar o percurso na página O projeto

A secção “Um percurso com contexto” foi substituída por “Da primeira pergunta aos dados preparados”. O novo desenho usa um cabeçalho verde com um diagrama das três fases e uma sequência vertical que distingue a entrada, as decisões e o resultado de cada etapa.

## O que mudou

- Descobrir com origem: pergunta de investigação, pesquisa e consulta dos metadados.
- Escolher com critério: coleções, comparação e relações documentadas.
- Preparar com registo: CSV autorizado, perfil, limpeza, divisão, documentação e exportação.
- Ligações diretas às três áreas de trabalho e destaque dos resultados de cada fase.
- Rodapé sobre origem, licença e proveniência, sem prometer adequação científica automática.
- Classe própria `project-flow`, corrigindo a colisão com a navegação `journey`.
- Layout adaptável, resposta subtil à interação e respeito por movimento reduzido.

A página inicial e o globo mantêm-se. Branch: `issue/63-percurso-projeto`.

## Visita guiada

Na página O projeto, depois das fontes, a nova secção apresenta primeiro a visão do percurso. Cada linha liga a explicação à respetiva área da aplicação; os blocos à direita resumem o que o utilizador leva consigo. No telemóvel, estes resultados passam para baixo da explicação.

![Secção em computador](../images/projeto63/1440.png)

![Secção em telemóvel](../images/projeto63/393.png)

As capturas são da instalação Docker local. O cabeçalho fixo foi ocultado apenas na captura da secção para não tapar o conteúdo.

## Verificação

Build Docker e TypeScript aprovados. Dois testes existentes de navegação e acessibilidade passaram, um em computador e outro em telemóvel. Cinco larguras verificadas: 320, 393, 768, 1024 e 1440 píxeis, sem deslocamento horizontal nem erros JavaScript. Registo: `docs/images/projeto63/verificacao.json`.

A validação automática não substitui a apreciação do grupo. Os ensaios humanos pendentes continuam pendentes. A demonstração é local.
