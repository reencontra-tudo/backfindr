# Boost: desenho fiel ao código, textos suspensos e ordem de publicação

Decisão do Marcos (20/12/2026): o desenho do Boost passa a ser só o que o código entrega; os textos que hoje não se cumprem **não se perdem**: têm só a aparição suspensa, e o original fica guardado em `src/lib/boostCopy.ts` para voltar quando o recurso existir. Não é parecer jurídico.

## O que o Boost entrega hoje (conferido no código em 20/12/2026)
O registro com Boost em vigor aparece **primeiro** na página inicial (`HomeClient.tsx`: boosted ocupa as vagas, sorteio se houver mais boosted do que vagas), no feed (`lib/feed/query.ts`), nas listas públicas (`objects/public/route.ts`) e no mapa (`objects/map/route.ts`). Cada um respeita a validade (o mapa e a página inicial não respeitavam; corrigido neste PR). O alerta regional (`alert_area`) tem o mesmo efeito do Boost de 7 dias, só com outro nome e preço.
Não existe envio de push, e-mail ou aviso por proximidade ou raio ligado ao Boost: o webhook do Mercado Pago só grava o Boost e registra o evento; nenhuma rota de push lê a tabela `boosts`. (Não verificado: fluxos do n8n, que não se abre por regra.)

## Chaves (todas desligadas por padrão; ausente = desligada)
| Chave | O que liga | Condição para ligar |
|---|---|---|
| `BOOST_ALERTA_PROXIMIDADE_ATIVO` | volta os textos originais de notificação/push/raio (tabela em `TEXTOS_SUSPENSOS`) | **só quando o envio por proximidade existir em produção, com prova**: teste automatizado do envio e evidência de que ele ocorre. Sem isso o texto é promessa falsa. |
| `BOOST_ALERTA_AREA_VENDA_ATIVO` | Alerta de Área volta a ser vendido (telas, `POST /api/v1/boost`, `checkout/mercadopago`) | só junto com a de proximidade |
| `BOOST_EXPIRACAO_ATIVO` | o cron de matching encerra os Boosts vencidos | quando o Marcos decidir (ver abaixo) |
| `BOOST_ACEITE_ATIVO` | aviso, caixa e registro do aceite | depois de aplicar a migration 034 |

O webhook continua processando pagamentos de `alert_area` já criados, com a venda desligada.

## Boosts vencidos (consulta de leitura e passo manual)
Consulta de leitura (sem dado pessoal), para contar:
```sql
SELECT (SELECT COUNT(*) FROM objects WHERE is_boosted = true) AS marcados,
       (SELECT COUNT(*) FROM objects WHERE is_boosted = true AND boost_expires_at <= NOW()) AS marcados_vencidos,
       (SELECT COUNT(*) FROM boosts WHERE status = 'active') AS boosts_active,
       (SELECT COUNT(*) FROM boosts WHERE status = 'active' AND expires_at <= NOW()) AS boosts_active_vencidos;
```
Em 20/12/2026 (leitura em produção): 3 objetos marcados, os 3 vencidos, 0 realmente ativos; 3 linhas de `boosts` com status `active`, as 3 vencidas. Nenhum status além de `active` existia; a coluna não tem restrição, então `expired` é aceito.
A limpeza é a função `encerrarBoostsVencidos` (`lib/boostExpiracao.ts`), chamada pelo cron de matching atrás de `BOOST_EXPIRACAO_ATIVO`: põe `is_boosted = false` nos objetos vencidos e `status = 'expired'` nos boosts vencidos, sem tocar em `updated_at` nem em `boost_expires_at`. Só roda com o matching ligado (`MATCHING_ATIVO`), como a varredura do IMEI. **Passo manual para o Marcos decidir:** limpar os 3 registros vencidos criando a chave `BOOST_EXPIRACAO_ATIVO=1` (a primeira rodada do cron faz a limpeza) ou rodando as duas instruções acima à mão. Nada foi rodado em produção.

## Compras antigas
As 3 compras anteriores ao aviso estão vencidas e **não são alteradas** por este PR. A regra de «sem reembolso depois do pagamento» vale **só para compras feitas depois de o aviso estar em vigor, com a caixa marcada** (registro em `boost_aceites`). Compras anteriores seguem a lei, sem esta cláusula.

## Ordem de publicação (NÃO executar sem ordem expressa do Marcos)
1. Aplicar a migration `034_boost_aceites.sql`.
2. Criar `BOOST_ACEITE_ATIVO=1` na Vercel (Production).
3. Criar `BOOST_EXPIRACAO_ATIVO=1` quando o Marcos decidir.
4. Ajustar `VERSAO_TEXTOS_LEGAIS` (`src/lib/legal/versao.ts`) para a data real do dia do merge (um teste falha se for data futura).
5. Mesclar.
6. Conferir em produção: a caixa aparece e, sem marcar, o botão não habilita; o Alerta de Área não aparece; o mapa não prioriza Boost vencido; `/api/v1/boost/config` devolve as chaves como esperado.
`BOOST_ALERTA_PROXIMIDADE_ATIVO` e `BOOST_ALERTA_AREA_VENDA_ATIVO` ficam desligadas.

## Futuro (só registrado, NÃO implementado)
Relatório de visualizações para o dono durante o Boost. Dados que talvez permitam: ver abaixo («Visualizações: o que existe»).

### Visualizações: o que existe (leitura de 20/12/2026, só contagens por tipo)
A tabela `object_events` registra `qr_scanned` (leitura do QR Code), `status_changed`, `match_found`, `boost_started` e outros, **mas não existe um evento de visualização do registro nas listas, no feed ou no mapa**. Portanto hoje não há dado para mostrar ao dono «quantas pessoas viram o seu registro durante o Boost». Só é possível contar leituras do QR Code. Visualizações em ferramenta de medição (PostHog) não foram verificadas. Para entregar o relatório será preciso registrar a visualização primeiro (decisão futura, com cuidado de privacidade).
