// PONTO ÚNICO dos textos do Boost que dependem de recursos que o código ainda NÃO cumpre, e das chaves que os controlam.
//
// DECISÃO DO MARCOS (20/12/2026): os textos NÃO se perdem. O que hoje não se cumpre só tem a APARIÇÃO suspensa; o texto original fica aqui, literal,
// pronto para voltar quando o recurso existir. O que o Boost realmente faz no código: o registro com Boost em vigor aparece PRIMEIRO na página inicial,
// no feed, nas listas e no mapa durante o período (HomeClient.tsx, feed/query.ts, objects/public/route.ts, objects/map/route.ts). Nada mais.
// Não existe envio de push, e-mail ou aviso por proximidade/raio ligado ao Boost (conferido em 20/12/2026: webhooks/mercadopago/route.ts só grava o
// Boost e registra o evento; nenhuma rota de push lê `boosts`).
//
// TRAVA (leia antes de ligar qualquer chave abaixo):
//   BOOST_ALERTA_PROXIMIDADE_ATIVO  só pode ser ligada quando o envio por proximidade EXISTIR em produção, com prova: um teste automatizado do envio
//                                   e a evidência de que ele ocorre (registro do envio). Sem isso os textos suspensos seriam promessa falsa.
//   BOOST_ALERTA_AREA_VENDA_ATIVO   (Alerta de Área à venda) só junto com a de proximidade.
// Ausente = desligada. Ver docs/boost-desenho-e-trava.md. Um teste falha se alguma chave estiver ligada por padrão ou se um trecho suspenso aparecer
// com a chave desligada.

type Env = Record<string, string | undefined>;

export const boostAlertaProximidadeAtivo = (env: Env = process.env): boolean => env.BOOST_ALERTA_PROXIMIDADE_ATIVO === '1';
export const boostAlertaAreaVendaAtivo = (env: Env = process.env): boolean => env.BOOST_ALERTA_AREA_VENDA_ATIVO === '1';
export const boostExpiracaoAtivo = (env: Env = process.env): boolean => env.BOOST_EXPIRACAO_ATIVO === '1';

/** Textos ORIGINAIS suspensos, literais, com o arquivo e a linha de onde saíram (linhas da `main` em 20/12/2026, 1f77be2). Só aparecem com BOOST_ALERTA_PROXIMIDADE_ATIVO=1. */
export const TEXTOS_SUSPENSOS = {
  billing30d: { origem: 'src/app/dashboard/billing/page.tsx:59', original: 'Destaque por 30 dias + notificação' },
  billingAlerta: { origem: 'src/app/dashboard/billing/page.tsx:60', original: 'Notificação push para usuários próximos' },
  objetoAlerta: { origem: 'src/app/dashboard/objects/[id]/page.tsx:1083', original: 'Aumenta o alerta para pessoas próximas' },
  pricingAlerta: { origem: 'src/app/pricing/client.tsx:306', original: 'Amplia o alerta para pessoas próximas da região' },
  assistente30d: { origem: 'src/app/api/v1/assistant/chat/route.ts:106', original: '- Boost 30 dias (R$ 24,90): destaque por 30 dias + notificação para usuários próximos' },
  assistenteAlerta: { origem: 'src/app/api/v1/assistant/chat/route.ts:107', original: '- Alerta de Área (R$ 14,90): notificação push para usuários num raio de 5 km' },
  objetoPetDesc: { origem: 'src/app/dashboard/objects/[id]/page.tsx:497 (getBoostCopy, texto hoje sem uso na tela)', original: 'Seu pet pode estar circulando pela região. Aumente o alcance da ocorrência para que mais pessoas próximas vejam e possam ajudar.' },
  objetoVeiculoDesc: { origem: 'src/app/dashboard/objects/[id]/page.tsx:503 (getBoostCopy, texto hoje sem uso na tela)', original: 'Veículos roubados precisam de divulgação rápida. Destaque a ocorrência para ampliar a visibilidade regional.' },
  termosPeriodo: { origem: 'src/lib/legal/termos.ts:63 (§10, 1º item)', original: 'por um período de 7 dias, de 30 dias ou, no alerta regional, de 7 dias' },
} as const;

/** O que aparece no lugar, desligada a chave: só o que o código entrega. */
export const TEXTO_EFEITO_BOOST = (dias: number): string => `Seu registro aparece primeiro na página inicial, no feed, nas listas e no mapa por ${dias} dias`;
export const FRASE_LIMITE_BOOST = 'O Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.';
const NEUTRO_ALERTA = 'Mesmo efeito do Boost de 7 dias: seu registro aparece primeiro na página inicial, no feed, nas listas e no mapa por 7 dias';

export const descBilling30d = (env: Env = process.env): string => boostAlertaProximidadeAtivo(env) ? TEXTOS_SUSPENSOS.billing30d.original : TEXTO_EFEITO_BOOST(30);
export const descBillingAlerta = (env: Env = process.env): string => boostAlertaProximidadeAtivo(env) ? TEXTOS_SUSPENSOS.billingAlerta.original : NEUTRO_ALERTA;
export const descObjetoAlerta = (env: Env = process.env): string => boostAlertaProximidadeAtivo(env) ? TEXTOS_SUSPENSOS.objetoAlerta.original : NEUTRO_ALERTA;
export const descPricingAlerta = (env: Env = process.env): string => boostAlertaProximidadeAtivo(env) ? TEXTOS_SUSPENSOS.pricingAlerta.original : NEUTRO_ALERTA;

/** Linhas do bloco «BOOST» do assistente. O Alerta de Área só entra com a venda ligada. */
export function linhasBoostAssistente(env: Env = process.env): string {
  const prox = boostAlertaProximidadeAtivo(env);
  const l = [
    '- Boost 7 dias (R$ 9,90): seu registro aparece primeiro na página inicial, no feed, nas listas e no mapa por 7 dias',
    prox ? TEXTOS_SUSPENSOS.assistente30d.original : '- Boost 30 dias (R$ 24,90): o mesmo efeito, por 30 dias (sai mais barato por dia)',
  ];
  if (boostAlertaAreaVendaAtivo(env)) l.push(prox ? TEXTOS_SUSPENSOS.assistenteAlerta.original : '- Alerta de Área (R$ 14,90): mesmo efeito do Boost de 7 dias');
  l.push(`- ${FRASE_LIMITE_BOOST}`);
  return l.join('\n');
}

/** Trecho do período no Termos §10. Desligada a venda do alerta, só 7 e 30 dias. */
export function trechoPeriodoTermos(env: Env = process.env): string {
  if (boostAlertaAreaVendaAtivo(env)) return TEXTOS_SUSPENSOS.termosPeriodo.original;
  return 'por um período de 7 dias ou de 30 dias, conforme o plano escolhido';
}

// ── Valor por dia (calculado dos preços lidos de payment_settings; nenhum número fixo aqui) ──
export const brl = (n: number): string => `R$ ${n.toFixed(2).replace('.', ',')}`;
export const rotuloValorPorDia = (preco: number, dias: number): string => `${brl(preco / dias)} por dia`;
/** O plano de 30 dias é o mais barato por dia? (calculado, não afirmado) */
export const trintaSaiMaisBarato = (p7: number, p30: number): boolean => p7 > 0 && p30 > 0 && p30 / 30 < p7 / 7;
export const ROTULO_MAIS_BARATO = 'Sai mais barato por dia';
