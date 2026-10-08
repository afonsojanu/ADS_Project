# #8 — Aplicação e ambiente local

Estado: **Em Produção**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

Foram criados o frontend React/TypeScript, a API FastAPI e o ambiente Docker Compose com PostgreSQL. A interface apresenta as três fontes reais, liga à sua origem e mostra o estado de prontidão do serviço. Os endpoints /api/health e /api/ready distinguem processo ativo de base disponível.

A execução está documentada com Docker e fora dele, com portas, configuração de exemplo e lockfiles. A base não é exposta à Internet. As correções posteriores passaram a construir a ligação PostgreSQL por componentes, aceitando caracteres especiais na palavra-passe.

## Como foi verificado

O [CI de main](https://github.com/afonsojanu/ADS_Project/actions/runs/37833912701) passou em checkout Linux: arranque dos três serviços, build, testes e navegação. A visita guiada inclui página desktop, fontes, mobile e resposta real da API. O aviso de indisponibilidade foi capturado com HTTP 503 simulado no navegador, sem desligar a base.

## Limites e pontos em aberto

Esta etapa disponibiliza a fundação, não uma pesquisa funcional de datasets. Os cartões visitam os sites externos; não consultam as APIs. Em Produção significa integrado e disponível na demonstração local, não publicado na Internet.

## Código, documentos e histórico

- [README.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/README.md)
- [compose.yaml](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/compose.yaml)
- [frontend/src/App.tsx](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/frontend/src/App.tsx)
- [backend/src/ads/main.py](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/backend/src/ads/main.py)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/08-ambiente-local)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/78ed7c0)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/8)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Ver os passos 1–4 para a interface e o passo 6 para a prontidão.
