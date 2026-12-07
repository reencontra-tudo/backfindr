# Expansão internacional — decisão e levantamento (07/12/2026)

Base lida: `main` em `0193822`. Só leitura. Nada foi alterado em código, fluxos do n8n, variáveis, interruptores ou dados. A decisão está em `DECISOES.md`, seção "Expansão internacional".

**Não consultado:** banco de produção, variáveis da Vercel, versão atual dos fluxos no n8n (eles têm chaves dentro e não foram abertos), painel do Mercado Pago, Meta Business. Os testes não foram executados: o que se diz sobre o comportamento vem da leitura do código.

**Marcas:** [V] verificado em 07/12/2026 · [R] registro anterior, não verificado hoje · [NV] não verificado.

## 1. Motor de distribuição (Facebook e Instagram)

Não há documento próprio com o nome "Motor de Distribuição Inteligente" no repositório. O que existe é o item "Motor de Distribuição" (BACKFINDR.md, seção 3) e a automação descrita na seção 12. [V]

| Ponto | O que há | Marca |
|---|---|---|
| Onde publica | 5 páginas do Facebook (pet, celular, bicicleta, veículo e geral) e o Instagram @backfindroficial | [R] BACKFINDR.md §12 (31/08) |
| Frequência | A cada 5 dias | [R] 31/08 |
| Onde o texto é definido | Dentro do próprio fluxo: um passo sorteia o nicho e um modelo de IA escreve o texto e gera a imagem | [R] cópia exportada em 12/06 (só nomes dos passos) |
| O que fica fixo no fluxo | Lista de nichos e identificação das páginas | [R] §12 |
| Vários idiomas | Não há parâmetro de idioma conhecido. O texto das instruções à IA não foi lido | [NV] |
| Várias contas | O fluxo ativo publica numa lista fixa. Existe uma cópia inativa ("Central de Mídia") que lê as contas de uma tabela (`media_personas`, repositório `m2r-media`), sem campo de idioma ou país | [V] esquema da tabela; [R] estado da cópia (27/10) |
| Cópia "multi-conta" pronta para uso? | Não: estava inativa, com pendências de configuração e usando um modelo de imagem já desligado pela OpenAI | [R] 27/10 |
| Última publicação real | Não conferida | [NV] |

Há também um canal no código do site: ao cadastrar uma ocorrência, ela pode entrar numa fila para o Telegram (`src/lib/socialPost.ts`). Facebook e Instagram não são enviados por esse caminho. Texto em português, um único destino configurável. [V]

## 2. @backfindrusa

| Ponto | O que há | Marca |
|---|---|---|
| Conta | "Backfindr USA \| Lost & Found", em inglês: 7 publicações, 1 seguidor, 3 seguindo | [V] perfil público, 07/12/2026 (ponto de partida para a meta de 60 dias) |
| Conteúdo | Cenas genéricas do dia a dia (carteira, chaves, fones, luva), a mais recente de 06/12. As legendas lidas não citam usuários nem ocorrências | [V] |
| Como os Reels são criados e publicados | Não há registro no repositório, nos arquivos locais pesquisados nem no Drive; os destinos conhecidos da automação não incluem essa conta | [NV] o que é manual e o que é automático |
| Facebook da versão EUA | Não conferido | [NV] |

## 3. Site em outros idiomas

Não há internacionalização. [V]

- Nenhuma biblioteca de tradução e nenhuma rota por idioma; o site inteiro declara `pt-BR`.
- Só em português: todas as telas (início, Feed, mapa, busca, cadastro, página do objeto e do QR, painel, colaborador, administração), e-mails (`src/lib/email.ts`), cartazes, textos de compartilhamento, blog, páginas de cidade, termos e privacidade. Não encontrei tela em inglês (busca no código; as telas não foram abertas uma a uma).
- Presos ao Brasil: busca de endereço limitada a `country=br` (`LocationPicker.tsx` e `api/v1/objects`), "Perto de mim" do Feed só reconhece o Brasil (`src/lib/feed/geo.ts`), exemplos de telefone com +55, valores em R$, sinais públicos e notícias só do Brasil.
- Consequência para quem está fora: pode se cadastrar, mas um endereço **digitado** não é encontrado no país dele (pode ficar sem posição ou ser posicionado no Brasil). Escolher o ponto no mapa não tem esse limite. [V no código; não testado]
- O assistente responde que o Backfindr "pode ser usado em qualquer lugar do mundo" e que "não há restrição de uso por país" (`api/v1/assistant/chat`). Isso é verdade para o cadastro; ver o item 6 sobre pagamento.

## 4. Páginas de SEO local

- `/achados-perdidos/[cidade]/[categoria]`, a partir das tabelas `municipalities` e `local_pages`; o texto é gerado por IA a pedido do administrador (`api/v1/local-pages/generate`), com instruções em português para o Brasil. [V]
- Cidade brasileira nova entra só pelo banco. [R] BACKFINDR.md §13
- Fora do Brasil não há suporte: não vi nenhum uso de campo de país, o modelo é cidade + estado, os títulos dizem "no Brasil" e os contatos de referência são de polícia estadual. [V no código; o desenho atual das tabelas no banco é NV]

