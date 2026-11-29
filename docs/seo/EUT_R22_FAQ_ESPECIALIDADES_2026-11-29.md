# R22.1 — FAQ editorial das especialidades

Micro-rodada isolada, 29/11/2026. O catálogo contém oito especialidades com guias substantivos e quatro perguntas/respostas reais por guia (32 pares). Não criar duas perguntas artificiais para atingir a meta de seis: ampliar editorialmente em revisão futura.

- O mesmo `getGuideFaqs(guide.slug)` alimenta HTML (`details/summary`) e JSON-LD no head SSR. O grafo conserva Article, CollectionPage, BreadcrumbList e canonical existentes e acrescenta FAQPage com identidade do fragmento visível. Sem schema em categoria inexistente/sem FAQ.
- Testes Vitest no CI geral verificam serialização, campos essenciais, IDs, paridade dos pares e integração da rota; nenhum novo workflow, dependência ou serviço.
- Não há alteração de UI, banco, preços, dados de profissionais, IA paga, rotas ou funis. FAQPage não garante rich result, indexação nem recomendação por IA.
- Antes de publicar: aprovar CI/SEO do SHA candidato, partir do último Production READY, conferir diferença isolada, preservar rollback e validar HTML público das oito categorias incluindo FAQ, Article, breadcrumbs e canonical.
- Próxima R22: ampliar auditoria para JSON-LD efetivamente emitido no SSR em demais tipos de páginas, verificar FAQ editoriais e preencher lacunas reais. Outros projetos, admin, preços reais e recomendações seguem o contrato R21–30.
