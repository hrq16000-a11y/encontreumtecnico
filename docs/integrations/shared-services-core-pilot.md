# Piloto de catálogo do núcleo de serviços — R2

Checkpoint: ECOSSISTEMA-SERVICOS-CORE-PILOTO-R2-20261203. Issue #667.

Estado: preparação isolada, sem importação do adaptador por qualquer rota, UI, job ou funil. Nenhum atendimento real é encaminhado. Apenas catálogo sintético e credencial própria, administrada no servidor. Flag explicitamente desligada por padrão; o consumidor futuro deve preservar o fluxo local em todo resultado `local`. Sem envio de texto livre, PII, contatos, localização, ordens ou dados de clientes.

Configuração futura exclusivamente server-side: enabled, origin HTTPS aprovada, credential própria do portal, protectionBypass se necessário. Nenhum valor é incluído no repositório ou exposto via VITE. Antes de ativar: aprovar origem e escopo, provisionar credenciais separadas, verificar a autenticação real, limitar consumo, revisar regras locais e conectar por micro-PR posterior com rollback. Não usar identidade do portal enviada pelo cliente nem autorizar acesso administrativo.

Testes offline do adaptador: desativado, configuração inválida, catálogo correto, identidade divergente, duplicatas, falha de rede e negação de acesso. 7 verificações por portal em Node 24 com transporte simulado. Gates completos da aplicação e integração real estão pendentes: não fazer merge ou deploy antes de aprovação. Nenhuma alteração em banco, preço, domínio, marca, CTA ou regra comercial.