## 5. Publicações automáticas e dados de usuário

| Publicação | Dados de usuário que entram |
|---|---|
| Posts de nicho no Facebook/Instagram (n8n) | Nenhum, pela estrutura conhecida: não há passo que leia o banco ou o site [R] cópia de 12/06; versão atual [NV] |
| Fila do Telegram (código), se ligada | Título escrito pelo usuário, categoria, situação, bairro e cidade, recompensa, link da ocorrência e a primeira foto. Não entram nome do cadastro, telefone, e-mail, descrição nem endereço completo [V]. Se está ligada em produção: [NV]. Não há agendamento no `vercel.json` |
| Imagem de pré-visualização e botão "Compartilhar" (a pedido da pessoa, não automático) | Título, descrição, categoria, situação, data, recompensa, foto e bairro/cidade (versão pública) [V] |
| @backfindrusa | Nenhum nas legendas lidas [V]; processo de publicação [NV] |

Atenção para a regra "sem dados de usuário fora do Brasil": a fila do Telegram usa ocorrências reais; ela não pode ser apontada para um canal de outro país. O título é texto livre e pode conter nome de pessoa.

## 6. Pagamento (Boost)

- Com os pagamentos ligados, o Boost é cobrado pelo Mercado Pago, em reais (`api/v1/boost` e `api/v1/checkout/mercadopago`). [V] O registro de 23/11 indicava pagamentos ligados (`docs/programa-colaboradores/DESENHO.md`, seção 2.3). [R]
- O Stripe do código é só de assinatura de plano, e novas assinaturas estão pausadas. [V]
- **Usuário de fora do Brasil:** não existe verificação de país. Ele vê a oferta em português e em R$ e é levado ao mesmo checkout do Mercado Pago. Se o Mercado Pago aceita o cartão ou o pagador estrangeiro: [NV].
- Portanto a regra "Boost só no Brasil" **não é imposta pelo sistema hoje**.

## 7. Inscrição de colaborador

- Pede conta no Backfindr, @nome, nome do grupo, endereço `https` do canal e aceite da política (descrição e imagem opcionais). **Não pede CPF, país nem residência** (`src/lib/colaboradores/inscricao.ts`). [V]
- O que hoje limita alguém de fora no modo teste: apenas não conhecer o endereço da inscrição (sem divulgação, fora dos buscadores) e as telas em português. A página entra no ar logo após o cadastro. [V no código; interruptor ligado desde 25/11 é R]
- A verificação manual do canal segura a liberação da comissão, não a página. CPF **ou CNPJ** só são pedidos nos dados de pagamento, junto com o saque (registrado como desligado em 25/11). [R] Pela regra provisória de 07/12/2026, o CNPJ não é aceito por ora (só pessoa física com CPF e conta no Brasil; sem MEI, empresa ou residente no exterior); o sistema ainda não impõe isso.

## 8. Página `/@nome` e painel, comparados com a regra de 07/12

**(a) Página pública** (`src/app/colaborador/[slug]`)

- Topo: nome, imagem, descrição e link do grupo (dados informados pelo próprio colaborador).
- Cada ocorrência: foto, situação, categoria, título (nomes de pessoas mascarados), bairro/cidade e há quanto tempo; o cartão abre a página pública da ocorrência.
- Primeiro as do código do colaborador; abaixo, **só as da região configurada**; no máximo 24 no total.

**(b) Painel** (`/dashboard/colaborador`)

- Por ocorrência: título (nomes mascarados), situação, categoria, data e "fora do Feed". O código vem na resposta da API, mas não aparece na tela.
- Sem nome, telefone, e-mail, foto, descrição ou local.
- Dados do próprio colaborador: nome da página, link, código curto, situação, verificação, saldo; com o saque ligado, chave PIX e documento mascarados e nome do titular.

| Diferença para a regra | Onde |
|---|---|
| Abaixo das ocorrências do código aparecem só as da região, não "as ocorrências já públicas do Backfindr" | Página |
| A inscrição não grava região; para quem se inscreve sozinho, a parte de baixo fica vazia (salvo região preenchida depois no banco) | Página |
| Mostra o **título** (texto livre do usuário), que não está na lista permitida | Painel |
| Falta bairro ou cidade | Painel |
| Falta indicar se houve "ampliar alcance" | Painel |
| "Tipo" (perdido, achado, roubado) e "situação" saem num campo só: ao devolver ou arquivar, o tipo some | Painel |
| O texto da tela e a Política §7 dizem "como já aparecem publicamente"; a regra nova é mais restrita | Painel e política |

**Atualização (07/12/2026):** as diferenças acima são tratadas no PR #230 (rascunho, não publicado).

## 9. Lacunas e o que cada uma exigiria (sem propor implementação)

