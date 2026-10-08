# Issue #23 — Limpeza configurável

A preparação permite selecionar colunas, remover duplicados e conservar, retirar ou preencher campos vazios com uma constante explícita. A ordem é fixa: seleção, duplicados nos valores selecionados, tratamento de vazios. Não são aprendidas médias ou estatísticas nesta etapa; esse ajuste pertence à divisão de treino.

O original permanece intacto. A pré-visualização apresenta contagens antes/depois e uma amostra limitada sem guardar alterações. A confirmação recalcula o resultado e verifica SHA-256 e revisão da preparação. Uma aba com pré-visualização antiga recebe conflito 409. Resultados sem linhas não podem ser confirmados.

O servidor guarda parâmetros, ordem, perfil do resultado e índices das linhas do original conservadas. Limites de tamanho, quota global, propriedade e validade continuam aplicados. Uma nova limpeza substitui apenas os derivados; a expiração remove também as amostras do resultado.

## Verificação

Quatro testes de backend passaram, incluindo determinismo, ordem, limites, parâmetros guardados, original byte a byte, sessão distinta e confirmação desatualizada. Dois percursos de navegador passaram, em desktop e mobile, verificando pré-visualização, confirmação, configuração após recarregar e largura da página. Build e análise estática passaram.

A demonstração real usa o CSV Zenodo 23077368. Retirar linhas com campos vazios conserva 12 354 das 12 474 linhas; são retiradas 120 e preservadas as três colunas. Não é aplicada imputação estatística.

Ver [visita guiada](../visita-limpeza.md). Branch: `issue/23-limpeza-configuravel`.
