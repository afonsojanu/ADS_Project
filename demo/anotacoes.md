# Contexto de exemplo para apresentar

Título preparado: Armazenamento mensal de água em reservatórios de Victoria.

Finalidade: preparar observações históricas para avaliar modelos de previsão de armazenamento. O alvo é storage_ml e a divisão cronológica separa períodos históricos e futuros. A escolha do modelo/horizonte está fora desta aplicação.

Autoria das anotações: Grupo ADS — documentação da demonstração. Isto não substitui a autoria da publicação.

Limitações: dados mensais agregados, sem variáveis meteorológicas explicativas. Foram retiradas 120 observações sem medição; não se validou um modelo de previsão.

Possíveis enviesamentos: cobertura limitada aos reservatórios publicados em Victoria. Disponibilidade e capacidade diferem entre reservatórios; não representa outros territórios.

| Coluna | Significado | Tipo / papel | Unidade |
| --- | --- | --- | --- |
| reservoir | Nome do reservatório na publicação | Texto / grupo | — |
| month_end | Data de referência mensal do CSV | Data e hora / tempo | — |
| storage_ml | Volume armazenado, conforme nome/campo da fonte | Inteiro / alvo | ML |

Estas anotações são um exemplo explícito do exercício, a rever pelo grupo; não são avaliação científica ou anotações publicadas pela origem.
