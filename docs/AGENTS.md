# Documentation governance

- Before changing discovery, triage, coverage or contextual intake, read `CONTRATO_DESCOBERTA_E_TRIAGEM_INTELIGENTE.md` and the root governance; this preserves the owner’s full specification without duplicating systems.
- In the Pilar 1 contract, distinguish source-inspected code, proposed database changes, passing tests and production verification; each requires separate evidence to avoid describing plans as delivered features.
- Keep the owner’s original specification verbatim in the contract appendix; add implementation evidence and actual paths outside that appendix so future audits preserve the source.

- LP3: `docs/LP3_HOME_CONGELADA.md`. Snapshot visual congelado; não alterar a rota nem seu namespace em evoluções de Home, salvo autorização expressa ou segurança/obrigação legal.


- Checkpoint Git/ecossistema atualizado em 30/11/2026: [ECOSSISTEMA_GIT_CHECKPOINT_2026-11-30.md](product/ECOSSISTEMA_GIT_CHECKPOINT_2026-11-30.md). Consultar este delta antes de retomar #595/#616/#619/#630/#641/#643/#664/#666; confirmar sempre HEAD/CI/deployment atuais.

- Checkpoint operacional de continuidade (30/11/2026, 16:52 BRT): [EXECUCAO_CONTINUIDADE_2026-11-30_1652.md](product/EXECUCAO_CONTINUIDADE_2026-11-30_1652.md). Atualizar os HEADs/CI/Preview antes de qualquer ação; o documento não substitui os contratos e runbooks.

- Checkpoint operacional atualizado (30/11/2026, 19:22 BRT): [EXECUCAO_CONTINUIDADE_2026-11-30_1922.md](product/EXECUCAO_CONTINUIDADE_2026-11-30_1922.md). Inclui reconsulta dos HEADs/CI, skills Emil/Reanimate, estado M1/M2/M3 e quota Vercel. Consultar antes de retomar.

- Checkpoint conciliado com os HEADs das frentes paralelas (30/11/2026, 19:27 BRT): [EXECUCAO_CONTINUIDADE_2026-11-30_1927.md](product/EXECUCAO_CONTINUIDADE_2026-11-30_1927.md). Este é o snapshot operacional mais recente; confirma CI por SHA e mantém gates de Preview, backup e autorização.
