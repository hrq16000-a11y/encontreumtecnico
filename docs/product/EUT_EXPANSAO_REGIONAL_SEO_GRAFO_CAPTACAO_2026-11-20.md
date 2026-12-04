# EUT — Expansão regional, SEO em rede e captação de profissionais
Data de referência: 2026-11-20. Fonte comercial: mensagem de recrutamento fornecida pelo proprietário neste atendimento. Status: plano de implantação; somente o primeiro bloco de captação está codificado nesta PR.

## Objetivo e evidência
- Prioridade empresarial: gerar cadastro simples e completo de técnicos e registrar a necessidade do cliente por serviço + município, sem induzir disponibilidade inexistente.
- Proprietário relata cerca de **300 demandas por dia** na operação/rede. Esse número **não foi conciliado com dados do EUT**; não exibir como prova social, taxa de atendimento ou estatística do site até existir fonte, período, deduplicação e consentimento adequados.
- O chamado de recrutamento não comprova que já há técnicos elegíveis nem pedidos persistidos nas 65 cidades. A lista é referência de expansão, não dado técnico do Supabase.
- Abrangência contínua pedida: **PR, SC, RS, SP e RJ inteiros**. Relação nominativa: **65 municípios em outras 18 UFs**, preservada abaixo. Não equiparar "Região Sul toda" a 3 municípios.
- "Cachoeirinhas, TO" aparece literalmente no comunicado; IBGE registra **Cachoeirinha/TO** (referência oficial https://www.ibge.gov.br/cidades-e-estados/to/cachoeirinha.html). O site usa o nome municipal oficial; documento preserva a origem e a reconciliação. "Rio Branco/MT" existe no IBGE: https://www.ibge.gov.br/cidades-e-estados/mt/rio-branco.html. Validar demais nomes/IDs contra `eut_ibge_municipalities` antes de novas URLs de cidade.

## Inventário da mensagem — estado por estado
- **AL (3):** Arapiraca; Campo Grande; Jundiá.
- **AM (4):** Barreirinha; Benjamin Constant; Careiro; Manaus.
- **AP (1):** Macapá.
- **BA (2):** Alagoinhas; Ilhéus.
- **CE (5):** Cascavel; Barreira; Campos Sales; Iracema; Viçosa do Ceará.
- **ES (10):** Vitória; Vila Velha; Águia Branca; Anchieta; Boa Esperança; Cariacica; Ibitirama; Itapemirim; Presidente Kennedy; Serra.
- **GO (5):** Itumbiara; Caldas Novas; Divinópolis de Goiás; Goiânia; Valparaíso de Goiás.
- **MA (3):** Jatobá; Montes Altos; Vargem Grande.
- **MG (9):** Belo Horizonte; Betim; Campo Belo; Diamantina; Governador Valadares; Juiz de Fora; Montes Claros; Teófilo Otoni; Ubá.
- **MS (2):** Campo Grande; Dourados.
- **MT (2):** Rio Branco; Sinop.
- **PB (2):** Alagoinha; Bayeux.
- **PE (3):** Barreiros; Caruaru; Jaboatão dos Guararapes.
- **PI (3):** Teresina; Parnaíba; Parnaguá.
- **RN (2):** Mossoró; Viçosa.
- **RO (1):** Vilhena.
- **SE (4):** Aracaju; Laranjeiras; Pinhão; Salgado.
- **TO (4):** Cachoeirinhas [nome recebido; oficial Cachoeirinha]; Monte do Carmo; Taguatinga; Palmas.

## Estado real examinado no repositório
- `src/routes/cidades.$uf.$cidade.tsx`: SSR/canonical para cidade apenas quando `getSeoCity` retorna perfis elegíveis; sem perfil, o loader responde 404.
- `src/lib/public-seo-graph.functions.ts`: confere elegibilidade pública e monta cidades/categorias, descartando resultados ausentes, privados, suspensos; não alterar esta barreira para fabricar cobertura.
- `src/lib/public-sitemap-index.ts` + `sitemaps.*`: índice e sitemaps base/cidades/categorias/técnicos. `cidades` contém somente municípios com pelo menos um perfil público elegível. `/cobertura` já pertence ao sitemap base.
- `src/components/public-seo-discovery.tsx`: interliga perfil, cidade, categoria e serviços; não é correto dizer que o grafo inexiste. Ligações **guias → categorias → cidades → perfis → serviços → regiões** ainda requerem auditoria de completude.
- `src/components/home-public-proof.tsx`: até três perfis públicos elegíveis, carregados ao visualizar; zero avaliações/depoimentos falsos. A seção pode estar vazia quando a consulta falha ou não existem perfis.
- `src/components/home-community-invite.tsx`: banner público + pop-up após 11 segundos, com proteção de privacidade, foco e sessão. Verificar visibilidade real, frequência e conversão em navegador; não declarar inexistente sem QA.
- `src/components/sponsored-public-slot.tsx`: publicidades aprovadas por RPC; se não houver campanha, mostra convite para anunciante. `src/components/adsense-public-unit.tsx`: unidade condicionada ao consentimento e flag; exibição real depende de aprovação/preenchimento do provedor.
- `src/components/adsense-loader.tsx`: publicidade limitada a rotas públicas elegíveis; anúncios em formulários/contas privadas e overlays intrusivos não são meta.

## Primeira entrega desta PR (sem dependências, SQL ou nova página thin)
1. Home: chamada visível para cadastro gratuito de técnico e link navegável para localidades listadas.
2. /cobertura: seção de recrutamento agrupada por UF; 65 buscas filtradas por cidade/UF; CTA de cadastro; declaração explícita de que a lista não representa disponibilidade/contagem de pedidos.
3. Testes sintéticos de integridade e conversão de links, incluindo duas cidades com homônimos/ambiguidade. **Não houve alteração nos 65 municípios do banco.**
4. /cobertura permanece no sitemap já existente; **nenhum `/cidades/... ` sem técnico foi indexado à força**, nenhuma regra de moderação mudada.

## Fases seguintes — backlog de execução independente
### P0 — demanda/cadastro e prova quantitativa
- Instrumentar o funil existente: etapa de entrada, município IBGE, categoria/serviço, envio consentido, erro seguro e confirmação de ticket. Registrar agregações sem telefone nem nome em analytics públicos.
- Confirmar com dados reais as demandas **recebidas / únicas / concluídas / sem resposta / convertidas em cadastro** por cidade e dia. Distinguir rede externa, mensagem do grupo e pedidos do EUT. Jamais publicar "300/dia" sem trilha.
- Auditoria ponta a ponta 390/1440: Home → busca por serviço/cidade → sem resultados → pedir ajuda → confirmação; Home → cadastro técnico → rascunho → revisão → perfil. Sem reabrir OTP como tema deste projeto.
- Atribuição por campanha: cada CTA, publicidade e orgânico com UTM preservada sob consentimento; conversões por município/serviço; não registrar números privados na camada pública.

### P1 — páginas indexáveis que têm valor
- Para cidades com técnicos: `/cidades/{uf}/{slug}` com resposta HTTP 200, canonical, SSR, perfis elegíveis, categorias oferecidas, serviços pertinentes, orientação local original e CTA de solicitação; gerar links recíprocos e sitemap elegível.
- Para cidades sem técnico: não emitir página de "profissionais disponíveis"; disponibilizar busca filtrada e captação de cadastro/necessidade. Se houver demanda real e conteúdo exclusivo útil (não duplicado), estudar página editorial útil e indexação caso a caso; até lá, **noindex e fora do sitemap**.
- Expansão de grafo de navegação com links HTML `<a href>` SSR e breadcrumbs: Home ↔ Cobertura ↔ Cidades ↔ Categorias ↔ Serviços ↔ Guias ↔ Perfis, sob relevância contextual, sem links artificiais e sem expor privados.
- SEO: robots e meta index apenas em páginas canônicas substantivas; sitemaps segmentados já existentes, `lastmod` verdadeiro, 200/301/404/noindex coerentes, sem páginas de filtros duplicadas e sem entradas órfãs; monitorar Google Search Console (indexadas x enviadas, impressões, cliques e páginas excluídas).
- Guia original por categoria e problema comum com orientações práticas locais, segurança e links para serviços. Não copiar texto de concorrentes ou multiplicar templates vazios.
- O Google enquadra doorway/scaled content e listagens artificiais de cidades como spam potencial: https://developers.google.com/search/docs/essentials/spam-policies . Sitemap facilita descoberta, **não garante indexação**: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap .

### P1 — Home, social proof e conversão
- Reorganizar a Home em entradas "Preciso de técnico" e "Sou profissional", busca município + serviço com digitação simples, cidade/região base, indicação quando não existe oferta, CTA para pedir ajuda sem pagar antes de saber as condições; testar UX mobile 390 e desktop 1440.
- Prova social **verificável**: perfis realmente publicados e autorizados; contadores apenas com consulta agregada/auditada; depoimentos de clientes apenas com consentimento e procedência; nunca estrelas fictícias, técnicos falsos, "ao vivo" simulado ou fotos geradas representando pessoas reais.
- Banners editoriais não invasivos: chamada regional e convites para cadastro/ajuda; pop-up existente deve ter limite de sessão, fechar/Escape, não cobrir campo nem botão sticky, não ser modal intrusivo, respeitar reduzido movimento. Medir CTR e conversão de banners/callouts antes de adicionar outros.
- Usar Triider/GetNinjas apenas como referências de estrutura de descoberta e cadastro, **não copiar sua marca, conteúdos nem cobrança**. EUT mantém contato direto, sem leilão ou intermediação financeira. Referências: https://www.triider.com.br/como-funciona e https://www.getninjas.com.br/central-de-ajuda/geral/quem-somos/como-funciona-o-getninjas .

### P2 — publicidade distribuída por contexto
- Mapear slots públicos por tipo de página `home.content_1`, `search.top`, `services.content_1`, `city.content_1`, `category.content_1`, `guide.article_inline`, `profile.related`; verificar quais contratos estão implementados e quais exigem SQL/admin antes de ativar. Não anunciar a todos como ativos.
- Segmentação de patrocínio por município IBGE, UF/região, categoria/serviço; fallback seguro sem patrocinador; campanhas com vigência, motivo de aprovação e auditoria administrativa. Não revelar telefone privado.
- AdSense responsivo somente em páginas públicas com consentimento/configuração aplicável, bem separado do conteúdo, nunca substituindo CTA crítico, menus ou formulários. Google: https://support.google.com/adsense/answer/1346295?hl=en e https://support.google.com/adsense/answer/1282097?hl=en-en .
- Não usar intersticiais de anúncios que atrapalhem navegação. Publicidade precisa de rótulo explícito; usuários com bloqueador/sem consentimento devem poder usar o site normalmente.

## Gates de aceite por rodada
- Cadastro técnico e funil navegáveis em 390/1440 e teclado; foco/legibilidade; links corretos; hidratação SSR; sem rolagem horizontal.
- SEO HTTP real: robots/canonical, XML válido, links internos rastreáveis, 200 para página legítima, 404 para inexistente, nenhum perfil suspenso e nenhum telefone privado.
- Anúncios consentidos e identificados, sem interferência em CTA e sem violação de privacidade.
- CI direcionado + build + TypeScript + gates de privacidade quando afetados, SHA exato, publicação única e verificação READY, somente após homologação.
- Sem SQL, RLS, dados, importações, suspensos, Pioneiros, banners de anunciantes ou flags de produção nesta primeira PR.


---

## Adendo operacional — Field Service Sul (04/12/2026)

**Checkpoint:** `EUT-FIELD-SERVICE-SUL-20261204-R1` • Fonte: convocação de recrutamento para atendimento em campo de um acionador, compartilhada pelo proprietário em 04/12/2026. Identidade e mensagens privadas preservadas fora do repositório público. A solicitação busca recursos nas cidades **ou proximidades**; não informa volumes por cidade, especialidades, SLA, valor, contratos ou ordens de serviço confirmadas.

### R1 — inventário e captação territorial

| UF | Menções recebidas | Municípios canônicos |
| --- | ---: | ---: |
| PR | 91 | 90 |
| SC | 97 | 97 |
| RS | 110 | 110 |
| Total | 298 | 297 |

Reconciliação de cada nome/UF/ID com `data/municipios-ibge-20261110.csv`, sem serviço externo nem mudança no catálogo:
- `Piçarras/SC` → **Balneário Piçarras/SC**, IBGE 4212809.
- `Porto União/PR` → **Porto União/SC**, IBGE 4213609, já incluído na lista SC. União da Vitória/PR continua distinta.
- `Herval d’Oeste/SC` → **Herval d'Oeste/SC**, IBGE 4206702.
- `Santana do Livramento/RS` → **Sant'Ana do Livramento/RS**, IBGE 4317103.
- 297 IDs distintos; homônimos de UFs diferentes não são fundidos. Mantida a campanha de 20/11 com 65 cidades em 18 outras UFs e abrangência contínua PR/SC/RS/SP/RJ: 362 cidades nominadas distintas entre as duas listas.

### Entrega técnica e limites

- `src/lib/field-service-recruitment.ts`: lista datada, nome oficial, UF e ID do catálogo municipal, sem alterar cobertura de técnicos; filtro textual tolerante a acentos/apóstrofos.
- `src/components/recruitment-coverage-callout.tsx`: seção existente em `/cobertura#field-service-sul`, 3 grupos recolhíveis por UF, filtro por cidade, links para busca canônica com cidade/UF inequívocas, CTA de cadastro já existente e acesso ao painel do profissional para revisar cobertura. Preserva a campanha histórica e os CTAs anteriores. Apresentação funcional, sem dependências, sem novo motion, sem redesign da rota.
- Testes unitários e do componente cobrem 297 IDs contra o CSV, 362 links, grafias populares, Porto União, filtragem, ausência de resultados e rotas canônicas. Validação de integridade do inventário feita antes do commit; execução do CI e QA hospedada dependem de evidência do SHA da PR.
- As listas são **prioridade editorial de recrutamento**, não pedidos, ofertas, métricas de prestação, vínculos contratuais ou disponibilidade. Não alimentar perfis, contagem pública de oferta, ranking, campanhas financeiras ou sitemap de cidades a partir dessa lista.
- Base main inspecionada: `f8aac76fa4416f7521a95cf0f9b43639d355faac`; Vercel Production READY verificado: `689aaf980e4dfb636696f0859707bf333e62300d` (V4.2a, `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe`). Os blobs existentes de cobertura e componente coincidem com o READY. #483/#630/#641/#643/#439/#668 sem sobreposição nos arquivos desta entrega na inspeção. Preservar LPs congeladas, Home, funis, CRM, Supabase e regras de contato.
- Estado no commit: implementação em branch isolada, CI/homologação/integração/publicação ainda não confirmadas. Não promover main divergente; depois dos gates, transportar somente os arquivos de runtime desta PR sobre o READY vigente na janela coordenada de release. A fila de continuidade é #306.

### R2 — inteligência de cobertura real (pendente)

Reutilizar administração 360°, diretório e `operational-coverage.ts`, não criar um cadastro paralelo. Para cada município (ID IBGE), comparar com profissionais públicos elegíveis por modalidade de campo e especialidades reais; separar **cidade-base**, **cidade de cobertura explicitamente declarada**, **estado inteiro declarado**, **raio/proximidade de referência que exige confirmação** e **nenhum elegível encontrado**. Contar pessoas/perfis distintos segundo a identidade canônica; não usar DDD, IP, bairro inferido ou proximidade como cobertura comprovada. Exibir ao único administrador filtros UF/município/especialidade, elegíveis, cobertura declarada, pendência de confirmação e lacuna de captação, com data da consulta e ação para cadastro/atualização. Em erro de consulta, mostrar indisponibilidade de dados, nunca zero fictício. Não transferir contatos privados nem alterar dados de produção por coleta automatizada.

Para Field Service, aproveitar o contrato de perfil operacional existente: cidades atendidas, raio, modalidades (presencial no cliente), deslocamento/viagens, ferramentas/equipamentos, janela de disponibilidade, ETA, custos de deslocamento e especialidades efetivamente declaradas. Não assumir informática, rede, telecom, impressoras, eletrônica ou outras especialidades a partir da convocação genérica: registrar apenas as selecionadas pelo acionador e pelo técnico. Solicitar atualização voluntária; nenhum cadastro duplicado, divulgação de telefone ou alerta sem consentimento.

### R3 — acionadores e demandas empresariais (pendente)

Aproveitar o papel de cliente/empresa e a triagem/CRM existentes, não criar marketplace ou leilão, novo papel/banco/painel ou intermediação automática. Uma empresa/acionador poderá informar localidade(s), periodicidade, atividade/escopo, equipamentos, janela, urgência, requisitos técnicos, documentação necessária, deslocamento e quantidade de profissionais quando conhecidos; classificar cada necessidade e registrar apenas após revisão/consentimento. Encaminhamento e negociação direta segundo a regra comercial vigente (cadastro técnico gratuito, contato protegido); eventual contratação e pagamentos são entre as partes. Não inventar tarifa B2B, modalidade de pagamento, exclusividade, vínculo com o acionador ou SLA. Novas regras comerciais, notificações, dados, RLS, integrações e migrations dependem de escopo e autorização específicos.

Operação recomendada: demanda recebida → validada → comparação territorial → captação de lacunas → profissionais aptos interessados (consentidos) → contato autorizado → acompanhamento real. Não disparar mensagens a terceiros, publicar lista nominal nem transformar recrutamento em OS fictícia. Priorizar municípios demandados por critérios comprovados de lacuna e recorrência, não origem de cadastro nem volume suposto. Encerrar/renovar campanha ao confirmar vigência com o acionador; campanha histórica permanece referência sem garantir vaga. Medir captação e cobertura somente com dados reais, separar busca de cadastro, contato autorizado e contratação efetiva.


### Achado de produção e correção adicional no escopo R1 (04/12)

Consulta real, sem login, em https://www.encontreumtecnico.com.br/cobertura na versão V4.2a READY: **512 perfis no catálogo público**, **7 perfis agrupados por cidade-base**, **7 localidades**. Apenas Tubarão/SC coincide exatamente com a lista nova; Jardim Alegre/PR não é município demandado e a região metropolitana de Porto Alegre/RS não pode ser convertida em município. Isso NÃO prova falta de 296 municípios ou ausência de campo nos demais 505 perfis; a lista exibe apenas a cidade-base agrupável, não o alcance declarado nem a modalidade. Não publicar novas contagens antes de reconsultar a release.

Causa técnica reproduzível em código: `groupPublishedCoverage` rejeitava qualquer slug contendo 8 ou mais dígitos pelo mesmo filtro usado para texto livre. A RPC administrativa canônica gera `tecnico-` + UUID sem hífens (contrato `docs/sql/eut-signed-technicians-public-catalog-20261117.sql`), já reconhecido pelo grafo público e pela rota de perfil. Esse identificador legítimo pode conter 8+ dígitos. O filtro vinha excluindo perfis públicos agrupáveis por engano. Corrigida unicamente a distinção de formato reservado em `src/lib/public-coverage.ts`; a elegibilidade continua obrigatória pelo grafo e os guardas de cidade, nome, slugs não canônicos e UF permanecem. Teste de regressão usa identificadores sintéticos, duplicidade e proteção de contato. Não se presume que todos os 505 registros serão recuperados: é obrigatório medir após publicação e validar os campos de localidade antes de concluir R2. Blobs de public-coverage e seu teste também conferidos idênticos no READY e main. Nenhum acesso ou alteração no banco.


### Encerramento R1 — produção verificada em 04/12/2026

**Checkpoint final:** `EUT-FIELD-SERVICE-SUL-20261204-PR669-PR670-12FD7F38-PUBLICADO`.
- PR #669 integrada à main em `bd2b3f21a47fc928e228f58ce5c5202a3b213025`; CI do HEAD `b3127ebf` aprovado (run 47383318358).
- PR seletiva #670 integrada à branch oficial de produção em `12fd7f38f3ca943810253ceb04424444f812fb20`. Candidata `5438a491ff22c9705cf225dffbf292e441437993`, CI 47384207942 com instalação, testes e build SUCCESS; árvore idêntica à integração de release. Somente os sete arquivos do escopo, sem trazer a main divergente.
- Primeira tentativa `dpl_FyiTb247wkCfE6ScHXg3w1WnizgQ` cancelada pelo Ignored Build Step (prefixo exigido `release:`); publicação refeita no SHA oficial com prefixo permitido, sem mudar a configuração.
- **Production READY:** `dpl_7XxRjmfpk3gJkHK1f9vcRMqwHekC`, SHA `12fd7f38`, aliases oficiais .com.br e www atribuídos. Rollback: `dpl_63jvi88zWn5hgCFq4oCH5Soze4fe` / `689aaf98`.
- **QA real:** https://www.encontreumtecnico.com.br/cobertura#field-service-sul acessada sem login; campanha exibida com 297 municípios (90 PR, 97 SC, 110 RS), 65 históricos preservados. Abrir SC e digitar `picarras` retornou exatamente Balneário Piçarras/SC. Cadastro e atualização de perfil mantidos como links canônicos.
- **Resultado observado:** antes 512 perfis públicos, 7 perfis agrupados, 7 grupos; depois 512 perfis públicos, 496 perfis agrupados, 63 grupos (mais 489 perfis e 56 grupos). **451 dos 496** aparecem com o marcador Município não informado, não município validado. Outros 45 têm rótulo geográfico diferente desse marcador; região metropolitana não equivale a ID IBGE. Dos 51 perfis agrupados em PR/SC/RS, 43 estão no marcador Município não informado, 6 em cidades da convocação (Curitiba, Porto Alegre, Santa Cruz do Sul, Chapecó, Florianópolis, Tubarão), 1 em Jardim Alegre e 1 na região metropolitana de Porto Alegre. Isso não comprova elegibilidade operacional por modalidade, deslocamento, especialidade nem disponibilidade. Não inferir cidade a partir de DDD ou do nome livre; R2 deverá distinguir marcador/UF/região de município canônico e solicitar correção voluntária quando necessário.
- R1 concluída, publicada e verificada. R2/R3 continuam evoluções independentes, no escopo documentado acima. Nenhuma mudança em Supabase, dados, preços, LPs, DNS ou Lovable.
