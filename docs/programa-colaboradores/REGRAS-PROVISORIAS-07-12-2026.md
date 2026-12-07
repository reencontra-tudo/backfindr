# Programa de Colaboradores — regras provisórias de 07/12/2026

**PROVISÓRIO. A revisar com advogado e contador antes da abertura pública e dos saques.**

Fonte: ordem escrita do fundador, 07/12/2026. Registro nos documentos apenas: nenhum código, interruptor, dado ou fluxo foi alterado. O programa segue em modo teste, sem divulgação pública, com o saque desligado (registro de 25/11/2026; as variáveis da Vercel não foram conferidas em 07/12).

Onde este arquivo divergir de `POLITICA.md`, valem estas regras provisórias. O texto da Política que o site mostra **ainda é o de 23/11/2026** (ver «Bloqueio obrigatório»).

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
**Alinhar o site, o código e o teste da Política às regras novas, junto com a revisão humana (advogado e contador).** Envolve `POLITICA.md`, `src/content/politicaColaboradores.ts` (com a versão), `tests/colaboradores-politica.test.ts`, a página `/colaborador/politica` e o aceite na inscrição. Até lá, quem se inscrever aceita o texto de 23/11/2026.

## 6. Não verificado em 07/12/2026
Banco de produção (inclusive os valores atuais das regras e se há dados de teste), variáveis da Vercel, o documento original da Política no Claude Docs e um estorno real do Mercado Pago. O levantamento foi feito lendo o código da `main` em `0193822`.

## 7. Relação com o PR #220 (expansão internacional, aberto em 07/12/2026)
O PR #220 registra que Boost, colaboradores, comissões e saques ficam só no Brasil e deixa como pergunta se o CNPJ continua aceito. **A resposta é a regra 1 acima: por ora, não** (só pessoa física com CPF). Ele também registra uma regra de exibição da página `/@nome` e do painel do colaborador, que não faz parte deste registro. Os dois PRs editam os mesmos documentos: o segundo a entrar precisa conciliar o texto e marcar a pergunta do CNPJ como respondida.

**Conciliado em 07/12/2026 no PR #220:** a pergunta do CNPJ está marcada como respondida (por ora, não) em `DECISOES.md` e em `docs/EXPANSAO-INTERNACIONAL.md`.
