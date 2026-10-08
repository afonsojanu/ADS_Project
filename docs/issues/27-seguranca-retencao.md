# Issue #27 — Segurança e retenção

As respostas de coleções, preparações e datasets guardados têm `Cache-Control: private, no-store`, incluindo os erros. O cookie da sessão é HttpOnly, SameSite Strict e Secure no modo de produção. Uma primeira importação inválida já conserva a sessão criada, permitindo corrigir o ficheiro sem gerar sessões órfãs em cada tentativa.

A criação de sessões é limitada a 20 por hora por endereço observado pelo backend e 1 000 sessões globais por defeito. O registo de admissão usa memória limitada e expira as entradas. A aplicação local usa um único processo; estes limites não constituem proteção distribuída para um serviço público. Atrás do Nginx local, o endereço é o do proxy e o limite é partilhado, adequado à demonstração. Sessões existentes continuam utilizáveis ao atingir o limite de admissão.

As operações de preparação usam duas posições de processamento e esperam no máximo cinco segundos por uma posição. Se ocupadas, devolvem 503 com Retry-After. Exceções e cancelamentos libertam a posição adquirida.

Os limites de upload e retenção têm máximos de 20 MiB e 168 horas; a configuração habitual continua 20 MiB / 24 horas. A interface consulta os limites do servidor. Quando o prazo termina com a página aberta, remove as amostras e desativa as operações com ficheiros, conservando os metadados. No servidor, os downloads continuam sujeitos ao prazo e a rotina de limpeza elimina os conteúdos e as amostras persistidas.

O download remoto continua restrito ao Zenodo, com validação de host, caminho, tamanho, checksum e rejeição de redirecionamentos. O SDK Croissant recebe apenas os ficheiros locais gerados pela aplicação. A aplicação Docker está ligada a 127.0.0.1; uma publicação externa exige rever a admissão, proxy, HTTPS e operação.

## Verificação

27 testes específicos de segurança, coleções, preparação e exportação passaram com PostgreSQL local. Incluem erro inicial com cookie conservado, cache privado, isolamento, expiração no servidor, limite da fila e recuperação da admissão após o prazo. A expiração no navegador é verificada num percurso com prazo encurtado na resposta de teste; não altera o relógio ou a retenção dos dados reais.

Seis percursos de navegador passaram em desktop e mobile. Dois testes de anotação passaram após incluir os metadados da origem na contagem do limite de armazenamento. [Visita guiada](../visita-seguranca.md). Branch `issue/27-seguranca-retencao`.
