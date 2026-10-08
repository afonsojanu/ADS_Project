# Decisões de arquitetura

## ADR 001 — Monólito modular

Estado: adotado para a primeira versão. Precisamos de pesquisa, persistência e processamento, mas não de operações distribuídas. Alternativas: microserviços ou lógica inteira no frontend. Escolhemos uma API com módulos separados: simplifica execução, transações e testes; os conectores evitam dependência direta das fontes. Consequência: partilha de recursos; processamento pesado poderá exigir fila/worker mais tarde, com medição antes da alteração.

## ADR 002 — React/TypeScript e FastAPI/Python

React oferece componentes para fichas, filtros e comparação; TypeScript ajuda a manter contratos. Python permite reutilizar ferramentas tabulares na preparação. Alternativas: aplicação Python com templates ou backend Java/Node. A escolha implica dois ambientes e cuidado com contratos; OpenAPI e testes devem impedir divergências. Não adicionar frameworks apenas para aumentar a stack.

## ADR 003 — PostgreSQL e migrações

Precisamos de coleções relacionais, proveniência e campos heterogéneos. PostgreSQL combina restrições com JSONB. Alternativas: SQLite para demonstração ou armazenamento documental. Optamos por PostgreSQL desde o início para evitar duas semânticas de banco de dados. Alembic regista mudanças; dados temporários continuam fora da base.

## ADR 004 — Original imutável e preparação reproduzível

Guardar ficheiros num volume privado com IDs gerados pelo servidor. Alternativa: guardar ficheiros no banco ou num bucket externo. Volume local chega para a demonstração, mas não resolve escalabilidade nem backup remoto. Nunca confiar no nome enviado pelo utilizador. Registar parâmetros e semente; limpar temporários expirados; preservar proveniência mesmo após expiração.

## ADR 005 — Acesso e conformidade

Começar com leitura pública das APIs, sem conta paga. Segredos opcionais ficam no backend. O acesso final à aplicação depende do modo de publicação; sessão isolada não equivale a autenticação completa. Croissant valida a descrição de um dataset; DCAT descreve catálogo/distribuições. FAIR é orientação e não certificação. A adequação ao treino exige avaliação humana e dados conhecidos.

## Implantação inicial

```mermaid
flowchart LR
  Browser[Navegador: localhost:5180] --> Web[Frontend: imagem Node para build / servidor HTTP]
  Web -->|proxy /api| Backend[Backend: porta interna 8000]
  Backend --> DB[(PostgreSQL: rede privada)]
  Backend --> Files[(Volume privado)]
  Backend --> Internet[APIs externas HTTPS]
```

Compose tem rede do projeto, volume PostgreSQL e healthchecks. O navegador usa a mesma origem e o proxy encaminha `/api`; a base não é exposta à Internet. A execução fora do Docker usa Vite na porta 5180, API em 8010 e PostgreSQL local na porta 5440, com variáveis documentadas. Publicação exige HTTPS, controlo de acesso, quotas, backup e a revisão #27. Não alojar antes dessa validação.
