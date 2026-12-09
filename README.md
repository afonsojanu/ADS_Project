# ADS Project

Aplicação para descobrir datasets em repositórios de ciência aberta, comparar os seus metadados e preparar dados para treino de modelos de inteligência artificial. Desenvolvida para a cadeira de **Arquitetura e Desenho de Software**.

Projeto do **RegimeDiurno-Grupo-4** para a unidade curricular lecionada por Vitor Basto Fernandes.

**Código e documentação:** [github.com/afonsojanu/ADS_Project](https://github.com/afonsojanu/ADS_Project). O repositório público permite examinar e executar o projeto localmente; a aplicação não está alojada como serviço público.

A descoberta usa a API OpenAIRE Graph V4 e a API do Zenodo. O catálogo de repositórios usa o re3data, e as relações científicas podem ser consultadas através do OpenAIRE ScholeXplorer. A aplicação prepara dados; não treina modelos.

[Manual de utilização](docs/manual.md) · [Arquitetura](docs/arquitetura/visao.md) · [Guião de apresentação](docs/apresentacao.md) · [Issues](https://github.com/afonsojanu/ADS_Project/issues) · [Kanban](https://github.com/users/afonsojanu/projects/1)

![Resultados de pesquisa com licença, acesso, proveniência e ações de seleção.](docs/images/ferramentas77-80/01-pesquisa.png)

## O que permite fazer

| Área                  | Funcionalidades                                                                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Descoberta            | Pesquisa federada, filtros, ordenação e paginação; índice unificado das páginas carregadas, com registos reunidos por identificador e possíveis correspondências por título assinaladas sem fusão automática. Resultados parciais quando uma fonte falha. Proposta opcional de termos e filtros com o modelo local. |
| Metadados             | Ficha por fonte, descrições, autores, temas, licença, acesso, identificadores e ficheiros disponibilizados.                                                                                                |
| Seleção e comparação  | Coleções com histórico de pesquisas, filtros e índice de referências sem ficheiros; cada referência pode ser candidata, excluída com motivo ou ficar por avaliar. Verificação a pedido de alterações na origem, sem reescrever o registo guardado. Comparação de dois a quatro datasets com diferenças destacadas. Dossiê do estudo exportável e citações BibTeX separadas por fonte. |
| Análise local          | Sugestão de critérios e perguntas para 2–4 referências guardadas; os valores apresentados são lidos pela aplicação nos metadados, sem os reescrever pelo modelo. Opcional e executada localmente. |
| Relações científicas  | Relações declaradas pelo Zenodo e consulta a pedido de ligações de entrada e saída no OpenAIRE ScholeXplorer; mapa navegável das ligações recebidas, com direção e proveniência, além da lista detalhada. |
| Preparação            | A ficha indica se cada ficheiro pode seguir diretamente para preparação e explica os impedimentos. Importação explícita de CSV ou TSV, com fila persistente para ficheiros públicos do Zenodo, contexto da referência guardada, diagnóstico assistido e decisões versionadas; limpeza com pré-visualização e divisão em treino, validação e teste. Para ficheiros maiores, plano de metadados e ferramenta local em disco para validar e dividir os dados sem os enviar ao servidor. |
| Anotação e exportação | Dicionário de dados versionado e pacote ZIP com dados, proveniência, Croissant validado, mapeamento DCAT e script de reprodução.                                                                           |
| Apresentação          | Interface em português e inglês, mapa animado ilustrativo e diagrama interativo com vistas de utilização e arquitetura, apresentação guiada e exportação SVG.                                              |

A [visita das ferramentas](docs/visita-ferramentas.md) mostra a pesquisa, a ficha, a comparação e as seis etapas da preparação com capturas e exemplos para experimentar. O [percurso de investigação](docs/percurso-investigacao.md) explica a triagem entre páginas, a verificação de alterações, a preparação contextualizada e o dossiê.

## Executar localmente com Docker

É necessário Docker com Compose, instalado e em execução. Numa primeira instalação:

```sh
git clone https://github.com/afonsojanu/ADS_Project.git
cd ADS_Project
docker compose up --build -d --wait
```

Se já tiver o repositório, execute apenas o último comando na sua raiz.

Quando os serviços estiverem prontos, abra **[http://127.0.0.1:5180](http://127.0.0.1:5180)**. O endereço só funciona enquanto a aplicação estiver em execução. A instalação padrão fica acessível apenas no próprio computador.

| Endereço                     | Utilização                                                  |
| ---------------------------- | ----------------------------------------------------------- |
| `/`                          | Página inicial                                              |
| `/pesquisa`                  | Descoberta de datasets                                      |
| `/colecoes`                  | Seleção e comparação                                        |
| `/preparacao`                | Importação, perfil, limpeza, divisão, anotação e exportação |
| `/repositorios`              | Catálogo re3data                                            |
| `/sobre`                     | Explicação do projeto                                       |
| `/diagrama`                  | Percurso de utilização e arquitetura                        |
| `/api/docs`                  | Documentação interativa da API                              |
| `/api/openapi.json`          | Contrato OpenAPI                                            |
| `/api/health` e `/api/ready` | Saúde e prontidão dos serviços                              |

Para consultar o estado e os logs:

```sh
docker compose ps
docker compose logs --tail=100
```

### Parar e voltar a iniciar

Na raiz do repositório, para parar o site, a API e a base de dados sem apagar os dados:

```sh
docker compose stop
```

Para voltar a iniciar a versão já construída:

```sh
docker compose up -d --wait
```

Depois de atualizar o código, use novamente `docker compose up --build -d --wait` para reconstruir a aplicação.

### Ativar a assistência local

A comparação de metadados funciona sem IA. Para ativar a leitura assistida no Mac, instale o [Ollama](https://ollama.com/download), inicie o serviço e descarregue o modelo configurado:

```sh
ollama serve
# Noutro terminal:
ollama pull qwen3:4b-instruct
docker compose up --build -d --wait
```

Na vista **Pesquisar**, expanda **Assistência local**, descreva o objetivo e peça uma sugestão. Reveja os termos e filtros, aplique-os ao formulário e só depois escolha **Pesquisar datasets**. A sugestão não consulta as fontes nem cria resultados. Na vista **Coleções → Comparar**, selecione entre dois e quatro registos, indique o objetivo do estudo e escolha **Analisar seleção**. O backend fala com o serviço local através de `host.docker.internal`. `ADS_OLLAMA_BASE_URL` e `ADS_OLLAMA_MODEL` podem ser alterados em `.env`; deixe `ADS_OLLAMA_BASE_URL` vazio para desativar a função. Não é necessária uma conta de API de IA. O modelo não é incluído na imagem Docker nem arrancado automaticamente com a aplicação. Num computador diferente, instale o Ollama e descarregue o modelo antes da demonstração.

A resposta não é guardada: ao recarregar ou alterar a seleção, execute uma nova análise. Na pesquisa assistida, só o objetivo escrito é enviado ao Ollama local. Na comparação, são enviados o objetivo e campos resumidos dos metadados guardados; os ficheiros não são descarregados. O modelo escolhe critérios e propõe perguntas; a aplicação obtém os valores apresentados diretamente dos registos guardados e assinala campos ausentes ou divergentes. Há um limite conjunto de seis pedidos ao modelo por sessão/conta em 15 minutos. A sugestão não verifica qualidade, adequação científica ou direitos de reutilização. Confirme sempre os registos originais.

Se o índice atual do re3data estiver indisponível, a pesquisa de repositórios tenta o índice anterior e identifica essa origem na interface. Se ambos falharem depois de uma consulta bem-sucedida, o último índice desta instância pode ser apresentado como temporário. A ficha de cada repositório continua a ser consultada na API atual.

Os dados persistem no volume PostgreSQL. `docker compose down` remove os contentores e a rede, conservando o volume; **`docker compose down -v` apaga também o volume e os dados**. Parar os serviços não prolonga os prazos de retenção dos ficheiros. Consulte [operação e backup](docs/operacao-local.md) para cópia e recuperação.

### Configuração

Os valores padrão permitem a demonstração local sem criar contas nas fontes externas. O exemplo da raiz está em [.env.example](.env.example); pode copiá-lo para `.env` antes do primeiro arranque.

| Variável                | Valor padrão / finalidade                                                            |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `ADS_WEB_PORT`          | `5180`: porta local da interface.                                                    |
| `ADS_POSTGRES_PASSWORD` | `ads_local`: palavra-passe de desenvolvimento da base.                               |
| `ADS_OPENAIRE_TOKEN`    | Opcional: token para pedidos autenticados ao OpenAIRE, sujeito às quotas do serviço. |

Não colocar tokens no frontend nem em commits. Alterar a palavra-passe no ficheiro não altera automaticamente uma base já criada; ver [operação local](docs/operacao-local.md). Uma publicação na Internet requer configuração própria de HTTPS, credenciais e controlo de acesso; o Compose fornecido destina-se à execução local.

## Como usar na demonstração

1. Pesquisar um tema e abrir a ficha de um dataset, verificando a fonte, a licença e os ficheiros.
2. Guardar dois datasets numa coleção e comparar os seus metadados. Ativar **Mostrar apenas diferenças**.
3. Consultar as relações científicas disponíveis, distinguindo a direção e a proveniência das ligações.
4. Importar um CSV autorizado, rever o perfil e confirmar a limpeza antes da divisão.
5. Configurar a divisão, documentar os campos e as limitações, guardar a anotação e exportar o pacote validado.
6. Usar a página **Diagrama** para explicar o percurso e a arquitetura.

O [guião de apresentação](docs/apresentacao.md) detalha o percurso e inclui uma alternativa com CSV local para indisponibilidade das APIs.

As páginas conservam resultados e rascunhos durante a navegação interna. **Recarregar a página limpa a pesquisa e as alterações por guardar**; coleções, preparações e anotações já guardadas podem ser recuperadas na mesma sessão do navegador, dentro dos prazos de retenção. A preferência de idioma também é conservada. Os metadados científicos e os textos introduzidos mantêm o idioma original.

## Arquitetura e tecnologias

```mermaid
flowchart LR
    U[Utilizador] --> F[React e TypeScript\nInterface e proxy Nginx]
    F --> A[FastAPI e Python\nAPI e processamento de CSV]
    A --> P[(PostgreSQL)]
    A --> O[OpenAIRE Graph]
    A --> Z[Zenodo]
    A --> R[re3data]
    A --> S[OpenAIRE ScholeXplorer]
```

A interface comunica com a API no mesmo endereço através de `/api`. Em Docker, só a porta da interface é exposta no computador; a API e o PostgreSQL comunicam pela rede privada do Compose. Os conectores mantêm a origem dos metadados, e a preparação preserva o ficheiro original e regista as operações e revisões.

Tecnologias: React, TypeScript e Vite na interface; FastAPI, SQLAlchemy, Alembic e Python na API; PostgreSQL na persistência; Docker Compose no ambiente local. Os testes usam pytest, Vitest, Playwright e axe. GitHub Actions verifica a API, persistência, build e percurso de navegador.

[Visão de arquitetura](docs/arquitetura/visao.md) · [Modelo de domínio](docs/arquitetura/dominio.md) · [Contratos e sequências](docs/arquitetura/contratos.md) · [Decisões](docs/arquitetura/decisoes.md) · [APIs e normas](docs/fontes.md)

## Desenvolver fora do Docker

Requisitos: Python 3.12, uv, Node.js 24 ou superior e Docker para PostgreSQL. Na raiz do repositório:

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d db
cd backend
uv sync --locked
uv run --locked alembic upgrade head
uv run --locked uvicorn ads.main:app --reload --host 127.0.0.1 --port 8010
```

Noutro terminal, a partir da raiz do repositório:

```sh
cd frontend
npm ci
npm run dev
```

A interface fica em `127.0.0.1:5180` e encaminha `/api` para `127.0.0.1:8010`. PostgreSQL fica em `127.0.0.1:5440` com o override de desenvolvimento. Evite manter a interface Docker ligada na mesma porta.

Os valores de ligação padrão estão em [backend/.env.example](backend/.env.example). Se configurar credenciais diferentes no Compose, ajuste também a configuração do backend. A documentação da API fica em [127.0.0.1:8010/api/docs](http://127.0.0.1:8010/api/docs).

## Testes e validação

Na pasta `backend`:

```sh
uv run --locked ruff check src tests migrations
uv run --locked ruff format --check src tests migrations
uv run --locked pytest
```

Sem `ADS_TEST_DATABASE_URL`, os testes que requerem PostgreSQL são ignorados; esse resultado não valida a persistência. Para os incluir, use uma base de teste separada. Com PostgreSQL de desenvolvimento em execução e credenciais padrão, crie a base uma única vez, a partir da raiz:

```sh
docker compose exec db createdb -U ads ads_test
cd backend
ADS_DATABASE_URL=postgresql+asyncpg://ads:ads_local@127.0.0.1:5440/ads_test uv run --locked alembic upgrade head
ADS_TEST_DATABASE_URL=postgresql+asyncpg://ads:ads_local@127.0.0.1:5440/ads_test uv run --locked pytest
```

Nunca apontar os testes para uma base com dados de trabalho. As migrações da aplicação são aplicadas automaticamente no arranque Docker; fora dele, `uv run --locked alembic check` verifica a correspondência entre o schema e o modelo.

Na pasta `frontend`:

```sh
npm run format:check
npm run build
npm test
```

Com a aplicação em execução, na mesma pasta:

```sh
npx playwright install chromium
npm run test:e2e
```

Numa instalação Linux limpa, use `npx playwright install --with-deps chromium` para instalar também as bibliotecas do sistema necessárias ao navegador.

Os testes de rotina simulam as fontes externas para serem reproduzíveis. Não provam que uma fonte remota está disponível naquele momento. [Comandos, CI e registos de verificação](docs/verificacao.md).

Consulte o [estado atual do GitHub Actions](https://github.com/afonsojanu/ADS_Project/actions) para ver os resultados da versão que pretende apresentar. A validação inclui API e persistência, interface e build, e arranque Docker com testes de navegador em computador e telemóvel.

## Contas e acesso

O botão **Entrar** abre o login, com acesso ao registo e à recuperação de palavra-passe. O registo permite acesso imediato, com email e nome de utilizador únicos. O nome de utilizador tem 3 a 30 caracteres e é guardado em minúsculas. O login usa email e palavra-passe. Coleções e histórico guardados após o login pertencem à conta e ficam acessíveis nos dispositivos onde o utilizador entra. A área **A minha conta** permite associar explicitamente coleções, histórico e preparações da sessão local anterior.

No Docker local, as mensagens de recuperação de palavra-passe são recebidas no [Mailpit](http://127.0.0.1:8025). O registo funciona sem envio de email. A caixa local é partilhada pelos ensaios desta instalação e não envia mensagens para a Internet.

As palavras-passe usam Argon2id. As sessões usam cookies HttpOnly e têm duração máxima de sete dias. A recuperação de palavra-passe revoga as sessões da conta. As ligações por email têm utilização única e validade de uma hora para recuperação.

Para uma instalação pública, configure `ADS_ENVIRONMENT=production`, `ADS_PUBLIC_URL` com a origem HTTPS, `ADS_ALLOWED_HOSTS` em JSON. Para ativar recuperação por email, configure também `ADS_SMTP_HOST`, `ADS_SMTP_PORT`, `ADS_SMTP_FROM`, `ADS_SMTP_STARTTLS=true` e as credenciais SMTP nas variáveis de ambiente. O arranque valida HTTPS e hosts. Se configurar SMTP, é exigido transporte com TLS e um remetente público. O proxy de entrada deve servir HTTPS. O serviço Mailpit destina-se à demonstração local.

## Normas, limites e tratamento dos dados

- A preparação aceita CSV ou TSV UTF-8, com cabeçalho, até **20 MiB, 50 000 linhas, 128 colunas e 1 000 000 de células**. O TSV usa tabulação; as saídas limpas e as partições são CSV.
- Para CSV/TSV acima de 20 MiB, a [ferramenta local para ficheiros grandes](docs/preparacao-ficheiros-grandes.md) valida o cabeçalho e a largura das linhas, conta vazios e cria divisões determinísticas em disco. Pode manter grupos juntos e produz checksums SHA-256 e um manifesto. Não executa a limpeza e anotação da aplicação, não descarrega o dataset e exige que o investigador obtenha o ficheiro com autorização.
- A importação de CSV ou TSV público do Zenodo entra numa fila persistida em PostgreSQL. O navegador acompanha o estado sem ficar à espera do download; uma tarefa interrompida pode ser retomada após a sua concessão de cinco minutos. O limite de 20 MiB continua a aplicar-se e é indicado quando excedido.
- Ficheiros e amostras expiram após **24 horas**, por defeito. As coleções e o histórico da conta podem ser recuperados ao entrar noutro navegador. O modo de sessão local conserva o prazo de **30 dias** e permite associação explícita à conta.
- A divisão suporta métodos aleatório, estratificado, por grupos e cronológico. Não combina automaticamente esses métodos nem define um intervalo de previsão. As transformações ajustáveis usam apenas o treino.
- O pacote exportado inclui Croissant validado com o SDK oficial, mapeamento DCAT em RDF, medidas DQV de linhas, vazios e duplicados com proveniência, e reprodução independente das APIs externas. As medidas DQV não são uma classificação universal da qualidade. A inferência CSV do SDK pode interpretar valores como `NA`, zeros iniciais ou inteiros grandes de forma diferente; os CSV preparados e o script de reprodução são a referência dos valores.
- FAIR é usado como orientação, sem alegar certificação. Licença ausente significa desconhecida; acesso aberto não substitui autorização para reutilização.
- As consultas externas têm timeout, cache e limites de pedidos. O índice de metadados pesquisados pode ser reutilizado durante cinco minutos e, perante falha da fonte, consultado por até 24 horas com indicação de que está desatualizado. São guardadas até 512 consultas com 256 KiB de metadados por consulta; os ficheiros nunca entram neste índice. O registo pode ter mudado na origem. Os resultados podem ser parciais; a interface indica falhas e metadados não disponibilizados. Semelhança de títulos não prova uma relação científica.
- O mapa inicial é ilustrativo. As animações podem ser pausadas e respeitam a preferência de movimento reduzido.

## Documentação e estado da entrega

| Documento                                                                                           | Conteúdo                                                 |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [Manual](docs/manual.md)                                                                            | Utilização das ferramentas.                              |
| [Relatório](docs/relatorio.md)                                                                      | Implementação e decisões do projeto.                     |
| [Rastreabilidade](docs/rastreabilidade.md)                                                          | Requisitos, implementação e evidências.                  |
| [Apresentação](docs/apresentacao.md) e [slides](docs/slides.md)                                     | Guião da demonstração e apoio à apresentação.            |
| [Operação local](docs/operacao-local.md)                                                            | Retenção, backup e recuperação.                          |
| [Visita das ferramentas](docs/visita-ferramentas.md)                                                | Capturas da pesquisa, ficha, comparação e preparação.    |
| [Diagrama](docs/issues/69-diagrama-interativo.md) e [idiomas](docs/issues/71-interface-bilingue.md) | Registos das funcionalidades de apresentação.            |
| [Registos das issues](docs/issues/README.md)                                                        | Documentação por etapa e ligações às visitas anteriores. |

As alterações implementadas estão integradas na `main`. O estado **Em Produção** do Kanban indica versão integrada para demonstração local, sem publicação na Internet. O desenvolvimento conserva branches e commits por issue para consultar e recuperar etapas anteriores.

Continuam pendentes o ensaio de utilização com um colega ([#18](https://github.com/afonsojanu/ADS_Project/issues/18)), a execução independente do README por outro membro ([#31](https://github.com/afonsojanu/ADS_Project/issues/31)) e o ensaio/entrega da apresentação ([#32](https://github.com/afonsojanu/ADS_Project/issues/32)). O único enunciado disponível é a descrição registada em [âmbito e hipóteses](docs/ambito.md); não existe uma grelha de avaliação confirmada.

## Histórico de pesquisa e preparação assistida

Na ficha de cada dataset, **Serve para o seu estudo?** confronta os requisitos escolhidos com o acesso, a licença e os formatos declarados pelas fontes. Cada conclusão mostra a evidência; divergências e campos ausentes ficam por confirmar. A tarefa de IA nunca é declarada adequada apenas com metadados: exige inspeção autorizada do conteúdo. A análise não descarrega ficheiros nem decide direitos de reutilização.

Nas coleções pode guardar a pesquisa executada, os filtros, a ordenação, a página, o estado das fontes e um índice das referências encontradas. Na pesquisa, **Páginas carregadas** mostra um índice unificado das páginas consultadas nesta sessão (até às 20 mais recentes); o mesmo DOI e versão aparecem como um dataset com várias origens. Títulos iguais sem identificador confirmado continuam separados e assinalados. Isto não é um total global do OpenAIRE e Zenodo. Pode alternar com **Página atual**. **Procurar nas descrições** refina a vista selecionada: aceita palavras, expressões entre aspas e os modos «todas» ou «qualquer». A pesquisa pode pedir 12, 24 ou 50 registos por fonte e página. A lista e a tabela mostram o trecho correspondente; resultados sem descrição não correspondem ao filtro. Ao guardar, o histórico conserva o índice original **da página atual** e, se existir, o texto, modo e identificadores da seleção local dessa página. Esta seleção é feita no navegador e não é uma nova pesquisa nas fontes. Guardar não descarrega ficheiros dos datasets. Pode exportar o índice em JSON ou repetir a consulta sem alterar o registo histórico. A verificação de novidades mostra o valor guardado e o atual, a fonte e a data da consulta para alterações de licença, acesso, formato e outros campos presentes no índice.

Se ainda não houver uma coleção, o botão de guardar de cada resultado permite criá-la e guardar a referência sem sair da pesquisa. As vistas da coleção estão organizadas em **Explorar**, **Avaliar** e **Documentar**; a preparação apresenta as entradas por referência guardada e por ficheiro local compatível.

Cada coleção pode descrever o objetivo do estudo. Em cada referência guardada pode registar uma nota de decisão e até 12 etiquetas, pesquisáveis na biblioteca; estes textos pertencem apenas à coleção do utilizador. A biblioteca exporta citações em `.bib` a partir dos metadados guardados. O ficheiro bibliográfico não contém datasets nem PDFs e deve ser revisto antes de uso formal quando a fonte omite autoria ou outros campos.

A vista **Todas as coleções** reúne as referências da conta e permite filtrar por fonte, licença, acesso e decisão. Cada decisão e alteração de nota ou etiquetas tem um histórico consultável. **Perguntar à coleção** usa o Ollama local com um catálogo compacto de todas as referências guardadas e detalhe adicional de até oito registos relevantes. Cada afirmação gerada aponta para campos concretos desses registos; os valores apresentados vêm do servidor. As contagens são calculadas pela aplicação. A ligação entre uma afirmação e o campo citado é proposta pelo modelo, não uma verificação científica, e deve ser confirmada na fonte. A verificação de novidades repete a consulta apenas quando pedida e compara a página atual com o índice guardado. Resultados parciais não permitem concluir que uma referência desapareceu.

**Transportar coleções** exporta um arquivo `.json.gz` comprimido diretamente da API; a importação aceita também arquivos `.json` anteriores. Os limites de segurança são 160 MB comprimidos e 256 MB descomprimidos. O arquivo guarda referências, decisões, as 100 revisões mais recentes por referência e pesquisas guardadas, sem ficheiros dos datasets nem preparações. Arquivos excecionalmente maiores exigem reduzir o histórico antes de exportar. Os metadados importados ficam privados na nova coleção e são assinalados como não verificados na origem. Com uma conta, o proprietário pode convidar outra conta para consulta. A pessoa convidada pode ver metadados por fonte, filtros guardados e comparar duas referências, mas não pode editar a coleção nem consultar os ficheiros de preparação.

Na preparação, pode escolher diretamente um CSV ou TSV público indexado pelo Zenodo nas suas coleções ou um ficheiro local autorizado. A referência guardada mantém o contexto do estudo e a importação exige confirmação dos direitos. Escolha a tarefa e use Analisar e recomendar. As sugestões incluem evidência e riscos; aceitar uma sugestão não altera os dados. As decisões ficam versionadas e a limpeza continua a exigir pré-visualização e confirmação. O plano JSON não inclui ficheiros nem executa transformações; pode acompanhar a ferramenta local para ficheiros grandes. A preparação completa no servidor continua limitada aos formatos e tamanhos documentados acima.

[Estratégia baseada no artigo](docs/estrategia-preparacao.md) · [Visita com capturas](docs/visita-investigacao.md).
