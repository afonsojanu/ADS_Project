# Issue #30 — Demonstração Docker local

O grupo escolheu execução local com Docker. A porta publicada está limitada a 127.0.0.1; não foi criado alojamento ou conta externa. HTTPS não se aplica a esta demonstração local.

As imagens Python, uv, Node, Nginx e PostgreSQL estão fixadas por digest. uv.lock e package-lock.json fixam as dependências. A porta pode ser configurada por ADS_WEB_PORT; migrações e healthchecks fazem parte do arranque.

## Ensaio de instalação e recuperação

Foi usado um checkout separado e limpo do commit e68d73c, sem .env, node_modules ou .venv. O projeto Docker ads-clean-validation publicou apenas a porta 5181, sem usar o volume ou a base da demonstração principal.

Os três serviços ficaram saudáveis. A API confirmou prontidão e a migração 0004_preparation_annotations. Uma coleção criada por HTTP foi recuperada com o mesmo cookie depois de reiniciar a base e a API. pg_dump produziu uma cópia de 25 463 bytes; pg_restore recuperou-a numa base separada, com duas coleções de teste verificadas. Não foi substituída a base de trabalho.

O script scripts/verify-installation.py e o registo images/instalacao/verificacao.json identificam checkout, ambiente e resultados. A primeira tentativa de recuperação detetou a omissão da porta alternativa no script; a configuração foi corrigida e o ensaio completo passou.

[Operação e backup](../operacao-local.md). [Visita guiada](../visita-instalacao.md). O ensaio de outro membro do grupo fica registado na issue 31, sem inventar uma execução humana.
