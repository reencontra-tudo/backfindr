# Programa de Colaboradores — regras provisórias de 07/12/2026

**PROVISÓRIO. A revisar com advogado e contador antes da abertura pública e dos saques.**

Fonte: ordem escrita do fundador, 07/12/2026. Registro nos documentos apenas: nenhum código, interruptor, dado ou fluxo foi alterado. O programa segue em modo teste, sem divulgação pública, com o saque desligado (registro de 25/11/2026; as variáveis da Vercel não foram conferidas em 07/12).

> **Atualização de 20/12/2026 (decisões do fundador):** (1) a leitura jurídica e contábil feita por IA basta para abrir com estas regras; a revisão humana vem depois. **SUPERADO em 20/12/2026** o bloqueio que exigia essa revisão antes da abertura pública. (2) **SUPERADO EM PARTE em 20/12/2026:** «sem residente no exterior» deixa de ser exigência própria; CPF e conta no Brasil bastam. (3) Sem teto de comissão no começo; prazo de análise da comissão retida: 14 dias; fila por ordem de chegada. O texto abaixo fica como histórico.

Onde este arquivo divergir de `POLITICA.md`, valem estas regras provisórias. O texto da Política que o site mostra **ainda é o de 23/11/2026** (ver «Bloqueio obrigatório»).

> **Atualização (07/12/2026, segunda rodada):** o fundador decidiu os 5 pontos que estavam pendentes (seção 8). Onde a seção 8 detalhar ou mudar o texto das seções 1 a 4, vale a seção 8.

## 1. Regras vigentes

### Comissão
- 25% sobre o valor **bruto** pago pelo usuário. A base (bruto ou líquido de tarifa e tributo) está em estudo; por ora, bruto.
- Gera enquanto o colaborador estiver ativo e apto a receber. Na prática, como já funciona: a comissão é **gerada e fica retida** até o canal ser verificado.
- Novos Boosts na **mesma ocorrência** geram comissão. Outra ocorrência do mesmo usuário só gera se também foi cadastrada com o código: **o código vale por ocorrência** e não pode ser trocado (decidido em 23/11/2026).
- O centavo é arredondado **para baixo** (decidido em 24/11/2026). Exemplo: 25% de R$ 9,90 = 247 centavos.

> Em 07/12/2026 o fundador listou o arredondamento e a comissão em outras ocorrências como pendentes, sem lembrar das decisões de 23 e 24/11. Depois de avisado, manteve as duas como decididas. Se quiser reabrir, ele avisa.

### Participação, saldo, mudanças e registros
1. Só participa **pessoa física, com CPF e conta no Brasil**. Ficam fora, por ora: MEI, pessoa jurídica e residente no exterior.
2. **Perda de saldo só em caso de fraude comprovada.** Saída voluntária ou outra forma de exclusão mantém o saldo já liberado.
3. Mudança nas regras de comissão exige **aviso prévio de 30 dias** e vale **só para frente**; comissões já geradas ficam preservadas.
4. Guardar o registro de cada comissão, pagamento e estorno **de dados reais**. A limpeza dos dados do modo teste, já decidida em 25/11/2026, continua valendo (só com pedido do fundador).
5. Começar com **poucos colaboradores e valores baixos** (números ainda não definidos).

**Proteção de dados específicos:** uma ocorrência indicada pelo fundador, e tudo o que está ligado a ela, fica **intacta até autorização expressa dele**. O identificador está no registro privado, não neste repositório. **Trava no script de limpeza:** o PR #224 (07/12/2026), que entra logo depois deste, faz o `limpeza-modo-teste.sql` abortar enquanto a ocorrência protegida existir. Antes de qualquer execução, confirmar que o arquivo tem o bloco «TRAVA DA OCORRÊNCIA PROTEGIDA»; sem ele, não executar.

## 2. Histórico da mudança

| Assunto | Valia antes (data) | Vale agora (07/12/2026, provisório) |
|---|---|---|
| Quem participa | Administrador de qualquer grupo, perfil ou página (23/11); dados de pagamento com CPF **ou CNPJ** (24/11) | Só pessoa física com CPF e conta no Brasil; sem MEI, pessoa jurídica ou residente no exterior |
| Perda de saldo | Qualquer transgressão leva à exclusão e cancela todo o saldo não pago (23/11 e 24/11) | Só fraude comprovada faz perder saldo; nos outros casos o liberado é mantido |
| Mudança de regras de comissão | A qualquer tempo, a critério do Backfindr, com aviso pelo painel (23/11) | Aviso prévio de 30 dias, só para frente. As demais partes da Política seguem como estavam |
| Registros | Livro só de inclusão; guarda por 5 anos proposta e pendente de parecer (24/11) | Guardar comissão, pagamento e estorno de dados reais |
| Tamanho do início | Sem regra | Poucos colaboradores e valores baixos |
| Percentual, base, arredondamento, código por ocorrência | 25%, bruto, para baixo, por ocorrência (23 e 24/11) | Sem mudança (a base passa a constar como «em estudo») |

