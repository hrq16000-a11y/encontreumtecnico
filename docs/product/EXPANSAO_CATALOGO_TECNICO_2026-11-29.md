# Expansão do catálogo — Encontre um Técnico (29/11/2026)

## Diagnóstico e benchmark
Produção observada em /servicos no SHA ce86cf462ee5a3bff69336c58235069d5cd91179: 10 categorias e 25 serviços ativos apresentados. TV, celular, tablet, rádio, áudio e consoles não constavam no catálogo público. O foco em eletrônicos e a busca local são a oportunidade competitiva; não copiar marcas, designs, conteúdo ou regras comerciais alheias.

Referências públicas verificadas em 29/11/2026:
- https://www.getninjas.com.br/assistencia-tecnica — eletrônicos, informática/telefonia e eletrodomésticos por equipamento.
- https://www.triider.com.br/ — contratação local e manutenção/instalação residencial; não adotar intermediação/cobrança do serviço.
- https://www.fixando.pt/assistencia-tecnica — equipamentos, TV, impressoras, dispositivos móveis e consoles.
- https://www.zaask.pt/servicos-para-a-casa — especialidades de hardware e apoio técnico.
- https://site.encontreaqui.pt/pt — referência portuguesa adicional; identidade exata de “Encontrei” informada pelo titular não confirmada.

## Rodada E1 — propostas operacionais e descoberta
O arquivo src/lib/technical-expansion.ts contém as cinco famílias e 21 propostas de serviços específicos: TVs e monitores (3), Celulares e tablets (5), Áudio e som (5), Videogames e consoles (3), Eletrônicos e equipamentos (5). Ampliação da categoria já existente Impressoras com cinco propostas adicionais (laser, jato de tinta, térmica, 3D, scanner). Total: cinco novas famílias e 26 propostas de serviço. As propostas são preparadas no painel existente; o administrador confirma a criação por meio dos formulários normais, com autorização/RLS existentes. Não inventar slugs de profissionais; não criar vínculos ou oferta por categoria textual de legado. Nenhuma migração ou SQL nesta rodada.

Pesquisa por equipamento e triagem da Home usam somente categorias realmente ativas; palavras do equipamento não serão confundidas com redes, informática ou CFTV. Ambiguidade e categoria inativa não se tornam diagnóstico ou disponibilidade. Opções específicas dependem do catálogo ativo; a localidade existente é reaproveitada. Não alterar LP2/3/4, suas rotas/arquivos ou o classificador legado compartilhado.

## Rodadas posteriores
- E2: ativar as cinco famílias e serviços prioritários com conferência de duplicatas, vínculos e escopo, mantendo oferta transparente. Registrar quais famílias têm profissionais elegíveis e quais ainda precisam de recrutamento. O painel permite ativação explícita; sem SQL sem autorização específica.
- E3: expandir eletrodomésticos (geladeira/freezer, lavadora, secadora, lava-louças, micro-ondas, fogão/cooktop, pequenos aparelhos), climatização, sistemas de energia e serviços empresariais conforme demanda e capacitação declarada. Serviços de gás, alta tensão e refrigeração exigem avaliação e qualificações pertinentes, sem instruções de reparo inseguras.
- E4: páginas editoriais completas, FAQ e links canônicos por especialidade efetivamente ativa; recrutamento e cobertura por município, sem páginas vazias e sem oferta fictícia. Comparativos não dizem que já superamos concorrentes sem métricas.

## Contrato
Home simples, categorias e serviços do catálogo canônico, cadastro e administração existentes, busca local automática e região IBGE. Modalidades: visita no endereço do cliente, coleta/reparo/entrega combinada e remoto quando viável; nunca oferecer deslocamento ao endereço residencial do técnico como padrão. Respeitar privacidade, regras comerciais e disponibilidade declarada. Após release READY, sincronizar lovable-editor por fast-forward quando não houver edições exclusivas.

## E2.1 — conferência operacional antes da ativação (29/11/2026)
- Reutiliza `EutAdminManager` e os formulários/RLS existentes. A fila de propostas mostra quantas das cinco novas famílias e dos 26 serviços estão realmente ativos, considerando identificador estável e categoria responsável ativa. A ampliação de Impressoras não conta como uma sexta família.
- Distingue ausente, oculto, pai indisponível e conflito de categoria/nome/slug; registro conflitante/oculto leva à busca do registro existente, nunca à criação ou migração automática. A criação normal também recusa nome normalizado já existente.
- O catálogo precisa retornar ambas as coleções com contagem exata e sem erro. Retorno parcial/indisponível bloqueia criação, edição, ativação e nova associação; permite recarregar. Não interpreta falha de leitura como ausência confirmada.
- Evidência anterior de produção (somente leitura): 10 categorias/25 serviços ativos, sem as cinco novas famílias nem os 26 serviços propostos; cobertura nas propostas não comprovada. Confirmar snapshot atual antes de gravar.
- QA local: 30 testes direcionados (classificador, validação existente, triagem ativa e componente com SDK mock), sem gravação real nem acesso a dados privados. Status de ativação é lido do catálogo; não mede disponibilidade regional. Nenhuma mudança nas LPs, regras comerciais, banco ou permissões. E2 segue incompleta até ativação autorizada e leitura posterior no portal, P2/P3 aguardam #595 e proteção da migração.

## E2.2a — pré-ativação conciliada, cobertura agregada (29/11/2026)
- Produção V4.1 posterior ao checkpoint E2.1: READY `7caa7bda8a4c358661924ff805a4fed772cdcf84` / `dpl_72PbMyseoJuxGSbUV7r8xCtMoS1L`; o SHA E2.1 anterior é ancestral (6 commits atrás). `lovable-editor` coincide com READY. LP4 R8 congelada preservada.
- Leitura exclusiva das tabelas canônicas `eut_service_categories` e `eut_service_types` no projeto Supabase dedicado: 10/10 categorias ativas e 25/25 serviços ativos; 0/5 famílias novas e 0/26 serviços propostos existentes. Confronto de todos os 31 identificadores e nomes normalizados pelo mesmo serviceSlug: 0 colisões exatas/normalizadas. Não confundir ausência de colisão técnica com ausência de equivalência semântica (impressoras genéricas e serviços específicos; conserto/manutenção de console precisam delimitação).
- Cobertura: contagem agregada por slug exato nas especialidades e serviços nativos, com elegibilidade canônica `eut_public_eligible_technician_ids`, e vínculos legados por `eut_legacy_profile_services.service_slug`: zero vínculos explícitos para cada uma das 5 famílias e 26 serviços, zero técnicos nativos elegíveis e zero cidades-base elegíveis nesses identificadores. Não é evidência de que nenhum profissional saiba prestar o serviço; faltam declarações/vínculos canônicos. Não atribuir especialidades por telefone, biografia ou texto legado.
- **Feito:** snapshot e conferência anti-duplicidade técnica de 31 propostas, somente SELECT agregado, sem PII retornada, sem alteração do catálogo. **Em andamento:** preparação da ativação com admin canônico E2.1 e revisão de duplicidade semântica. **Pendente:** comprovar vínculos e cobertura por família/serviço, cadastrar/ativar pela interface autorizada, verificar releitura e busca sem oferta fictícia; manter opções ainda sem cobertura não anunciadas como disponíveis. A sessão pública de /admin exigiu conta administrativa; sem homologação autenticada ou escrita. Nenhum SQL de alteração, fila Lovable, publicação ou nova infraestrutura. Próximo passo: confirmar a capacidade declarada dos profissionais e homologar cadastro/ativação no admin, com recarga integral de catálogo e sem duplicações.
