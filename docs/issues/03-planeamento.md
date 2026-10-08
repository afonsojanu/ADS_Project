# #3 — Organização e recuperação de versões

Estado: **Em Revisão**. Referência da aplicação: `534856e` (8 de outubro de 2026).

## O que foi feito

O fluxo Pronto → Em desenvolvimento → Em Revisão → Em Produção foi documentado com critérios para passar entre estados. O plano foi dividido em requisitos/desenho, ambiente, descoberta, seleção, preparação/normas e entrega.

Está definida uma branch por issue e a preservação do histórico. O documento explica como consultar uma etapa e por que deve ser usado git revert para desfazer alterações já partilhadas, em vez de reescrever o histórico.

## Como foi verificado

As branches das dez issues trabalhadas estão no remoto. main é a branch principal e a eliminação automática de branches após merge está desativada. O Kanban continua a distinguir documentação em revisão de infraestrutura concluída.

## Limites e pontos em aberto

Distribuir responsáveis e prazos com os colegas; esses dados não foram inventados. A existência do plano não equivale a aprovação do grupo nem a atribuição de tarefas.

## Código, documentos e histórico

- [docs/planeamento.md](https://github.com/afonsojanu/ADS_Project/blob/534856ec97251403205f9e748684541e6adc4b09/docs/planeamento.md)
- [Branch preservada](https://github.com/afonsojanu/ADS_Project/tree/issue/03-planeamento)
- [Commit da etapa](https://github.com/afonsojanu/ADS_Project/commit/7674644)
- [Issue no GitHub](https://github.com/afonsojanu/ADS_Project/issues/3)

## Visita guiada

[Ver o percurso com screenshots](https://github.com/afonsojanu/ADS_Project/blob/main/docs/visita-guiada.md). Esta issue é desenho/documentação; as imagens mostram a base executável das issues #8–#10, sem transformar componentes planeados em funcionalidades prontas.
