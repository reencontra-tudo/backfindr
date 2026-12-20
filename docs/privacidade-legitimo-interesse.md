# Avaliação de legítimo interesse: medição de uso do Backfindr (modelo)

Estado: **PROPOSTA completa** de 19/12/2026, para confirmação do jurídico (itens em `docs/privacidade-confirmar-com-juridico.md`). O que o código prova está na tabela da seção 2; o restante é proposta. Não é parecer jurídico.
A decisão sobre manter as ferramentas ligadas está registrada em DECISOES.md (MO-05).

## 1. Finalidade
- Medir o uso do serviço, analisar os fluxos de navegação e melhorar o serviço (texto da Política, seções 2 e 8).
- Atribuir a origem da visita (cookie próprio `bf_acquisition`, `src/middleware.ts`).
- Não há finalidade comercial específica além de entender o uso e melhorar o serviço (ex.: aquisição de usuários é medida só pela origem da visita, sem venda de dados). Proposta: manter assim.

## 2. Necessidade
O que cada ferramenta coleta, segundo o código:
| Ferramenta | O que faz | Prova |
|---|---|---|
| Google Analytics 4 | `config` com `page_path` e `send_page_view`; nenhum `user_id`, nenhum evento personalizado | `src/components/TrackingScripts.tsx` |
| Microsoft Clarity | gravação de interação com a página; mascaramento «Rígido» configurado na conta do Clarity (informado pelo Marcos em 19/12/2026, vale para gravações novas); mascaramento adicional por pasta no código; carrega só em backfindr.com | `src/lib/clarity.ts`, `src/components/ClarityLoader.tsx`, `src/components/ClarityMask.tsx` |
| PostHog | eventos de uso e `identify` só com o id interno da conta, sem e-mail nem nome; texto e atributos mascarados; replay de sessões nunca ligado no projeto (informado pelo Marcos em 19/12/2026); região EUA (informado pelo Marcos) | `src/providers/PostHogProvider.tsx` (init e `identify`) |
| Cookie `bf_acquisition` | UTM, site de origem e página de entrada; 90 dias; gravado só se ainda não existe (não renova); copiado para `users` no cadastro | `src/middleware.ts`, `src/app/api/v1/auth/register/route.ts` |
- Proposta: a medição só agregada não mostra onde o fluxo trava (ex.: cadastro de objeto abandonado), por isso o Clarity grava a interação com mascaramento rígido do texto; sem a gravação, os problemas de uso só seriam vistos depois da perda do usuário.

## 3. Expectativas do titular
- A Política passa a descrever as ferramentas (seções 1, 2, 5 e 8) e o cadastro informa a Política junto ao botão.
- Proposta: o visitante de um site de achados e perdidos espera medição comum de uso; a gravação de interação é o ponto de maior peso, mitigado pelo mascaramento rígido, pela exclusão de áreas logadas (quando o PR #236 estiver no ar) e pelo direito de oposição na Política (seção 6).

## 4. Salvaguardas (do código)
- Clarity: lista de rotas em que não carrega (`CLARITY_EXCLUDED_PREFIXES`), guarda de navegação SPA e chave `NEXT_PUBLIC_CLARITY_DESLIGADO` para desligar (desativada por padrão), ambas no PR de correção do Clarity (#236), ainda não no ar; até estarem em produção e provadas, a Política não afirma que o Clarity exclui áreas logadas.
- PostHog: `mask_all_text`, `mask_all_element_attributes`, `maskAllInputs`, saneamento de URL com token (`src/lib/trackingGuard.ts`).
- GA4 e Meta Pixel: não carregam em páginas com token na URL (`trackingGuard`). O Meta Pixel não roda em produção (ID não configurado em 19/12/2026).
- Dados não vendidos (decisão do Marcos, 19/12/2026).
- Proposta: retenção por ferramenta (GA4 14 meses; PostHog até 12 meses; Clarity gravações 30 dias, agregados até 13 meses, marcadas até 9 meses; PostHog e Clarity pela documentação dos fornecedores, a conferir nas contas); transferência internacional pelo art. 33 da LGPD com as cláusulas de cada fornecedor (a confirmar); oposição pelo e-mail privacidade@backfindr.com, com resposta em até 15 dias úteis; revisão anual pelo responsável pela Política.

## 5. Decisão
Proposta de conclusão: o legítimo interesse prevalece desde que (a) os prazos de retenção por ferramenta sejam os declarados na Política, (b) o mascaramento rígido do Clarity continue ativo e (c) a oposição seja atendida. Data e responsável da decisão: a registrar pelo jurídico na confirmação.
