# Navegação visual — cliente e prestador (29/11/2026)

## Escopo
Evoluir somente as áreas oficiais `/area-cliente` e `/area-tecnico`. Base Production READY 02733bf286a66a65266c50557599159eb5681bc3. Sem reconstruir fluxos, sem migração/SQL, sem alterar LP2/LP3/LP4, regras comerciais, indicações, SEO público ou papéis de conta.

## Contrato de navegação
- Desktop: menu lateral agrupado com ícones, descrição, destino ativo e links por hash. Celular: três atalhos principais, área atual e menu Mais áreas, sem faixa horizontal cortada. Alvos confortáveis, teclado, foco após troca e movimento reduzido; sem adicionar barra fixa por cima da ação de formulário/rodapé mobile.
- Cliente: Visão geral, Pedir ajuda (wizard atual), Meus pedidos (histórico e respostas privadas), Minha conta (identidade e recuperação). Atalho Encontrar técnico usa a busca canônica; total do histórico só aparece com consulta confirmada e escopo do usuário. Entrada com intenção regional/direta, triagem ou rascunho abre o pedido se não houver hash explícito. Salvar confirmado leva ao histórico com o feedback original; falha preserva o rascunho. Não disparar GPS/compartilhamento/solicitação ao navegar.
- Prestador: Meu trabalho (Visão geral, Solicitações, Indicações), Perfil e cobertura (Meu perfil, Regiões atendidas, Atendimento e deslocamento, Foto do perfil), Conta e segurança (Minha segurança, Cadastro anterior). Reusar os nove destinos e estados existentes, sem mudar elegibilidade ou benefícios. Banner compacto; troca de papel apenas quando o servidor já informou que a conta tem ambos.
- LP2 usa a navegação e apresentação legadas; preservar as alternativas e permissões. Não tocar nas LPs congeladas nem na Home. Nenhuma criação de registros em produção para QA.
- Validar renderização, foco/deep links, rascunho, privacidade, roles, fluxos existentes e responsividade. Distinguir testes de UI simulada, CI, Vercel READY e homologação autenticada real.
