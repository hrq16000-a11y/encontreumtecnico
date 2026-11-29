# IndexNow — operação controlada

**Projeto:** Encontre um Técnico  
**Data:** 29/11/2026  
**Estado:** implementação preparada; submissões externas permanecem manuais.

## Objetivo

Notificar mecanismos participantes do IndexNow somente sobre URLs públicas específicas que foram adicionadas ou atualizadas. O envio não substitui o sitemap, não garante rastreamento, indexação, posicionamento ou recomendação por IA.

## Verificação do domínio

- Chave pública: `6e08c430d13f64db42ca7f4869674b1d`.
- Arquivo: `public/6e08c430d13f64db42ca7f4869674b1d.txt`.
- URL de verificação: `https://www.encontreumtecnico.com.br/6e08c430d13f64db42ca7f4869674b1d.txt`.
- O arquivo contém somente a chave. Ela não é uma senha: o protocolo exige que o mecanismo de busca consiga lê-la publicamente.
- O script confere o conteúdo do arquivo público antes de cada envio.

## Proteções do envio

O script `scripts/submit-indexnow.mjs`:

1. Aceita apenas HTTPS no host canônico `www.encontreumtecnico.com.br`.
2. Rejeita query strings, fragmentos e rotas privadas/operacionais.
3. Deduplica URLs e limita cada execução a 100 URLs.
4. Lê o índice `/sitemap.xml` e todos os sitemaps filhos publicados.
5. Só envia URLs que constem nos sitemaps públicos atuais.
6. Confere a chave pública e realiza um único POST ao endpoint global do IndexNow.
7. Aceita HTTP 200 ou 202 como recebimento, sem declarar indexação concluída.

Não há cron, envio automático por cadastro, submissão de todo o sitemap, nova integração paga ou alteração de banco. O envio é acionado explicitamente por operador.

## Uso manual

Após a chave estar publicada e acessível, execute:

```bash
node scripts/submit-indexnow.mjs \
  "https://www.encontreumtecnico.com.br/servicos/computadores" \
  "https://www.encontreumtecnico.com.br/guias"
```

Também é possível fornecer várias URLs por linhas em `INDEXNOW_URLS`. Cada lote deve conter somente páginas que realmente mudaram e já estejam presentes nos sitemaps atuais.

Se uma URL não estiver no sitemap, o script interrompe o lote inteiro antes do POST. Não force o envio: confirme primeiro se a página é pública, canônica, indexável e realmente publicada. URLs removidas não são cobertas por este fluxo; exclusões exigem procedimento separado e revisão explícita.

## Validação e evidência

- Testes unitários simulam sitemap, arquivo de chave e endpoint; não fazem chamadas externas.
- A publicação deve confirmar HTTP 200 para o arquivo de chave no domínio oficial.
- Um envio real só deve ocorrer após confirmar as URLs alteradas e sua presença no sitemap de Production.
- HTTP 200/202 significa que o endpoint recebeu a notificação; não comprova indexação ou ranking.

## Referências oficiais

- https://www.indexnow.org/documentation
- https://www.indexnow.org/pt_br/faq
- https://www.bing.com/indexnow/getstarted
