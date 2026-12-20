# Boost: reembolso por falha do serviço (procedimento manual)

Regra (decisão do Marcos, 20/12/2026): depois do pagamento confirmado o Boost não tem desistência nem reembolso, em nenhum plano. **Única exceção:** o Boost não ativou, ou não entregou o que foi descrito, por falha do Backfindr. Não existe reembolso parcial. Não há reembolso automático: o procedimento é manual.

Canal do consumidor: legal@backfindr.com (sem formulário, sem exigência de justificativa por escrito além de dizer o que aconteceu).

## Passo a passo

1. **Receber o pedido** em legal@backfindr.com e responder confirmando que foi recebido.
2. **Localizar a compra.** Pelo e-mail da conta e pelo objeto, na tabela `boosts` (colunas `provider = 'mercadopago'`, `provider_ref` = número do pagamento no Mercado Pago, `type`, `starts_at`, `expires_at`). O aceite do aviso fica em `boost_aceites` (versão, data e plano), quando `BOOST_ACEITE_ATIVO` estava ligada.
3. **Conferir se houve falha nossa.** Há falha se o pagamento foi aprovado no Mercado Pago e não existe linha em `boosts` para esse `provider_ref`, ou se o objeto não ficou com `is_boosted = true` durante o período contratado, ou se o Boost foi ativado fora do período. Se o Boost estava ativo e funcionando, o pedido não se enquadra na exceção.
4. **Decidir e responder** ao consumidor por e-mail, com a data, o valor e o motivo.
5. **Estornar pelo painel do Mercado Pago**, no pagamento de número igual ao `provider_ref`, usando a opção de devolver o pagamento (valor total). O passo exato da tela do Mercado Pago não foi verificado neste documento.
6. **Depois do estorno, conferir e, se for o caso, encerrar o Boost ativo à mão.** Não há rotina que encerre o Boost depois de um estorno (o webhook só registra o estorno na contabilidade de comissões). Como conferir, só leitura, pelo número do pagamento (`provider_ref`) e sem dado pessoal:
   ```sql
   SELECT b.id, b.status, b.expires_at, o.is_boosted, o.boost_expires_at
     FROM boosts b JOIN objects o ON o.id = b.object_id
    WHERE b.provider = 'mercadopago' AND b.provider_ref = '<número do pagamento>';
   ```
   Se `status = 'active'` e `expires_at` ainda no futuro, o Boost está valendo mesmo com o dinheiro devolvido: decidir com o Marcos se encerra (as duas colunas, `boosts.status` e `objects.is_boosted`, são ajustadas à mão, uma compra por vez). Se já venceu, a rotina de encerramento de vencidos (`BOOST_EXPIRACAO_ATIVO`) cuida do resto. Registrar o caso (data, pagamento, motivo) na pasta de atendimento do Marcos, fora do repositório.

A regra de sem reembolso vale só para compras feitas depois de o aviso estar em vigor (com a caixa marcada, registro em `boost_aceites`). Este documento não contém dados de nenhum cliente. Não é parecer jurídico.
