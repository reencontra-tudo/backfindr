# Programa de Colaboradores: o código diante das regras provisórias (07/12/2026)

Só leitura da `main` em `98279e9`. **Nada deste levantamento foi implementado.** "Menor caminho" é proposta, não decisão.

Interruptores: registro de 25/11/2026 (`ESTADO-DO-PROGRAMA.md`): `COMISSAO_SOMBRA` e `COLABORADORES_ANTIFRAUDE` ligados, saque desligado. **Não verificados hoje na Vercel.**

## 1. Saldo na exclusão do colaborador
Regra provisória: só se perde saldo em fraude comprovada.

**Hoje (diverge):**
- "Excluir" cancela **todo** o saldo não pago, inclusive o já liberado, e recusa o pedido de saque aberto (`src/lib/colaboradores/admin.ts:32-48`). O único requisito é um motivo em texto livre (linha 17 e 23).
- Existe uma chave geral, `exclusao_cancela_saldo` (semente `sim`, `028_colaboradores_comissao.sql:33`), que pode ser mudada no admin. Com `nao`, excluir não cancela nada (teste em `tests/colaboradores-admin.test.ts:116`).
- Mesmo preservado, o saldo de quem não está "ativo" não pode ser sacado (`src/lib/colaboradores/saque.ts:63`).
- Nenhum lançamento é apagado: o cancelamento é um lançamento negativo novo.

**Menor caminho:** a ação "excluir" passar a pedir a escolha "fraude comprovada: sim ou não" e só cancelar no "sim"; permitir o saque de quem saiu ou foi encerrado sem fraude. Paliativo sem código (muda dado em produção, só com ordem): gravar `exclusao_cancela_saldo = nao` e, na fraude, cancelar com um ajuste do admin.

## 2. Aviso de 30 dias, vigência só para frente e versão da regra
**O que já cumpre:**
- A regra é versionada em `programa_config` (chave, valor, `vigente_desde`), sem apagar a anterior (`028:16-25`).
- Data no passado é recusada (`admin.ts:165`).
- Cada comissão grava o percentual aplicado, a base em centavos e a data de liberação (`comissao.ts:117-121`). A comissão já gerada não é recalculada.

**Diverge:**
- Não há mínimo de 30 dias: sem data, a mudança vale na hora (`admin.ts:157-166`).
- Não há aviso aos colaboradores; a tela tem "25%" escrito no texto.
- O arredondamento usado não é gravado na comissão (só deduzível pela data).
- A regra usada é a vigente quando o aviso de pagamento é **processado**, não quando a compra foi feita (`comissao.ts:113`). Num reprocessamento depois de uma mudança, valeria a regra nova.
- `exclusao_cancela_saldo` é lida na hora da exclusão e atinge saldo gerado antes.

**Menor caminho:** exigir vigência de pelo menos 30 dias para as regras de comissão; mostrar no painel as mudanças agendadas (já listadas em `admin.ts`, `regrasVigentes`); usar a data de aprovação do pagamento para escolher a regra.

## 3. Livro financeiro
**O que já cumpre:**
- `colaborador_lancamentos` só aceita inclusão; alteração, exclusão e esvaziamento são recusados pelo banco (`028:72-83`).
- Comissão: um lançamento por pagamento (`comissao.ts:117-121`).
- Estorno, cancelamento e contestação geram lançamento negativo; reembolso parcial é proporcional e nunca passa do que foi creditado (`comissao.ts:147-175`; testes em `colaboradores-comissao.test.ts:188-206`). O Boost continua ativo.
- Saque pago fica com data, responsável e comprovante (`admin.ts:85-93`).

**Diverge ou é frágil:**
- Se a gravação da comissão ou do estorno falhar, o erro vai só para o log e o Mercado Pago recebe resposta de sucesso (`api/v1/webhooks/mercadopago/route.ts:31-42` e `:163-168`), então não há garantia de reenvio.
- `pagamento_eventos` (o registro de cada aviso) não é imutável: um aviso repetido substitui o resumo anterior (`comissao.ts:86-91`).
- Com `COMISSAO_SOMBRA` desligado, nada é registrado no livro nem em `pagamento_eventos`.

**Menor caminho:** guardar a falha numa fila ou responder erro só quando a gravação do estorno falhar (mexe no webhook: tarefa própria); conferência periódica entre Boosts pagos, estornos no Mercado Pago e o livro.

**Não verificado:** um estorno real do Mercado Pago.

## 4. Boosts repetidos do mesmo usuário (só descrição)
- **Mesma ocorrência:** cada novo pagamento aprovado gera nova comissão, sem teto (chave por pagamento, `comissao.ts:120`).
- **Outra ocorrência do mesmo usuário:** só gera se ela também foi cadastrada com o código, e a comissão vai para o código dela (`comissao.ts:103-109`).
- **Retenção:** a partir da 3ª compra do mesmo pagador para o mesmo colaborador em 30 dias, a comissão é gerada e fica retida até o admin descartar o sinal (`antifraude.ts:13` e `avaliarCompra`; `comissao.ts:183-185`).
- Compra do próprio colaborador não gera (`comissao.ts:44-46`).

**Conflito de registro:** a seção 1 de `REGRAS-PROVISORIAS-07-12-2026.md` dá os dois primeiros pontos como **decididos** em 07/12/2026; a tarefa deste levantamento os trata como pendentes. O registro não foi alterado; falta o fundador dizer qual vale.

## 5. Arredondamento
Para baixo (`comissao.ts:21-26`, padrão na linha 13). Conta feita nos preços padrão (`api/v1/boost/route.ts:13-17`): R$ 9,90 → 247 centavos (de 247,50); R$ 24,90 → 622 (de 622,50). Cumpre a decisão registrada de 24/11/2026: **não há divergência**. Para mudar, existe a chave `comissao_arredondamento` (`baixo`, `meio`, `cima`) no admin, sem código.

## 6. Base de cálculo
É o `transaction_amount` informado pelo Mercado Pago (`route.ts:180-188`, `comissao.ts:99`), valor bruto, sem descontar tarifa. O código não lê `coupon_amount` nem `transaction_details.total_paid_amount`, e não há cupom no sistema.

**Não verificado:** se, com cupom do Mercado Pago, `transaction_amount` vem antes ou depois do desconto. Por isso não se pode afirmar que a regra "sobre o efetivamente pago" é cumprida com desconto.

**Menor caminho:** não criar cupom; antes disso, conferir um pagamento com desconto em ambiente de teste do Mercado Pago e ajustar a base se preciso.
