# Segurança e retenção — visita guiada

## Corrigir uma importação inválida

O ecrã seguinte foi capturado na aplicação Docker local com um CSV de teste inválido. O erro é apresentado sem revelar detalhes internos; o cookie de sessão conserva-se para permitir uma nova tentativa. Não contém dados privados de utilizadores.

![Erro de validação na aplicação local](images/seguranca/01-validacao.png)

## O que foi verificado

A captura guarda apenas os atributos HttpOnly/SameSite do cookie, nunca o seu valor. A resposta privada tem Cache-Control private, no-store. O servidor publica os limites efetivamente configurados. Os testes verificam ainda isolamento entre sessões, rejeição de downloads expirados e remoção das amostras no navegador quando o prazo termina.

A expiração da interface foi testada em desktop e mobile com uma resposta cujo prazo foi encurtado exclusivamente no teste. A rotina real conserva a configuração de 24 horas. Os limites e a operação local estão descritos no registo da issue 27.
