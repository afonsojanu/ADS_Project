# Issue 71 — Português e inglês

O cabeçalho apresenta duas bandeiras lado a lado: **🇵🇹 Português** e **🇬🇧 English**. Basta carregar na bandeira pretendida; um contorno destaca a escolha ativa. Os botões têm nomes acessíveis e indicam o estado selecionado aos leitores de ecrã. A interface muda imediatamente e a preferência fica guardada neste navegador, incluindo depois de atualizar ou voltar a abrir a aplicação. A primeira visita usa português.

Branch: `issue/71-interface-bilingue`.

## Experimentar

Escolher **English** e navegar pela pesquisa, coleções, preparação, repositórios, projeto e diagrama. Menus, formulários, instruções, títulos e controlos de acessibilidade acompanham a escolha. Datas e números usam o formato correspondente.

![Página inicial em inglês](../images/idiomas71/01-inicio-ingles.png)

Mudar de língua conserva a consulta, filtros, rascunhos, ficheiro selecionado e autorização de importação. Os títulos e descrições recebidos dos repositórios, nomes de colunas e textos escritos pelo utilizador conservam o conteúdo original.

## Apresentar em inglês

As duas vistas do diagrama, explicações, percurso e exportação SVG acompanham o idioma. O SVG descarregado contém as legendas na língua selecionada.

![Arquitetura em inglês](../images/idiomas71/02-diagrama-ingles.png)

## Usar no telemóvel

O seletor mantém-se visível junto ao menu. Em ecrãs muito estreitos, a marca fica mais compacta para dar espaço aos controlos.

![Interface em inglês no telemóvel](../images/idiomas71/03-mobile-ingles.png)

## Implementação e verificação

As traduções estão num catálogo local, sem serviço externo nem conta adicional. A preferência usa `ads.language` no armazenamento do navegador; se esse armazenamento não estiver disponível, a escolha continua a funcionar durante a sessão. As rotas e contratos da API mantêm os identificadores existentes. O pacote científico conserva os dados e normas de exportação.

O build Docker e TypeScript e os oito testes unitários passaram. Os testes cobrem persistência, armazenamento indisponível, parâmetros das traduções, preservação do estado e metadados, acessibilidade e SVG em inglês. As confirmações de anotação e exportação também acompanham uma mudança posterior de língua.

A execução integrada teve 84 aprovações e duas falhas na tradução de um erro de importação. Esse caso foi corrigido e os fluxos afetados foram novamente verificados.

As capturas são da aplicação local. O registo em `docs/images/idiomas71/verificacao.json` cobre sete páginas em inglês e dez combinações de largura e idioma entre 320 e 1440 píxeis. A validação com colegas continua por realizar.

Após a correção, os seis testes específicos de idioma passaram em computador e telemóvel. Uma repetição mais ampla ficou limitada pela admissão de sessões novas do servidor local; não foram alterados os limites de segurança. O reinício simultâneo dos serviços também interrompeu essa repetição; a interface foi reposta após o servidor ficar saudável. Não se afirma uma nova aprovação integral dos 86 testes.