| Lacuna | O que seria preciso |
|---|---|
| Publicar o mesmo conteúdo em 2 ou 3 idiomas e várias páginas, sem trabalho manual | Escolher países e idiomas; ter as contas e os acessos; destino e idioma configuráveis na automação; aviso automático de falha |
| Processo do @backfindrusa desconhecido | O Marcos informar como os vídeos são feitos e publicados |
| Site só em português | Decidir se a vitrine aponta para o site em português ou se precisa de uma página de chegada no idioma |
| Medir "cadastros vindos daquele país" | Hoje não há país no cadastro. A origem (UTM e referência) só é gravada no cadastro por e-mail e senha, não no por Google, Facebook ou link mágico. Seriam precisos um link marcado por país e a origem registrada em todas as formas de cadastro |
| Meta de 60 dias | O Marcos definir os números (seguidores e cadastros) e a data de início |
| Boost e colaboradores só no Brasil | Boost: o fundador decidiu que o sistema impede (07/12, PR #222, ver seção 10). Colaboradores: a decidir |
| Colaborador só com CPF e conta no Brasil | Respondido em 07/12/2026: CNPJ não, por ora. Falta o sistema exigir CPF e conta no Brasil e recusar CNPJ, MEI e residente no exterior, antes da abertura pública e dos saques |
| Endereço de fora do Brasil | Decidir se ocorrências de fora serão aceitas bem ou continuam fora do escopo |
| Página e painel do colaborador | Ajustar às diferenças da seção 8, quando houver ordem |

## 10. Boost fora do Brasil (07/12/2026, segunda ordem)

Atualiza a seção 6, que descreve a `main` em `0193822`. A mudança está no PR #222 (rascunho, **não publicada**).

- Ocorrência comprovadamente fora do Brasil: sem oferta, sem cobrança e com a mensagem "O uso é gratuito nesta região por enquanto." [V em testes e em servidor local]
- Como se decide: pelas coordenadas, com um retângulo folgado em volta do Brasil. Sem coordenadas, ou com dados contraditórios, vale como Brasil. [V]
- Limites: não há país gravado; vizinhos dentro do retângulo valem como Brasil; endereço digitado é procurado só no Brasil, então uma ocorrência estrangeira digitada tende a valer como Brasil. [V no código]
- Comissão de colaborador: sem cobrança não há pagamento nem comissão. Exceção: um pagamento iniciado antes da publicação, ou antes de o local ser alterado, ainda ativa e pode gerar comissão (o aviso do Mercado Pago não foi alterado). [V no código]
- Não alterados: lembretes de vencimento de Boost já comprado, textos gerais de preços e o assistente. [V]

## 11. Levantamento para o feed em inglês (futuro; só descrição)

Base: `main` em `0193822`.

### Como o Feed atual escolhe e ordena [V]

- Entra: ocorrência pública, que não é do acervo antigo, com situação perdido, achado ou roubado e com código QR (`src/lib/feed/query.ts`). Até 1.000 candidatas, as mais novas; o resultado fica em memória por cerca de 2 minutos.
- Ordem (`src/lib/feed/order.ts`): Boost ativo; mesma cidade e depois mesmo estado (se o visitante informou o local); cadastro de usuário antes de sinal público; com foto antes de sem foto; mais recente.
- Local e "perto de mim" reconhecem só cidades e estados do Brasil (`geo.ts`, `location.ts`).
- Não há filtro por país: uma ocorrência estrangeira que cumpra as regras acima **aparece hoje no Feed brasileiro**.

### O que seria preciso para gravar e filtrar por país

1. Um campo de país na ocorrência.
2. Preencher no cadastro e na edição, a partir da resposta do serviço de endereços ou das coordenadas.
3. Tirar o limite `country=br` da busca de endereço (`LocationPicker.tsx` e `api/v1/objects`), com cuidado para não passar a posicionar endereço brasileiro em outro país.
4. Decidir o que fazer com os registros já existentes: país vazio continua valendo como Brasil.
5. Aplicar o filtro em todos os lugares que listam ocorrências, não só no Feed: mapa, busca pública, lista da página inicial, páginas de cidade, sugestões de semelhantes e correspondências, página do colaborador, sitemap.
6. Para a seção brasileira do feed em inglês: uma saída própria só com categoria, tipo, cidade e data. A saída atual do Feed inclui título, foto e código.

### O que depende de idioma [V]

Textos das telas do Feed, rótulos de situação e categoria, tempo relativo ("há 2 dias"), formato de data, rótulo de local, título e descrição para buscadores (`pt-BR`), mensagens de compartilhamento, menus e rodapé comuns, e-mails e a página pública da ocorrência (para onde o cartão leva).

### Riscos de regressão

- Filtrar por país e, por engano, esconder do Brasil ocorrências sem país ou sem coordenadas.
- Mudar a busca de endereço e piorar os resultados dos usuários brasileiros.
- Esquecer um dos lugares que listam ocorrências e deixar uma estrangeira no lado brasileiro.
- Mexer nas páginas indexadas (`/feed` e páginas numeradas) e afetar o Google.
- A memória de 2 minutos do Feed misturar as duas versões se a chave não separar país e idioma.
- A foto ou o título brasileiro vazar para a versão em inglês por reaproveitar o cartão atual.
