# Issue #26 — Exportação normalizada

O ZIP contém original, limpeza, treino/validação/teste, índices originais, dicionário, relatório, licença declarada, proveniência, versões, semente e checksums. Os nomes internos são fixos e não derivam de caminhos fornecidos pelo utilizador. Limites: 64 MiB de conteúdo e 32 MiB de ZIP.

Croissant 1.0 descreve cada CSV como FileObject com SHA-256 e cada coluna como Field com tipo, significado e extração por nome. A biblioteca oficial mlcroissant 1.1.1 realiza validação estrutural e lê todas as linhas dos três RecordSets. A leitura usa ficheiros temporários privados mapeados localmente, sem aceitar URLs do utilizador. O contexto JSON-LD está incluído no código, sem consulta externa em tempo de execução.

A validação também compara contagens, tipos declarados e hashes com os ficheiros guardados. Tipos desconhecidos são texto. Erros bloqueiam a exportação; avisos recomendados são conservados em validation.json e comunicados na interface. Não é anunciada conformidade sem validação.

DCAT 3 é mapeado em Turtle: Dataset, Distribution, título, descrição, URLs relativas ao pacote, media type, licença conhecida e checksum SPDX SHA-256. RDFLib verifica sintaxe e a presença das três distribuições. Isto não é uma certificação universal de conformidade DCAT.

A licença original é conservada mesmo quando não existe mapeamento para uma URL conhecida; ausência continua desconhecida. Metadados da origem e anotações locais permanecem separados. O dicionário é associado às revisões da limpeza e divisão; uma alteração exige rever e guardar novamente a anotação.

O pacote inclui reproduce.py e os módulos puros necessários, sem dependências externas. O programa usa o mesmo Python major/minor, original e parâmetros; compara resultados, índices e hashes e escreve em reproduced/. Dados ou checksums divergentes causam erro. Original nunca é sobrescrito.

## Verificação

95 testes de API/persistência passaram. Os testes específicos verificam estrutura ZIP, licença desconhecida, nomes seguros, validação real sem rede, tipos inválidos, reprodução, original adulterado, isolamento e revisões antigas. Oito percursos afetados em desktop/mobile passaram após corrigir identidades dos componentes; os restantes 38 tinham passado na regressão completa.

O CSV real Zenodo 23077368 foi exportado, validado integralmente e reproduzido: 8 592 / 1 848 / 1 914 linhas. Dois avisos informam ausência de citeAs e datePublished do dataset preparado privado; não foi inventada uma citação ou data de publicação. Original e licença CC BY 4.0 conservados.

[Visita guiada](../visita-exportacao.md). Branch issue/26-exportacao-normalizada.

Fontes: [especificação Croissant](https://docs.mlcommons.org/croissant/docs/croissant-spec.html), [biblioteca oficial](https://github.com/mlcommons/croissant/tree/main/python/mlcroissant), [DCAT 3](https://www.w3.org/TR/vocab-dcat-3/). O contexto vem do exemplo Titanic oficial, acrescido dos termos equivalentProperty e samplingRate definidos no SDK 1.1.1, e língua portuguesa.


O SDK mlcroissant 1.1.1 usa a inferência CSV do pandas. A validação confirma estrutura, extração e contagens; não garante que a interpretação de cada valor seja idêntica aos CSV. Textos como `NA`, zeros iniciais e inteiros grandes exigem tipos explícitos e configuração do leitor. `validation.json` regista esta limitação. Os bytes dos CSV e a reprodução independente continuam a ser a referência dos dados preparados.