## 3. Pendentes de decisão do fundador

**SUPERADO em 07/12/2026 (segunda rodada, seção 8):** os 5 pontos abaixo foram decididos. A lista fica como histórico; o que continua pendente está na seção 8.

1. Base da comissão: bruto ou líquido de tarifa e tributo.
2. Base após descontos: se a comissão é sobre o valor efetivamente pago depois de descontos. Como o Mercado Pago informa cupom ou desconto não foi verificado.
3. Saldo na saída: o que acontece com valor abaixo de R$ 50 ou ainda dentro dos 14 dias de liberação. **Sugestão (não decidida):** quem sai pode sacar o saldo liberado depois do prazo, mesmo abaixo do mínimo.
4. Números do «começar pequeno»: limite de colaboradores e de valores.
5. Retenção da comissão a partir da 3ª compra do mesmo pagador em 30 dias: continua ou não.

Ponto em aberto notado no levantamento: «fraude comprovada» ainda não tem definição (o que prova, quem decide, como contestar). Levar ao advogado.

## 4. Divergências do sistema a corrigir antes da abertura pública e dos saques (nada implementado)

| Divergência | Onde | Antes de quê |
|---|---|---|
| **Quem saiu não consegue pedir saque** | `src/lib/colaboradores/saque.ts` (`solicitarSaque` exige estado «ativo») | **OBRIGATÓRIO antes de qualquer saque** |
| CPF e residência no Brasil não são exigidos | `src/lib/colaboradores/inscricao.ts` | Abertura pública e saques |
| CNPJ aceito nos dados de pagamento; MEI não identificado | `src/lib/colaboradores/pagamento.ts` | Abertura pública e saques |
| A exclusão pelo admin cancela todo o saldo, por qualquer motivo | `src/lib/colaboradores/admin.ts` (`mudarEstado`) | Abertura pública e saques |
| Sem aviso prévio de 30 dias | `src/lib/colaboradores/admin.ts` (`definirRegra`) | Abertura pública e saques |
| O prazo de saque definido no admin não tem efeito (10 dias fixos) | `src/lib/colaboradores/saque.ts` e `painel.ts` | Abertura pública e saques |
| Estorno que falha ao gravar não é reenviado | `src/app/api/v1/webhooks/mercadopago/route.ts` (`sombraSegura`) | Abertura pública e saques |
| Retenção da 3ª compra do mesmo pagador em 30 dias (decidir) | `src/lib/colaboradores/antifraude.ts` | Abertura pública e saques |

**Cuidados até o sistema mudar:** não usar «excluir» no admin sem fraude comprovada (cancela todo o saldo) e não mudar regra de comissão no admin sem os 30 dias de aviso (o sistema aceita mudança imediata).

## 5. BLOQUEIO OBRIGATÓRIO antes da abertura pública

**Acrescentado em 07/12/2026 (segunda rodada):** o alinhamento inclui a §8 da Política: a frase «o próprio colaborador pode reativar o seu @nome a qualquer momento» passa a depender de vaga (com fila), e o saque na saída deixa de exigir o mínimo (seção 8).

**Alinhar o site, o código e o teste da Política às regras novas, junto com a revisão humana (advogado e contador).** Envolve `POLITICA.md`, `src/content/politicaColaboradores.ts` (com a versão), `tests/colaboradores-politica.test.ts`, a página `/colaborador/politica` e o aceite na inscrição. Até lá, quem se inscrever aceita o texto de 23/11/2026.

## 6. Não verificado em 07/12/2026
Banco de produção (inclusive os valores atuais das regras e se há dados de teste), variáveis da Vercel, o documento original da Política no Claude Docs e um estorno real do Mercado Pago. O levantamento foi feito lendo o código da `main` em `0193822`.

## 7. Relação com o PR #220 (expansão internacional, aberto em 07/12/2026)
O PR #220 registra que Boost, colaboradores, comissões e saques ficam só no Brasil e deixa como pergunta se o CNPJ continua aceito. **A resposta é a regra 1 acima: por ora, não** (só pessoa física com CPF). Ele também registra uma regra de exibição da página `/@nome` e do painel do colaborador, que não faz parte deste registro. Os dois PRs editam os mesmos documentos: o segundo a entrar precisa conciliar o texto e marcar a pergunta do CNPJ como respondida.

## 8. Decisões do fundador de 07/12/2026, segunda rodada (PROVISÓRIAS)

