# Issue #25 — Dicionário e anotação

O utilizador documenta título, tarefa, alvo, finalidade, autoria, limitações e possíveis enviesamentos. Cada coluna tem significado, tipo declarado, unidade e papel. Classificação exige documentar exatamente as classes presentes, sem rótulos inventados. A interface usa campos de preenchimento para as classes.

Metadados da fonte são conservados num bloco separado, definido pelo servidor. As anotações são identificadas como conteúdo do utilizador e não substituem licença, origem ou checksum. Tarefa/alvo devem coincidir com a divisão guardada. O dicionário deve corresponder às colunas atuais.

Existe histórico privado, com versões consecutivas, datas e proteção contra alterações concorrentes. A edição cria nova versão sem apagar a anterior. Há limite de 20 versões por preparação, 16 KiB por anotação e 64 MiB globais para anotações. É possível consultar histórico após expiração, mas não alterar dados expirados. A eliminação da preparação elimina também o histórico.

A migração 0004 cria preparation_annotations. A estrutura mapeia campos/tipos para Croissant e contexto de utilização para a documentação do pacote na issue #26. A anotação não garante qualidade científica, ausência de enviesamento ou correção de rótulos; conserva a descrição explícita do utilizador.

Verificação: dois testes de backend verificam coerência, histórico, isolamento e conflitos; dois percursos desktop/mobile verificam guardar, editar, recuperar após recarregar e mudar de tarefa. Build e análise estática passaram. Uma revisão independente identificou concorrência com limpeza e transição de tarefa; ambos corrigidos.

[Visita guiada](../visita-anotacao.md). Branch issue/25-anotacao-dicionario.
