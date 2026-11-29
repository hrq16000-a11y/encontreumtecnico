# Home oficial — reformulação orientada ao problema (29/11/2026)

## Escopo autorizado
A LP4 é referência de direção visual e navegação, não fonte a editar. **LP2, LP3 e LP4 permanecem congeladas**: rotas, componentes, assets e canonical próprios intactos. A única página operacional reformulada é `/`; não deletar a LP3 histórica nem promover uma LP como Home. Sem Lovable/Max, novas dependências, SQL, mudanças de DNS, dados, pagamento, anúncios, credenciais ou contatos privados.

## Três etapas de implementação
1. Console do cliente: duas abas acessíveis; a inicial reutiliza o `ProblemAssistant` (textarea livre, triagem existente, sugestão e confirmação). A alternativa usa a busca de serviço/especialidade existente. Cidade e UF ficam no controle compartilhado e corrigível, GPS somente mediante ação. Preserva rascunhos e busca nacional. A descrição não vai para a URL.
2. Conteúdo: sete blocos editoriais — hero, especialidades assimétricas (catálogo ativo), matriz de três modalidades declaradas, perfis públicos reais, transparência, suporte contextual, cobertura regional junto ao rodapé. As duas fotos e ilustrações existentes permanecem. Os espaços publicitários previamente autorizados continuam intactos.
3. Validação e publicação: testar 390/1440, teclado, restauração, filtros, modalidade, FAQ, SEO e guardas de privacidade. Verificar CI, SHA da base de produção, rollback e somente uma publicação quando todos os gates aplicáveis passarem.

## Remoções da rota / (não dos arquivos compartilhados)
CanaisDeAtendimento, ValuesSection, StepsSection, FindOneSection, JoinNetworkSection, CtaBand, HomeTechnicianJoin, HomeCommunityInvite, expansão nacional. A antiga duplicação CategoryGrid/ilustrações foi consolidada; transparência operacional substitui o longo bloco de aprovação; os CTAs de cadastro duplicados cedem lugar ao cadastro no hero e às entradas de conta já existentes no rodapé. A FAQ continua disponível em /faq e no modal da Home. O único CTA de orientação aciona o funil gerenciado existente, não um contato externo.

## Dados reais e limites
`useActiveCategories` / `useActiveServices` preservados. Cobertura é consulta somente leitura ao mesmo snapshot elegível, deduplicado e catalogado usado no SEO. O servidor devolve apenas contagens por especialidade ativa e total da cidade-base IBGE/UF exata; a consulta só acontece perto da seção visível, e falhas/ausência de evidência são diferenciadas de zero. Não confundir cidade-base com cobertura declarada, oferta ou disponibilidade. Contagem de uma página limitada de resultados não é utilizada como total.

## SEO, performance e segurança
Head original preservado byte a byte: Organization, WebSite, canonical e metadados. Não alterar sitemaps ou snapshots das LPs. Imagens existentes com dimensões e carregamento tardio abaixo da dobra. Não prometer valores de LCP/TBT sem medições comparáveis. Não rebaixar gates: atualizar somente expectativas editoriais explicitamente substituídas e adicionar testes interativos e de contagem. Sem cadastro ou solicitação fictícia em produção.
