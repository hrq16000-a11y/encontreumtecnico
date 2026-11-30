# A2 — QA real de ações em lote do diretório técnico

Este gate usa GoTrue, PostgREST, PostgreSQL, SDK e o componente real com os 91 arquivos de migração do replay descartável #595, fixado no commit `decb002946b401b6b4a6b5453555c7321e5057f4`. A prova não demonstra paridade integral do Supabase hospedado; nenhuma migração aplicada no remoto. Serviço local somente; chave service-role local restrita ao seed de Auth no Node, nunca entregue ao navegador. Todas as mutações UI usam JWT do admin sintético.

Fixtures fictícias: três grupos de quatro fichas (registro administrativo, portal, histórico WordPress e candidato à importação), admin, cliente e técnicos sintéticos. Chromium 390/768/1440: arquivar/suspender, restaurar/reativar, importar origem exata, ignorar operação incompatível, recibo por ficha, releitura/auditoria independente, recusa anon/não-admin, conflito de revisão real e ausência de retry, logout e privacidade. O script recusa endpoints externos e destrói o stack. Não faz escrita hospedada, não usa dados reais nem autoriza release de main.


**Semântica do replay:** em `20261114040437_admin_technician_registry_additive_20261114.sql`, restaurar uma ficha de registro limpa `archived_at` mas mantém `admin_active=false`. O gate assertará esse estado exato, não uma reativação presumida. A proposta versionada em docs/sql tem semântica de restauração de estado anterior e pode divergir do replay; a UI verifica o estado retornado/reconsultado sem impor uma das versões. A1.9 continua exigindo paridade integral antes de qualquer ativação remota.
