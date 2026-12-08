# Preparação local de ficheiros grandes

O percurso completo da aplicação aceita CSV/TSV até 20 MiB e mantém originais e resultados temporários no PostgreSQL. Para ficheiros acima desse limite, a página **Preparação** disponibiliza `prepare_large.py`. O script corre no computador do investigador com Python 3.10+ e bibliotecas padrão; o ficheiro não é enviado à aplicação. O investigador deve obter o original na fonte e confirmar os direitos de utilização.

## Executar

1. Na ficha de um ficheiro grande do Zenodo, descarregue **plano de metadados** e **ferramenta local**. O plano não contém o dataset. Para um ficheiro local, basta descarregar a ferramenta na página Preparação.
2. Coloque `prepare_large.py` e o ficheiro autorizado no seu computador. Escolha uma pasta de saída que ainda não exista.
3. Execute, por exemplo:

```sh
python3 prepare_large.py --input dados.csv --output-dir resultado-ads
python3 prepare_large.py --input dados.tsv --output-dir resultado-ads-tsv --plan ads-plano-metadados.json
```

Para CSV separado por ponto e vírgula, acrescente `--separator ';'`. As frações são, por defeito, 80% treino, 10% validação e 10% teste. Pode indicar `--train 0.7 --validation 0.15 --seed 42`. Se existir uma coluna que identifica pessoas, locais ou outras unidades que não devem passar entre partições, use `--group-column nome_da_coluna`; linhas com a mesma chave ficam na mesma partição. Verifique se a estratégia de divisão é adequada ao desenho do estudo, sobretudo para séries temporais.

## O que produz

O script lê uma linha de cada vez, valida UTF-8, cabeçalho único e número de colunas, conta campos vazios e escreve `train.csv`, `validation.csv`, `test.csv` (ou `.tsv`). A escolha da partição é determinística a partir da semente e do número da linha ou da chave de grupo. Se alguma partição ficar vazia, a execução falha: ajuste a semente, as proporções ou o agrupamento. `manifest.json` regista dimensões, contagens, parâmetros, proveniência do plano e checksums SHA-256 do original e das saídas. Quando o plano declara tamanho ou checksum MD5/SHA-256, o script verifica-os antes de produzir a pasta final. Também confirma que o original não mudou durante a execução. Uma falha deixa a pasta de destino por criar.

## Limites desta via

Este percurso faz **validação estrutural e divisão**, não a preparação completa da interface: não infere tipos, não limpa valores, não ajusta transformações ao treino, não cria Croissant/DCAT nem comprova qualidade ou adequação científica. Não calcula um perfil estatístico completo e não descarrega conteúdos das fontes. O investigador deve examinar os dados e justificar as opções no estudo. A memória usada depende sobretudo do comprimento de uma linha; cada campo tem limite de 1 MiB e as saídas exigem espaço em disco. Para séries temporais, divisões cronológicas e outras políticas especiais, prepare os dados num pipeline apropriado antes do treino.
