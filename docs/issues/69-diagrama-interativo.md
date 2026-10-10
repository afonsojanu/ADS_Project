# Issue 69 — Diagrama interativo

A página **Diagrama** ajuda a explicar a aplicação ao grupo e durante a apresentação. Tem duas vistas: o percurso de utilização e a estrutura técnica. Cada bloco abre uma explicação com responsabilidades, limites e uma ligação à área correspondente. Na página normal, o mapa ocupa a largura disponível e o contexto aparece num painel horizontal por baixo; na apresentação, o contexto fica ao lado.

Branch: `issue/69-diagrama-interativo`.

## 1. Mostrar o percurso

Abrir [Diagrama](http://127.0.0.1:5180/diagrama) e selecionar **Como se utiliza**. As oito etapas vão da descoberta à exportação: descobrir, guardar, comparar, inspecionar CSV, limpar, dividir, documentar e exportar. Esta sequência explica uma utilização possível; não indica que uma sessão já concluiu os passos.

![Vista de utilização em computador](../images/diagrama69/01-utilizacao.png)

## 2. Explicar a arquitetura

Mudar para **Como está construída**. Selecionar os componentes para explicar a interface React, o servidor Nginx, a API FastAPI, os conectores, a cache, a preparação CSV, a validação do pacote e o PostgreSQL. Os ficheiros privados são guardados em BYTEA; os parâmetros e a proveniência ficam associados aos registos. O diretório temporário usado pelo validador não é apresentado como armazenamento dos datasets.

OpenAIRE fornece metadados e ligações; Zenodo também expõe relações declaradas e ficheiros CSV públicos para importação. re3data é um catálogo de repositórios. As setas descrevem responsabilidades, não tráfego observado em tempo real.

![Vista técnica em computador](../images/diagrama69/02-arquitetura.png)

## 3. Usar na apresentação

Carregar em **Apresentar** para abrir uma área dedicada. **Percorrer o diagrama**, **Anterior** e **Seguinte** permitem explicar cada passo ao ritmo da pessoa que apresenta. A seleção acompanha o mapa e os detalhes. Escape fecha a apresentação e devolve o foco ao botão de abertura.

O mapa tem um fundo escuro com ligações luminosas, partículas que percorrem as setas continuamente e um destaque suave no bloco selecionado. O movimento é decorativo e não representa pedidos reais.

**Pausar** interrompe as animações; **Animar** retoma. **Automático** percorre as etapas em ciclo, a cada 4,5 segundos. Selecionar um bloco ou usar os controlos manuais interrompe esse percurso. O movimento visual continua enquanto se lê a explicação. Numa aba do navegador em segundo plano, o percurso não avança. A preferência de movimento reduzido deixa as animações desligadas inicialmente; retomar é uma escolha explícita.

O zoom permite ampliar os blocos. **Ajustar mapa** adapta a largura; em computador, a vista abre ajustada. O mapa pode deslocar-se dentro da sua área: arraste o fundo com o rato, use o scroll, ou navegue com o teclado. No telemóvel conserva o gesto de scroll nativo. O ajuste considera largura e altura em computador. **Focar** realça o bloco selecionado, os seus vizinhos e as ligações diretas; os restantes continuam acessíveis e selecionáveis. Os blocos incluem ícones e resumos, e as curvas arredondadas tornam o trajeto das ligações mais fácil de seguir.

**Exportar SVG** descarrega a vista completa, incluindo as legendas das ligações, independentemente do zoom ou da zona visível. O ficheiro é vetorial e pode ser usado nos slides.

![Modo de apresentação](../images/diagrama69/03-apresentacao.png)

## 4. Consultar no telemóvel

Os detalhes passam para baixo do mapa. O mapa mantém blocos legíveis e deslocamento interno; o percurso guiado centra a etapa selecionada. Os separadores suportam setas, Home e End, e os controlos podem ser usados por teclado. A preferência de movimento reduzido deixa as animações desligadas inicialmente.

![Utilização no telemóvel](../images/diagrama69/04-mobile-utilizacao.png)

![Arquitetura no telemóvel](../images/diagrama69/05-mobile-arquitetura.png)

## Verificação

Os dez testes do diagrama passaram em computador e telemóvel, incluindo a análise de acessibilidade. A primeira execução integrada teve 74 aprovações e duas falhas: acessibilidade do painel lateral (corrigida e validada) e uma diferença de três píxeis na reposição de scroll de um teste anterior de navegação, identificada após o regresso pelo histórico. Não foi alterada a tolerância desse teste.

Build Docker e TypeScript; testes de interação das duas vistas, percurso, diálogo, foco, teclado, zoom e conteúdo do SVG; análise automática de acessibilidade nas duas vistas e na apresentação. Capturas reais e verificação de dez combinações de vista/largura entre 320 e 1440 píxeis em `docs/images/diagrama69/verificacao.json`.

A aplicação prepara dados e pacotes; não treina modelos nem publica datasets. O diagrama é uma explicação da implementação, não uma descoberta automática do código. Não foi adicionado um serviço externo nem uma conta. Os ensaios com colegas continuam por realizar.

A API e persistência e a interface/build passaram no CI do PR 70. O job Docker/navegador foi bloqueado pelo limite anónimo de downloads do Docker Hub (HTTP 429), antes de executar os testes; foi pedida uma repetição apenas desse job. A integração fica em revisão até existir confirmação.

Revisão visual: oito testes aprovados em computador e telemóvel após a atualização, incluindo progressão das partículas, pausa, percurso automático e alteração da preferência de movimento. Cinco capturas renovadas e dez layouts verificados sem overflow da página.

Reformulação da composição: mapa com toda a largura, cabeçalho compacto, ferramentas integradas, ícones e resumos nos blocos, painel de contexto horizontal, ligações arredondadas, foco das relações e arrastar o fundo. 22 testes de diagrama/página inicial aprovados (dez do diagrama), incluindo acessibilidade, rato, teclado, movimento e exportação. Formatação e build Docker aprovados; as cinco capturas foram renovadas. A revisão foi limitada a esta página, sem alterar o fluxo da pesquisa ou o comportamento das restantes áreas.
