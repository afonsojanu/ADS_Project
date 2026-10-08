# ADS_Project

Aplicação para descobrir datasets de ciência aberta, comparar os seus metadados e preparar dados para treino de modelos de inteligência artificial.

Projeto da cadeira de Arquitetura e Desenho de Software.

## Planeamento

- [Issues](https://github.com/afonsojanu/ADS_Project/issues)
- [Kanban](https://github.com/users/afonsojanu/projects/1)

O desenvolvimento é organizado por issue, com uma branch própria e commits que permitem consultar e recuperar cada etapa.

## Executar com Docker

Precisa de Docker com Compose. Na raiz do repositório:

```sh
docker compose up --build -d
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

A interface usa a porta 5180 e encaminha `/api` para a API na porta 8010. O exemplo de configuração está em `backend/.env.example`; os valores por defeito servem apenas para execução local. A documentação executável da API está em [localhost:8010/docs](http://localhost:8010/docs).

## Verificações

Na pasta `backend`: `uv run ruff check src tests`, `uv run ruff format --check src tests` e `uv run pytest`.

As migrações são aplicadas automaticamente no arranque Docker. Para verificar o schema fora do Docker: `uv run alembic check`. Os testes de persistência usam uma base separada: criar `ads_test`, aplicar as migrações com `ADS_DATABASE_URL` a apontar para essa base e executar `pytest` com `ADS_TEST_DATABASE_URL=postgresql+asyncpg://ads:ads_local@127.0.0.1:5440/ads_test`. Não usar uma base com dados de trabalho para estes testes.

Na pasta `frontend`: `npm run build` e `npm test`. Os testes de rotina não consultam serviços externos.

Com a aplicação em execução, `npx playwright install chromium` e `npm run test:e2e` na pasta `frontend` verificam o arranque e a interface em computador e telemóvel. Ver [verificação e CI](docs/verificacao.md) para os comandos completos.

## Estado atual

Disponíveis: documentação inicial de arquitetura, API de saúde/prontidão, ambiente local, pesquisa federada OpenAIRE/Zenodo com filtros globais, resultados parciais, paginação e proveniência, ficha interna com distribuições e catálogo pesquisável de repositórios re3data. Coleções persistentes permitem selecionar e conservar metadados durante 30 dias na sessão do navegador. A comparação lado a lado conserva os valores por fonte. As fichas apresentam relações declaradas pelo Zenodo e identificam a falta de suporte nesta integração OpenAIRE. É possível importar CSVs locais ou públicos do Zenodo e consultar o perfil, conservando o original. A limpeza permite selecionar colunas, remover duplicados e tratar vazios com pré-visualização, confirmação e original preservado. A divisão permite métodos aleatório, estratificado, por grupos e cronológico com ajuste das transformações apenas no treino. O dicionário é editável e versionado. A exportação produz ZIP com Croissant validado, mapeamento DCAT e reprodução sem dependências externas.

Os conectores têm pesquisa e ficha por fonte em `/api/sources/openaire/datasets` e `/api/sources/zenodo/datasets`. Usar `q`, `page` e `page_size` na pesquisa; acrescentar o identificador da fonte para a ficha. São consultas reais, sujeitas a timeout e quotas externas. Ver os registos das [issues #11](docs/issues/11-conector-openaire.md) e [#12](docs/issues/12-conector-zenodo.md).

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
