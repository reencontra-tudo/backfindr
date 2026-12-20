# Política de Privacidade: itens a confirmar com o jurídico antes de publicar

Atualizado: 19/12/2026. Fonte: PR de conclusão da política (completa o #235). Os textos abaixo já estão na página como **proposta mais defensível**; nada aqui é parecer jurídico. A página pública não afirma o que o código não prova: onde há dúvida, o texto está redigido de forma mais restrita e a linha vem listada aqui.

| # | Onde (seção) | O que o texto diz | O que precisa ser confirmado | Quem |
|---|---|---|---|---|
| 1 | §2 | Medição de uso: base legal = legítimo interesse (art. 7º, IX), com direito de oposição | Se o jurídico aceita legítimo interesse (e não consentimento) para GA4, Clarity e PostHog; a avaliação está em `docs/privacidade-legitimo-interesse.md` | Jurídico |
| 2 | §2 e §9 | IMEI: base legal = consentimento (campo opcional, retirável) | Se consentimento é a base adequada; alternativa: legítimo interesse (proteção do titular e prevenção de fraude) | Jurídico |
| 3 | §5 | GA4, Clarity, hospedagem e e-mail podem tratar dados fora do Brasil, inclusive nos EUA, com base no art. 33 e nas cláusulas dos fornecedores | País de armazenamento da hospedagem e do banco; mecanismo exato de transferência de cada fornecedor (cláusulas-padrão, adequação) | Marcos (país) e jurídico (mecanismo) |
| 4 | §8 | Retenção da medição por ferramenta: GA4 14 meses; PostHog até 12 meses (sem gravação de sessão); Clarity gravações 30 dias, agregados até 13 meses, sessões marcadas ou favoritadas até 9 meses | Confirmar na conta do PostHog e do Clarity os períodos reais de retenção (hoje baseados na documentação dos fornecedores, não verificados na conta). GA4: conferido na tela de configuração em 19/12/2026 | Marcos (conferir nas contas), até a data da publicação |
| 5 | §9 | IMEI guardado enquanto o cadastro do objeto existir; apagado ao remover, excluir o objeto ou a conta | Se o jurídico quer um prazo máximo após o objeto ficar inativo (sugestão: 24 meses). Se sim, é preciso implementar a rotina antes de colocar o prazo no texto | Jurídico e Marcos |
| 6 | §10 | Conversas: conteúdo mantido 12 meses após encerrar e então apagado; até 3 anos com denúncia ou disputa | Os prazos e a base legal da guarda (exercício de direitos e prevenção de fraude); a rotina `cron/retencao-conversas` implementa isso e vem **desligada** (só simula); ligar `RETENCAO_CONVERSAS_ATIVO=1` e agendar a rota no mesmo dia da publicação | Jurídico (prazos) e Marcos (ligar e agendar) |
| 7 | §3 | A área de mensagens não mostra e-mail nem telefone do outro participante; o Backfindr não garante identidade nem resposta | Nenhuma dúvida jurídica; conferido no código (nenhuma rota de `conversas` devolve e-mail ou telefone) | (conferido) |

Regra de publicação: o PR só deve ser mesclado depois dos itens 1 a 6 e com a rotina de retenção das conversas ligada e agendada (item 6). No item 4 o texto já diz os períodos de cada ferramenta com «até» quando é máximo; falta só conferir PostHog e Clarity nas contas.
