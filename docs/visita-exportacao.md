# ADS_Project — Exportar e reproduzir

O CSV real Zenodo 23077368 percorreu importação, perfil, limpeza, divisão cronológica e anotação. O pacote foi então validado antes do download.

## Validar antes de descarregar

São verificados ficheiros, tipos, metadados e contagens. A descrição Croissant é lida pelo validador oficial, incluindo todas as linhas das três partições.

![Pedido de exportação](images/exportacao/01-exportar.png)

## Resultado

Foram lidas 8 592 linhas de treino, 1 848 de validação e 1 914 de teste. Os dois avisos dizem respeito a campos recomendados de citação e data de publicação do dataset preparado; não são erros de estrutura ou leitura.

![Pacote validado e descarregado](images/exportacao/02-validado.png)

## Abrir o pacote

O ZIP ADS_Dataset_Demonstracao.zip está em Downloads/ADS. Contém original.csv, cleaned.csv, train.csv, validation.csv, test.csv, dictionary.json, report.json, split_lineage.json, croissant.json, dcat.ttl, validation.json, LICENSE_SOURCE.txt e os ficheiros de reprodução.

Extrair o ZIP e executar python reproduce.py com Python 3.12. O programa recria as partições sem instalar bibliotecas e verifica todos os checksums e índices. A execução real terminou com: Preparação reproduzida; todas as partições e checksums coincidem.

A licença e a proveniência originais acompanham os dados. O dicionário é anotação local da demonstração; não é atribuído à fonte.


O SDK mlcroissant 1.1.1 usa a inferência CSV do pandas. A validação confirma estrutura, extração e contagens; não garante que a interpretação de cada valor seja idêntica aos CSV. Textos como `NA`, zeros iniciais e inteiros grandes exigem tipos explícitos e configuração do leitor. `validation.json` regista esta limitação. Os bytes dos CSV e a reprodução independente continuam a ser a referência dos dados preparados.
