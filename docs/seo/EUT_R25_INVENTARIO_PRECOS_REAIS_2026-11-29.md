# R25.1 — inventário das referências reais de preço (29/11/2026)

**Estado:** inventário técnico somente leitura e contrato de elegibilidade proposto. Não equivale a precificação, migration, publicação de preço ou aprovação comercial. Complementa [Rodadas 21–30](../CONTRATO_SEO_CONHECIMENTO_IA.md). O Encontre um Técnico é um diretório de indicação: contratação e negociação do serviço são diretas, não intermediação de pagamento ao profissional.

## 1. Evidência do projeto real

- GitHub `hrq16000-a11y/encontreumtecnico`, base documental `c6f875c282b8de85a16a62a3fe63ec0566130b6c`. Pesquisa de código por preço, tarifa, orçamento e referência; a busca é amostral, não prova de ausência absoluta. O route tree gerado não contém import de rota identificada por preço/orçamento/simulador. Não inventar rotas ou oferta.
- Supabase dedicado EUT: consulta read-only a `information_schema.columns`, tabelas base e `pg_namespace` nos schemas públicos e `eut_*`. Não se leram valores, usuários, leads, contatos ou orçamentos individuais. Nenhuma alteração de dados, privilégios, configuração ou migration.
- Campos monetários sinalizados: `public.eut_contact_entitlements.price_cents`, `public.eut_contact_purchase_intents.quoted_price_cents/currency`, `eut_ads.campaigns.price_cents/budget_limit_cents/currency/pricing_model`. `public.technicians.service_radius_km` é distância de cobertura, não custo. Não encontrada estrutura nominal de referência regional de preço de serviço técnico nessa inspeção.
- `src/lib/faq.ts`, `src/routes/como-funciona.tsx`, `src/lib/legal-documents.ts` e `docs/checkout-contact-activation.md` qualificam R$ 9,99 (janela comercial) / R$ 29,99 (fora) como tarifa de conveniência de acesso a contato, nunca orçamento técnico. Escopo preservado; não ativar cobrança.
- `docs/product/PERFIL_TECNICO_CONDICOES_OPERACIONAIS_2026-11-20.md` distingue condições declaradas de deslocamento/quilometragem da tarifa da plataforma. Documento/intenção não comprova persistência atual, preço de reparo nem autorização para publicação.
- `public/llms.txt` já orienta não inventar preço, prazo, disponibilidade ou diagnóstico. Nenhuma referência comercial real e auditável de custo de mão de obra/material foi fornecida ou encontrada no escopo da inspeção; não extrapolar de tarifa, anúncio, km, lead ou conversa.

## 2. Classificação obrigatória

| Classe | Origem e destino | Pode alimentar estimativa de serviço? |
|---|---|---|
| facilita contato/indicação | Política comercial e fluxo canônico de contato | Não |
| publicidade | Campanha/contrato privado | Não |
| deslocamento | Condição declarada por profissional, com escopo e evidência | Somente componente separado quando aprovado e aplicável; não generalizar |
| serviço técnico | Referência verificável representativa, serviço + contexto + unidade + vigência | Somente após revisão e validação |
| material/produto | Fonte verificável própria, unidade e condições | Separadamente, quando houver informação |
| remoto/consultoria própria | Oferta específica existente e homologada | Somente no seu escopo, sem misturar com indicação |

## 3. Contrato de próxima micro-rodada R25.2 (candidata, não DDL autorizada)

Reutilizar base dedicada e módulo administrativo editorial; não criar banco, painel ou catálogo duplicado. Definir identificação estável, histórico e estado de revisão, autor e data do servidor, categoria/especialidade canônica, município IBGE ou abrangência regional explicitamente documentada, modalidade, tipo, complexidade/urgência, unidade e moeda BRL. Valores como inteiros em centavos, intervalo min/max e referência opcional dentro do intervalo; quantias não negativas, unidade e composição explícitas (deslocamento, materiais e mão de obra separados). Não impor unidade falsa nem preencher desconhecido como zero.

Fonte: identidade do produtor/organização, URL ou evidência verificável com escopo, método e data de observação, data de revisão e validade. Qualquer documento privado permanece privado; publicar apenas referência e contexto autorizados, nunca dados pessoais, valores de clientes ou prestadores sem permissão. Guardar proveniência de revisão/arquivamento. Definir política quantitativa de suficiência com evidência por categoria/região na etapa própria; não inferir representatividade nacional de uma única cotação nem inventar mínimo de amostra.

Elegibilidade futura: apenas registro de serviço vigente e explicitamente aprovado para exposição, com fonte verificável, unidade e contexto compatíveis; valores incoerentes, vencidos, sem fonte ou contraditórios retornam indisponibilidade. Sem soma automática de unidades incompatíveis, sem média de tarifas/ads como serviço, sem extrapolação de cidade/modalidade e sem prometer orçamento definitivo. Fallback: “Ainda não há referências verificadas suficientes para estimar este serviço nesta região. Solicite orçamento ao profissional.” Sem duplicar o funil ou perguntar novamente o contexto. Nenhuma página de preço, JSON-LD Offer, simulador ou IA deve exibir faixa inexistente.

## 4. Dependência R24 e gates

R24.3: schema editorial aplicado; R24.4 segue em homologação na [PR #539](https://github.com/hrq16000-a11y/encontreumtecnico/pull/539). SHA Preview `85445f34c19613177f9c6bc83b04505d10a8806c`, cinco gates aprovados; Vercel READY `dpl_2ALQeNA8dwQJhJhG9DRTNh36UfVc`. Login Google chegou ao retorno, mas a autenticação Vercel interceptou a sessão; conta admin no app não verificada. Produção concorrente READY `bd849154e1a8b8424121aba1cf45833b66184772` preservada. Duas tabelas editoriais RLS, duas RPCs, zero entradas/revisões. Nenhum token, credencial ou dado de usuário integra a evidência. Não contornar proteção nem promover essa preview sobre release concorrente.

R25.1 é independente e fica concluída como inventário documental. R25.2 candidata SQL/testes isolados com autorização específica para qualquer aplicação real; depois UI no painel já existente, revisão de fontes reais, QA autenticado e renderização pública com gate. Não semear preços de teste em produção, ativar cobrança, contratar IA, usar Lovable/Max ou prometer valores/posicionamento. R24 permanece aberta até homologação, sem confundir cinco gates com QA real. 
