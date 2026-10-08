# Decisões de arquitetura

## ADR 001 — Monólito modular

Estado: adotado para a primeira versão. Precisamos de pesquisa, persistência e processamento, mas não de operações distribuídas. Alternativas: microserviços ou lógica inteira no frontend. Escolhemos uma API com módulos separados: simplifica execução, transações e testes; os conectores evitam dependência direta das fontes. Consequência: partilha de recursos; processamento pesado poderá exigir fila/worker mais tarde, com medição antes da alteração.

## ADR 002 — React/TypeScript e FastAPI/Python

React oferece componentes para fichas, filtros e comparação; TypeScript ajuda a manter contratos. Python permite reutilizar ferramentas tabulares na preparação. Alternativas: aplicação Python com templates ou backend Java/Node. A escolha implica dois ambientes e cuidado com contratos; OpenAPI e testes devem impedir divergências. Não adicionar frameworks apenas para aumentar a stack.

## ADR 003 — PostgreSQL e migrações

Precisamos de coleções relacionais, proveniência e campos heterogéneos. PostgreSQL combina restrições com JSONB. Alternativas: SQLite para demonstração ou armazenamento documental. Optamos por PostgreSQL desde o início para evitar duas semânticas de banco de dados. Alembic regista mudanças; a issue #22 acrescenta conteúdo temporário limitado em BYTEA, separado dos metadados.

## ADR 004 — Original imutável e preparação reproduzível

Adotado na issue #22: conteúdo temporário em PostgreSQL BYTEA, numa tabela privada separada, com IDs gerados pelo servidor. O limite por ficheiro é 20 MiB e o conjunto tem quota de 512 MiB. A decisão substitui o volume privado planeado: para estes limites simplifica transações, isolamento e eliminação, e evita construir caminhos com nomes enviados pelo utilizador. Implica mais carga/backup na base; ficheiros maiores exigirão uma decisão própria de armazenamento externo.

O original é imutável. Registar parâmetros e semente; eliminar conteúdo e amostras ao expirar, preservando operações, checksums e proveniência até a sessão expirar. O detalhe expirado continua consultável, enquanto descarga e execução recebem 410. Ao expirar a sessão anónima, os seus registos de preparação são removidos pela limpeza. Não confiar no nome recebido como um caminho.

## ADR 005 — Acesso e conformidade

Começar com leitura pública das APIs, sem conta paga. Segredos opcionais ficam no backend. O acesso final à aplicação depende do modo de publicação; sessão isolada não equivale a autenticação completa. Croissant valida a descrição de um dataset; DCAT descreve catálogo/distribuições. FAIR é orientação e não certificação. A adequação ao treino exige avaliação humana e dados conhecidos.

## Implantação inicial

```mermaid
flowchart LR
  Browser[Navegador: localhost:5180] --> Web[Frontend: imagem Node para build / servidor HTTP]
  Web -->|proxy /api| Backend[Backend: porta interna 8000]
  Backend --> DB[(PostgreSQL: rede privada)]
  Backend --> Assets[(Conteúdo privado BYTEA, quota limitada)]
  Assets --> DB
  Backend --> Internet[APIs externas HTTPS]
```

Compose tem rede do projeto, volume PostgreSQL e healthchecks. O navegador usa a mesma origem e o proxy encaminha `/api`; a base não é exposta à Internet. A execução fora do Docker usa Vite na porta 5180, API em 8010 e PostgreSQL local na porta 5440, com variáveis documentadas. Publicação exige HTTPS, controlo de acesso, quotas, backup e a revisão #27. Não alojar antes dessa validação.
