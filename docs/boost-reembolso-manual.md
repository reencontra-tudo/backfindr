# Boost: reembolso por falha do serviço (procedimento manual)

Regra (decisão do Marcos, 20/12/2026): depois do pagamento confirmado o Boost não tem desistência nem reembolso, em nenhum plano. **Única exceção:** o Boost não ativou, ou não entregou o que foi descrito, por falha do Backfindr. Não existe reembolso parcial. Não há reembolso automático: o procedimento é manual.

Canal do consumidor: legal@backfindr.com (sem formulário, sem exigência de justificativa por escrito além de dizer o que aconteceu).

## Passo a passo

1. **Receber o pedido** em legal@backfindr.com e responder confirmando que foi recebido.
2. **Localizar a compra.** Pelo e-mail da conta e pelo objeto, na tabela `boosts` (colunas `provider = 'mercadopago'`, `provider_ref` = número do pagamento no Mercado Pago, `type`, `starts_at`, `expires_at`). O aceite do aviso fica em `boost_aceites` (versão, data e plano), quando `BOOST_ACEITE_ATIVO` estava ligada.
3. **Conferir se houve falha nossa.** Há falha se o pagamento foi aprovado no Mercado Pago e não existe linha em `boosts` para esse `provider_ref`, ou se o objeto não ficou com `is_boosted = true` durante o período contratado, ou se o Boost foi ativado fora do período. Se o Boost estava ativo e funcionando, o pedido não se enquadra na exceção.
4. **Decidir e responder** ao consumidor por e-mail, com a data, o valor e o motivo.
5. **Estornar pelo painel do Mercado Pago**, no pagamento de número igual ao `provider_ref`, usando a opção de devolver o pagamento (valor total). O passo exato da tela do Mercado Pago não foi verificado neste documento.
6. **Depois do estorno:** conferir se o Boost deve ser encerrado. Não há rotina automática que encerre o Boost depois de um estorno (o código do webhook só registra o estorno na contabilidade de comissões); isso é verificado e ajustado à mão. Registrar o caso (data, pagamento, motivo) na pasta de atendimento do Marcos, fora do repositório.

Este documento não contém dados de nenhum cliente. Não é parecer jurídico.
