# Issue #24 — Divisão para treino

Implementados métodos aleatório, estratificado por classe, por grupos e cronológico. Proporções positivas somam 100%; treino e validação usam arredondamento para baixo com mínimo de uma unidade, teste recebe o restante. Classes pequenas ou unidades insuficientes são rejeitadas. Grupos/datas iguais nunca atravessam partições; percentagens nestes modos aplicam-se às unidades, não prometem percentagens exatas de linhas. Tempos ISO sem fuso são interpretados em UTC. Combinações de estratificação e grupos/tempo não são suportadas.

O alvo é obrigatório, não pode ser transformado e não pode ter vazios no original das linhas conservadas, mesmo que a limpeza os tenha preenchido. Divisões aleatórias exigem remoção de duplicados. Índices das linhas originais são conservados e verificados como disjuntos e completos.

Imputação por média/mediana e normalização de colunas numéricas selecionadas são ajustadas apenas no treino. Parâmetros aprendidos, semente, plano, contagens e SHA-256 de cada partição ficam registados. As transformações numéricas usam ponto flutuante de 64 bits; células sem transformação conservam o texto original. Não é inferido um intervalo de segurança para horizontes de previsão nem é garantida representatividade de classes no modo agrupado.

A divisão respeita sessão, expiração e quota, e rejeita revisões antigas. Repetir a limpeza invalida todas as partições anteriores. O original permanece intacto.

Verificação: nove testes de backend passaram (incluindo aprendizagem apenas no treino, reprodutibilidade, classes pequenas, unidades, alvo inválido, precisão sem transformação, persistência e invalidação); dois percursos desktop/mobile passaram.

Referência metodológica: [fuga de informação](https://scikit-learn.org/stable/common_pitfalls.html), [grupos](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html), [tempo](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html). Implementação própria em Python; estes princípios não representam uso dessas classes.

[Visita guiada](../visita-divisao.md). Branch `issue/24-divisao-treino`.
