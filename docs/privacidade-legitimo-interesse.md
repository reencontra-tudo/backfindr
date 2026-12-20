# Avaliações de legítimo interesse: medição de uso do Backfindr

Estado: avaliações de **20/12/2026**, uma por finalidade, para confirmação do jurídico (itens em `docs/privacidade-confirmar-com-juridico.md`). Não é parecer jurídico. O que o código prova está citado; o restante é avaliação do responsável. A decisão de manter as ferramentas ligadas está em DECISOES.md (MO-05 e MO-07).

Princípio comum: medir aquisição, conversão e abandono é finalidade empresarial legítima de um serviço digital. Não há venda de dados nem publicidade comportamental (decisão do Marcos, 19/12/2026; o Meta Pixel não roda em produção, ID não configurado). O titular pode se opor pelo Canal do titular de dados (privacidade@backfindr.com).

## 1. Google Analytics 4
- **Finalidade:** saber quais páginas são visitadas e por onde as pessoas chegam, para melhorar o site.
- **Necessidade:** `config` com `page_path` e `send_page_view`; nenhum `user_id`, nenhum evento personalizado (`src/components/TrackingScripts.tsx`). É o mínimo para ver tráfego; sem ele só restariam registros do servidor.
- **Balanceamento:** dado de navegação sem identificação direta; expectativa comum em sites; impacto baixo. Transferência internacional (EUA) pelo art. 33.
- **Salvaguardas:** não carrega em páginas com token na URL (`trackingGuard`); retenção de 14 meses (conferida na tela do GA4 em 19/12/2026); oposição pelo canal.

## 2. PostHog
- **Finalidade:** medir uso do produto (cadastro, cadastro de objeto, abandono de etapas) para corrigir o que atrapalha.
- **Necessidade:** eventos de uso associados ao identificador interno da conta quando conectado, sem e-mail nem nome desde julho de 2026 (`src/providers/PostHogProvider.tsx`). Sem associar à conta não se mede abandono por pessoa nem retorno.
- **Balanceamento:** o identificador interno é pseudônimo, mas permite ligar ao cadastro; peso médio. Mitigado por: texto e atributos mascarados (`mask_all_text`, `mask_all_element_attributes`), gravação de sessões desativada no projeto (informado pelo Marcos em 19/12/2026), campo de IMEI fora da captura (`ph-no-capture`).
- **Salvaguardas:** retenção até 12 meses (documentação do fornecedor; **não verificado na conta**); região EUA (informado pelo Marcos); dados de cadastro enviados antes de julho/2026 podem existir e não foram contados nem apagados (item no documento do jurídico).

## 3. Microsoft Clarity (DESLIGADO desde 19/12/2026)
- **Finalidade (quando ligado):** ver onde o fluxo trava, por gravação de interação.
- **Situação:** `NEXT_PUBLIC_CLARITY_DESLIGADO=1` em produção (informado pelo Marcos; o código a respeita em `src/lib/clarity.ts:112`); a política diz que não está em uso e que será atualizada antes de qualquer religamento.
- **Balanceamento (se ligado):** a gravação é o ponto de maior peso, mitigado por mascaramento rígido da conta e por exclusão de áreas logadas e de autenticação. A exclusão (`CLARITY_EXCLUDED_PREFIXES`, `src/lib/clarity.ts:15`), a guarda de navegação e a chave de desligar **já estão na `main` e em produção** (PR #236, mesclado em 19/12/2026; esta avaliação antes dizia «ainda não no ar», o que foi SUPERADO).
- **Dados já coletados:** gravações até 30 dias, agregados até 13 meses (documentação, não verificado na conta). A decisão de religar exige nova avaliação.

## 4. Cookie bf_acquisition
- **Finalidade:** saber de qual canal vêm os cadastros (UTM, site de origem, página de entrada).
- **Necessidade:** cookie próprio de 90 dias, gravado só se ainda não existe, copiado para `users` no cadastro (`src/middleware.ts`, `src/app/api/v1/auth/register/route.ts`). Sem ele não se atribui o cadastro ao canal.
- **Balanceamento:** não contém identificador pessoal no cookie; o dado fica no cadastro enquanto a conta existir. Peso baixo a médio.
- **Salvaguardas:** não vende; só a equipe vê (áreas administrativas). **Lacuna:** não há rotina que apague essas colunas (migration 005); decidir um prazo.

## Decisão
Proposta: o legítimo interesse prevalece para GA4, PostHog e bf_acquisition, desde que (a) os prazos de retenção sejam os declarados, (b) a oposição seja atendida e (c) o PostHog continue sem e-mail nem nome. Clarity: fora de uso. Data e responsável da decisão: a registrar pelo jurídico.