A revisar com advogado e contador antes da abertura pública e dos saques. Registro só em documentos: nada foi implementado.

### 8.1 Decidido
1. **Base da comissão:** valor **bruto** pago pelo usuário, por ora. Rever bruto × líquido (tarifa e tributo) com o contador.
2. **Descontos:** a comissão é sobre o valor **efetivamente pago**. Com cupom, a comissão cai junto; com 100 % de desconto, não há comissão.
3. **Saque na saída:** quem sai do programa pode sacar o saldo já liberado depois do prazo de 14 dias, **mesmo abaixo de R$ 50**. Vale também quando o Backfindr encerra o colaborador **sem fraude comprovada**.
4. **Limites do começo:** no máximo **10 colaboradores ativos**; saque mínimo de R$ 50 mantido (fora o caso da regra 3).
   - A página própria do Backfindr e as contas de teste **não contam** nos 10. A contagem **não pode depender** do prefixo `teste-` do @nome.
   - Com as 10 vagas cheias, quem saiu **espera vaga para reativar, em fila por ordem de pedido**. A frase da Política «pode reativar a qualquer momento» muda no alinhamento obrigatório da seção 5 (refina a decisão de 24/11/2026 sobre o reaproveitamento do @nome).
5. **Retenção a partir da 3ª compra do mesmo pagador em 30 dias:** **mantida**, com prazo para analisar e liberar a comissão se não for fraude.

**Regra sobre cupons:** **não criar cupom nem desconto** antes de conferir como o Mercado Pago informa o desconto (há um campo separado que o código não lê) e o que acontece com 100 % de desconto.

### 8.2 Pendente
| Ponto | Com quem |
|---|---|
| Teto de comissão acumulada por colaborador (valor não definido) | Fundador |
| Prazo de análise da comissão retida na 3ª compra | Fundador |
| Quem sai sem ter o canal verificado não consegue receber | Advogado |
| Bruto × líquido de tarifa e tributo | Contador |

Notado ao registrar, ainda sem regra: se, ao abrir uma vaga, a fila de quem saiu passa na frente de inscrições novas; e se a reativação de um **suspenso** pelo admin também respeita o limite e a fila.

### 8.3 Como o código está hoje (leitura da `main` em `bc877db`, 07/12/2026)
| Ponto | Situação | O que mudar | Antes de quê |
|---|---|---|---|
| Base bruta | Cumpre: usa `payment.transaction_amount` do Mercado Pago, não o preço de tabela (`api/v1/webhooks/mercadopago/route.ts`, `lib/colaboradores/comissao.ts`) | Nada | — |
| Descontos | Não há cupom no sistema. O SDK do Mercado Pago tem `coupon_amount` e `transaction_details.total_paid_amount`, que o código não lê | Conferir o retorno real e ajustar a base, se preciso | Criar qualquer cupom |
| Saque na saída | **Diverge:** o pedido exige estado «ativo» e saldo ≥ mínimo (`lib/colaboradores/saque.ts`); o botão trava abaixo do mínimo (`app/dashboard/colaborador/page.tsx`) | Aceitar quem saiu, sem mínimo; ajustar tela, textos e Política | Qualquer saque ou abertura |
| Encerramento sem fraude | **Diverge:** não existe essa ação; «excluir» cancela todo o saldo e «suspender» impede o saque (`lib/colaboradores/admin.ts`, `saque.ts`) | Ação de encerrar que mantém o saldo liberado e permite o saque | Qualquer saque ou abertura |
| Limite de 10 e fila | **Diverge:** não há limite nem fila na inscrição, na reativação nem no admin (`lib/colaboradores/inscricao.ts`, `admin.ts`); o banco também não limita | Contar os ativos nos três pontos e criar a fila | Abertura |
| Marcador de teste | **Diverge:** existe a coluna `colaboradores.interno` (página própria; nunca gera comissão). **Não há marcador explícito de teste**: o código só reconhece o prefixo `teste-` (`lib/colaboradores/pagina.ts`, `sitemap.ts`). `interno` não serve para teste, porque desliga comissão, saque e saída | Criar marcador explícito de teste | Abertura |
| Retenção da 3ª compra | **Diverge:** retém sem prazo e sem aviso; só sai quando o admin descarta, e «confirmar» não tem volta pela tela (`lib/colaboradores/antifraude.ts`); o colaborador não vê que está em análise | Prazo, aviso e situação visível | Qualquer saque ou abertura |

**Não verificado:** o que o Mercado Pago envia quando há cupom (inclusive 100 %); quantos colaboradores ativos existem hoje; se a página própria está marcada como interna no banco (o seed marca); os interruptores na Vercel.
