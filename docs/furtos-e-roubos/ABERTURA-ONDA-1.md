# Abertura da onda 1 ao Google — /furtos-e-roubos

Lista única: `src/lib/furtos-roubos/ondas.ts` (`ONDA_ATUAL`). Página na lista = `index, follow` e presente em `/furtos-e-roubos/sitemap.xml`. Qualquer outra página do piloto = `noindex, nofollow`. Cartões (`/furtos-e-roubos/cartao/...`) continuam com `X-Robots-Tag: noindex, nofollow` (cabeçalho em `next.config.js`).

- **Expandir:** editar só `ONDA_ATUAL` (e `DADOS_ATUALIZADOS_EM`, se os dados forem regerados). Decisão do Marcos (19/12/2026): a onda 2 só sai depois de 1 mês de medição da onda 1.
- **Voltar tudo a noindex:** esvaziar `ONDA_ATUAL` (`[]`), merge e deploy; o sitemap da seção fica vazio.
- **Reverter o PR inteiro:** `git revert -m 1 <hash do merge>` em branch nova, PR e merge (sem force push); ou "Promote to Production" do deploy anterior na Vercel.
- O sitemap da seção NÃO está no `robots.txt` (não alterado): é enviado pelo Search Console.
