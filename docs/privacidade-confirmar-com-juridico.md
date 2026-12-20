# Política de Privacidade e Termos de Uso: itens a confirmar antes de publicar

Atualizado: 20/12/2026 (versão dos textos 2026-12-20). Fonte: PR #235 ampliado conforme a ordem do Marcos de 19/12/2026, a partir da revisão jurídica recebida por ele (orientativa, não de advogado constituído). Nada aqui é parecer jurídico.

Regra do texto público: só afirma o que o código prova (arquivo e linha no relatório do PR). Onde não há prova, o texto foi suavizado ou deixado de fora e a linha vem aqui. A resposta literal da revisão a cada um dos itens 1 a 6 não estava no material desta sessão: a coluna «Resposta da revisão» registra o que a instrução do Marcos de 19/12/2026 pediu a partir dela; conferir contra o original.

Status possíveis: **feito no código**, **pendente do Marcos**, **pendente de jurídico**.

## A. Itens 1 a 6 (lista anterior)

| # | Assunto | Resposta da revisão (conforme a instrução de 19/12/2026) | Status |
|---|---|---|---|
| 1 | Medição: legítimo interesse (e não consentimento) | Bases legais por atividade e avaliação separada por ferramenta | Feito no código (política, seção 3; `privacidade-legitimo-interesse.md`). Pendente de jurídico: aceitar legítimo interesse sem aviso de consentimento (decisão do Marcos MO-07 mantida, contra a recomendação anterior do revisor) |
| 2 | IMEI: base legal | Consentimento para o IMEI do próprio aparelho; legítimo interesse, com aviso próprio, para aparelho achado | Feito no código (seção 12 e aviso junto ao campo). Pendente de jurídico: validar o legítimo interesse do aparelho achado |
| 3 | Transferência internacional | Manter texto restrito; não afirmar mecanismo que a documentação não prove | Feito no código (seção 8 cita só o art. 33 da LGPD, sem cláusulas nem certificações). Pendente do Marcos: país de armazenamento da hospedagem e do banco. Pendente de jurídico: mecanismo de cada fornecedor |
| 4 | Retenção da medição | Por ferramenta; Clarity desligado | Feito no código (seção 11). Pendente do Marcos: conferir PostHog (até 12 meses, sem gravação) nas contas; GA4 14 meses foi conferido na tela em 19/12/2026. Os prazos do Clarity valem só para dados antigos e não foram verificados na conta |
| 5 | Retenção do IMEI | Vinculada à finalidade e ao status do objeto | Feito no código, **com ressalva**: o código não tem rotina que elimine o IMEI quando o objeto é devolvido ou arquivado (ele só deixa de ser usado para avisos). O texto diz isso. Decisão do Marcos: criar essa rotina (ex.: eliminar 24 meses após devolvido/arquivado) ou manter assim |
| 6 | Conversas: 12 meses e 3 anos | 12 meses após encerrar; preservação por até 3 anos ou prazo adicional em denúncia, fraude, disputa, obrigação legal ou ordem judicial | Feito no código (seção 13; rotina `cron/retencao-conversas` agora NUNCA apaga conversa marcada). A rotina segue DESLIGADA e SEM agendamento (pendente do Marcos: ligar `RETENCAO_CONVERSAS_ATIVO=1` e agendar) |

## B. Itens novos

