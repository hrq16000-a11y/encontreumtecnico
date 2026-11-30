# A2 — QA real de ações em lote do diretório técnico

Este gate usa GoTrue, PostgREST, PostgreSQL, SDK e o componente real com os 91 arquivos de migração do replay descartável #595, fixado no commit `decb002946b401b6b4a6b5453555c7321e5057f4`. A prova não demonstra paridade integral do Supabase hospedado; nenhuma migração aplicada no remoto. Serviço local somente; chave service-role local restrita ao seed de Auth no Node, nunca entregue ao navegador. Todas as mutações UI usam JWT do admin sintético.

Fixtures fictícias: três grupos de quatro fichas (registro administrativo, portal, histórico WordPress e candidato à importação), admin, cliente e técnicos sintéticos. Chromium 390/768/1440: arquivar/suspender, restaurar/reativar, importar origem exata, ignorar operação incompatível, recibo por ficha, releitura/auditoria independente, recusa anon/não-admin, conflito de revisão real e ausência de retry, logout e privacidade. O script recusa endpoints externos e destrói o stack. Não faz escrita hospedada, não usa dados reais nem autoriza release de main.


**Semântica do replay:** em `20261114040437_admin_technician_registry_additive_20261114.sql`, restaurar uma ficha de registro limpa `archived_at` mas mantém `admin_active=false`. O gate assertará esse estado exato, não uma reativação presumida. A proposta versionada em docs/sql tem semântica de restauração de estado anterior e pode divergir do replay; a UI verifica o estado retornado/reconsultado sem impor uma das versões. A1.9 continua exigindo paridade integral antes de qualquer ativação remota.


## A2 — acréscimo de categoria em lote

Mesma RPC existente `eut_admin_technician_record_save`, pela origem e source_id exatos e revisão otimista. Somente acrescentar uma categoria ativa, sem remover categorias/serviços, sem criar conta/contato ou alterar autorização, status, localidade ou modalidade. Registro arquivado/demo, categoria já presente, catálogo indisponível e fontes sem ficha editável ficam inelegíveis. Auditoria individual recebe motivo administrativo com marcador explícito da categoria acrescentada; o contrato atual não grava um ID agregado persistido nem o array completo de classificações no evento. O recibo verifica identidade, revisão, campos e estado devolvidos e reconsultados. QA amplia os três viewports com seis atualizações persistidas, seis incompatíveis ignoradas, repetição sem escrita, preservação de modalidade real, categoria/serviço/localidade, estados ativo/inativo e contatos, sem mudar o replay. Não implica publicação nem paridade hospedada.

## A2 — referência de correlação na auditoria individual

Cada confirmação do lote (arquivar/restaurar/importar/acrescentar categoria) gera uma referência aleatória digit-free de 32 letras derivada bijetivamente de UUID. A mesma referência aparece no recibo e no sufixo ` [lote: ...]` de todos os motivos enviados por aquela operação; o limite de 400 caracteres inclui a categoria e o marcador, sem truncamento. O gate verifica o motivo integral e a cardinalidade por ator e referência no banco real de replay, com 27 escritas em 12 lotes confirmados e uma tentativa obsoleta sem evento. Não é ID de evento nem idempotency key, não cria uma tabela de lotes, não persiste seleção/recibo de falhas, não garante registro de tentativas incertas; não substitui auditoria agregada ou homologação hospedada. Nenhuma mudança no schema.
