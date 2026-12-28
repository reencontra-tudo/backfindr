// Interruptor FIXO da fila de postagem social (Telegram/WhatsApp link). Arquivo pequeno e SEM dependência de banco,
// para poder ser importado no servidor (src/lib/socialPost.ts) e no navegador.
//
// DESLIGADA em 28/12/2026 por decisão do Marcos (DECISOES.md, SOCIAL-01): no Brasil o Telegram não é foco, e as
// tabelas social_settings e social_posts não existem no banco de produção. O código da fila, a
// página do Social Auto, as rotas e o link «Social Auto» do admin continuam como estavam; só a fila fica sem efeito.
//
// Não é variável de ambiente de propósito: religar exige uma mudança de código revisada (ver SOCIAL-01 para o passo a passo).
export const SOCIAL_QUEUE_ATIVA: boolean = false;