| Assunto | O que o texto diz | O que falta | Status |
|---|---|---|---|
| Controlador pessoa física | «Backfindr, operado por Marcos Makarara, pessoa física»; canal privacidade@backfindr.com; sem CPF nem endereço; sem «DPO/Encarregado» | CNPJ virá depois: atualizar política, termos e e-mails. Jurídico: se a ausência de endereço e de encarregado designado é aceitável | Feito no código; pendente do Marcos (CNPJ) e de jurídico |
| Publicidade dos registros | Nova seção 5: onde aparecem, o que mostram, Boost, e-mail/telefone/IMEI não divulgados, evitar dados de terceiros | (a) o perfil público mostra nome e data de entrada e hoje não há como ocultar; (b) registros antigos importados e sinais públicos de notícia seguem as regras da própria origem; (c) divulgação nos canais sociais: não verificado quando e como é acionada em produção | Feito no código; pendente do Marcos (a, b, c) |
| Matching com IA | Nova seção 6: o que é enviado (título, descrição, cor, categoria), sem fotos | O código não compara fotos (a instrução previa fotos). Estado da etapa de IA em produção e uso dos dados pelo fornecedor (treinamento): não verificado; o texto diz que não afirma | Feito no código; pendente do Marcos (confirmar) e de jurídico (treinamento) |
| Assistente (OpenAI) | Seção 8 cita a OpenAI e o que o assistente envia | Não verificado se está configurado em produção; contrato e treinamento: não verificado. Antes isto não constava na política | Feito no código; pendente do Marcos e de jurídico |
| Coisa achada | Termos, seção 5 | Revisão do texto | Feito no código; pendente de jurídico |
| Segurança nas devoluções | Termos, seção 6; o código prova que nenhum pagamento envolve a recompensa nem cobra entre usuários | Revisão do texto | Feito no código |
| Limitação de responsabilidade | Termos, seção 11, sem teto ao valor pago | Revisão do texto | Feito no código; pendente de jurídico |
| Boosts | Termos, seção 10: pagamento único no Mercado Pago, 7/30 dias, alerta 7 dias, vale a partir da confirmação do pagamento, só Brasil, reembolso e arrependimento «conforme a legislação aplicável» | **Decisão do Marcos**: política de reembolso, direito de arrependimento (CDC art. 49) e cancelamento. O código registra estorno sem alterar o Boost (`webhooks/mercadopago/route.ts:163-168`). Os preços ficam na página de preços (podem vir do banco) | Feito no código; pendente do Marcos |
| Plano Pro | Termos: «temporariamente indisponível» | Provado: as 3 rotas de assinatura recusam enquanto `NEXT_PUBLIC_MODO_CRESCIMENTO` não for `0` (`stripe/checkout`, `checkout/mercadopago`, `billing`); a página `/pricing` em produção (20/12/2026) não mostra Pro nem Business. Valor da variável em produção: não consegui ler (token da CLI da Vercel recusado); a prova é o comportamento da página | Feito no código |
| QR Code «permanente» | Termos, seção 9 sem promessa absoluta | **Conflito**: `/pricing`, FAQ e `modoCrescimento.ts` (`precosFaqQr`) dizem «O QR Code é permanente». Os Termos não prometem; o site sim. Não alterei o site | Pendente do Marcos |
| Direitos dos titulares | Seção 9 completa (art. 18) e ANPD | Exclusão de conta: **não existe exclusão pela tela** (`dashboard/settings/page.tsx:330`: «Em breve disponível»), nem rotina no código. O texto diz que é por pedido. Falta definir o procedimento interno e o que a equipe apaga (o banco prevê desvincular conversas: `025_conversas.sql`) | Feito no código; pendente do Marcos |
| Prazo de resposta | Prazos da lei e art. 19 | Revisão | Feito no código |
| Cópias de segurança | Seção 7 e 12: «podem existir», dado apagado pode permanecer até substituição | Existência e retenção dos backups: **não verificado hoje** (há registro de 24/11/2026 de uma rotina diária no STATUS.md). Prazo de retenção dos backups desconhecido | Pendente do Marcos |
| Registros de acesso (Marco Civil, art. 15) | Seção 13: o Backfindr não grava IP em claro nas conversas; registros técnicos ficam com os fornecedores | O código não tem tabela de registros de acesso; quais registros a Vercel e os demais guardam e por quanto tempo: não verificado | Pendente do Marcos e de jurídico |
| bf_acquisition no banco | Seção 11: fica enquanto a conta existir, sem prazo automático | Não há rotina de apagamento das colunas `utm_*`, `referrer`, `landing_page` (migration 005). Decisão: criar prazo? | Pendente do Marcos |
| PostHog antes de julho/2026 | Seção 11 diz que dados de cadastro enviados antes podem continuar armazenados | **Não consegui contar** quantos eventos antigos têm nome ou e-mail: não há acesso à conta do PostHog nesta sessão (nenhuma chave no cofre). Pela documentação do PostHog, existe apagar pessoas e seus eventos (interface e API); não testado. Nada foi apagado | Pendente do Marcos |
| Menores de idade | Nenhuma política nova | O código não pergunta idade nem bloqueia menores (nada encontrado em `auth/register`). Decisão pendente do Marcos; não implementado | Pendente do Marcos |
| Recusa da medição no site | Nenhum controle novo | O site não tem controle de recusa (o consentimento do #233 está desligado). Decisão pendente do Marcos; não implementado | Pendente do Marcos |
| Registro de aceite e do aviso do IMEI | — | Hoje **não existe** registro de versão e data do aceite no cadastro nem da versão do aviso do IMEI (só `object_imeis.criado_em`). Preparados: migration 033 (não aplicada) e código atrás de `ACEITE_REGISTRO_ATIVO=1` (desligado). Só o cadastro por e-mail tem o aviso de aceite; login Google, link mágico e Facebook criam conta sem ele | Pendente do Marcos (ordem para aplicar a 033 e ligar) |
| Encerramento por inatividade (180 dias) | — | Já existe: conversa aberta parada há 30 dias vira «arquivada» e recebe o prazo de 12 meses (`lib/conversas.ts:23`, `cron/found-pending-reminders/route.ts:242`). **180 dias seria mais frouxo; não implementei** | Pendente do Marcos (manter 30) |
| Marcas de preservação | — | `denunciada_em` e `em_disputa` existem na tabela, mas **nenhum código as preenche hoje** (não há fluxo de denúncia). A rotina respeita também a disputa de IMEI aberta | Pendente do Marcos (criar o fluxo de denúncia) |

Regra de publicação: o PR continua em rascunho; o Marcos decide o merge depois de ver o diff e os textos.
