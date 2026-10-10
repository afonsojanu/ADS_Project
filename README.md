# ADS_Project

Aplicação para descobrir datasets de ciência aberta, comparar os seus metadados e preparar dados para treino de modelos de inteligência artificial.

Projeto da cadeira de Arquitetura e Desenho de Software.

## Demonstração

Abrir a aplicação em [127.0.0.1:5180](http://127.0.0.1:5180). O [guião](docs/apresentacao.md) cobre os pontos do enunciado e inclui alternativa com CSV local. [Manual de utilização](docs/manual.md), [operação e backup](docs/operacao-local.md), [relatório](docs/relatorio.md) e [rastreabilidade](docs/rastreabilidade.md).

A página [Diagrama](http://127.0.0.1:5180/diagrama) explica o percurso e a arquitetura em duas vistas, com apresentação guiada e exportação SVG. [Visita guiada com capturas](docs/issues/69-diagrama-interativo.md).

A documentação interativa da API fica em [/api/docs](http://127.0.0.1:5180/api/docs) e o contrato JSON em [/api/openapi.json](http://127.0.0.1:5180/api/openapi.json), na mesma instalação Docker.

## Planeamento

- [Issues](https://github.com/afonsojanu/ADS_Project/issues)
- [Kanban](https://github.com/users/afonsojanu/projects/1)

O desenvolvimento é organizado por issue, com uma branch própria e commits que permitem consultar e recuperar cada etapa.

## Executar com Docker

Precisa de Docker com Compose. Na raiz do repositório:

```sh
docker compose up --build -d --wait
```

Abrir [localhost:5180](http://localhost:5180). A API está acessível pelo mesmo endereço em `/api/health` e `/api/ready`. PostgreSQL fica na rede privada do projeto; os volumes são persistentes. Não usar `docker compose down -v` se quiser conservar os dados.

O ambiente usa credenciais de desenvolvimento. Antes de publicar, definir uma palavra-passe própria em `.env`, configurar HTTPS e cumprir a revisão de acesso/segurança. Não é uma configuração pronta para exposição à Internet.

## Desenvolver fora do Docker

Python 3.12, [uv](https://docs.astral.sh/uv/) e Node.js 24 ou superior.

```sh
docker compose -f compose.yaml -f compose.dev.yaml up -d db
cd backend
uv sync --locked
uv run alembic upgrade head
uv run uvicorn ads.main:app --reload --host 127.0.0.1 --port 8010
```

Noutro terminal:

```sh
cd frontend
npm ci
npm run dev
```

A interface usa a porta 5180 e encaminha `/api` para a API na porta 8010. O exemplo de configuração está em `backend/.env.example`; os valores por defeito servem apenas para execução local. A documentação executável da API está em [localhost:8010/api/docs](http://localhost:8010/api/docs).

## Verificações

Na pasta `backend`: `uv run ruff check src tests`, `uv run ruff format --check src tests` e `uv run pytest`.

As migrações são aplicadas automaticamente no arranque Docker. Para verificar o schema fora do Docker: `uv run alembic check`. Os testes de persistência usam uma base separada: criar `ads_test`, aplicar as migrações com `ADS_DATABASE_URL` a apontar para essa base e executar `pytest` com `ADS_TEST_DATABASE_URL=postgresql+asyncpg://ads:ads_local@127.0.0.1:5440/ads_test`. Não usar uma base com dados de trabalho para estes testes.

Na pasta `frontend`: `npm run build` e `npm test`. Os testes de rotina não consultam serviços externos.

Com a aplicação em execução, `npx playwright install chromium` e `npm run test:e2e` na pasta `frontend` verificam o arranque e a interface em computador e telemóvel. Ver [verificação e CI](docs/verificacao.md) para os comandos completos.

## Estado atual

Disponíveis: documentação inicial de arquitetura, API de saúde/prontidão, ambiente local, pesquisa federada OpenAIRE/Zenodo com filtros globais, resultados parciais, paginação e proveniência, ficha interna com distribuições e catálogo pesquisável de repositórios re3data. Coleções persistentes permitem selecionar e conservar metadados durante 30 dias na sessão do navegador. A comparação lado a lado conserva os valores por fonte. As fichas apresentam relações declaradas pelo Zenodo e permitem consultar, a pedido, ligações de entrada e saída no OpenAIRE ScholeXplorer, com totais e indicação de resultados parciais. É possível importar CSVs locais ou públicos do Zenodo e consultar o perfil, conservando o original. A limpeza permite selecionar colunas, remover duplicados e tratar vazios com pré-visualização, confirmação e original preservado. A divisão permite métodos aleatório, estratificado, por grupos e cronológico com ajuste das transformações apenas no treino. O dicionário é editável e versionado. A exportação produz ZIP com Croissant validado, mapeamento DCAT e reprodução sem dependências externas.

Os conectores têm pesquisa e ficha por fonte em `/api/sources/openaire/datasets` e `/api/sources/zenodo/datasets`. Usar `q`, `page` e `page_size` na pesquisa; acrescentar o identificador da fonte para a ficha. São consultas reais, sujeitas a timeout e quotas externas. Ver os registos das [issues #11](docs/issues/11-conector-openaire.md) e [#12](docs/issues/12-conector-zenodo.md).

## Navegação da aplicação

O início é uma apresentação do projeto. As ferramentas têm páginas próprias: [pesquisa](http://127.0.0.1:5180/pesquisa), [coleções](http://127.0.0.1:5180/colecoes), [preparação](http://127.0.0.1:5180/preparacao), [repositórios](http://127.0.0.1:5180/repositorios) e [projeto](http://127.0.0.1:5180/sobre). A navegação conserva resultados e formulários durante a visita; um recarregamento conserva apenas o trabalho já guardado na API. No telemóvel, usar o botão de menu.

O globo do início é ilustrativo e pode ser pausado. [Visita guiada da interface por páginas](docs/visita-experiencia.md).

## Documentação

- [Visita guiada com screenshots](docs/visita-guiada.md)
- [Visita guiada dos conectores OpenAIRE e Zenodo](docs/visita-conectores.md)
- [Visita guiada da pesquisa e catálogo](docs/visita-descoberta.md)
- [Visita guiada dos filtros e fichas](docs/visita-metadados.md)
- [Visita guiada das coleções](docs/visita-colecoes.md)
- [Visita guiada da comparação](docs/visita-comparacao.md)
- [Visita guiada das relações](docs/visita-relacoes.md)
- [Visita guiada da importação e perfil](docs/visita-perfil-csv.md)
- [Visita guiada da limpeza](docs/visita-limpeza.md)
- [Registo detalhado das issues trabalhadas](docs/issues/README.md)

- [Âmbito e hipóteses](docs/ambito.md)
- [Requisitos e aceitação](docs/requisitos.md)
- [Planeamento e recuperação de versões](docs/planeamento.md)
- [Arquitetura](docs/arquitetura/visao.md)
- [Modelo de domínio](docs/arquitetura/dominio.md)
- [Contratos e sequências](docs/arquitetura/contratos.md)
- [Decisões e implantação](docs/arquitetura/decisoes.md)
- [APIs e normas](docs/fontes.md)

## Limites da primeira versão

A preparação aceita CSV UTF-8, até 20 MiB, 50 000 linhas, 128 colunas e 1 000 000 de células. Os ficheiros e amostras expiram ao fim de 24 horas por defeito; as sessões e coleções duram 30 dias. A divisão supervisionada suporta aleatório, estratificado, grupos ou tempo; não combina automaticamente estes métodos nem define um intervalo de previsão. A aplicação prepara dados e não treina modelos.

Croissant é validado com o SDK oficial e todas as linhas são lidas; a inferência CSV do SDK pode interpretar NA, zeros iniciais ou inteiros grandes de outra forma. O pacote regista essa limitação. Os CSV e a reprodução independente são a referência dos valores preparados. DCAT é um mapeamento RDF verificado; FAIR não é apresentado como certificação. Licença ausente continua desconhecida.

## Verificação final

Regressão local: 102 testes API/persistência, cinco testes unitários da interface e 52 percursos desktop/mobile passaram. O ensaio Docker de checkout limpo confirmou saúde, migração, persistência e recuperação de backup numa base separada. [Detalhes](docs/rastreabilidade.md). A experiência por outro membro do grupo continua por validar; não foi registada como execução humana.

## Visitas das etapas finais

- [Divisão para treino](docs/visita-divisao.md)
- [Anotação](docs/visita-anotacao.md)
- [Exportação](docs/visita-exportacao.md)
- [Segurança](docs/visita-seguranca.md)
- [Usabilidade](docs/visita-usabilidade.md)
- [Instalação limpa](docs/visita-instalacao.md)

A interface permite escolher Português ou English no cabeçalho e conserva a preferência no navegador. Os metadados científicos e textos introduzidos mantêm a língua original. [Visita guiada](docs/issues/71-interface-bilingue.md).
