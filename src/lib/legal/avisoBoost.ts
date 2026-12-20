// Aviso e caixa de aceite da compra do Boost (sem reembolso depois do pagamento; exceção: falha do serviço). Texto único, lido pela tela e pelos Termos.
// DECISÃO DO MARCOS (20/12/2026). Não é parecer jurídico: o texto final passa por advogado humano antes de ser ligado (BOOST_ACEITE_ATIVO).
// O Boost entrega só o que o código faz: o registro aparece antes nas listas, no feed e no mapa durante o período. NÃO prometer recuperação do objeto.
import { VERSAO_TEXTOS_LEGAIS, EMAIL_CONTATO_LEGAL } from './versao';
import { FRASE_LIMITE_BOOST } from '../boostCopy';

export type PlanoBoost = '7d' | '30d' | 'alert';

/**
 * Tipo gravado no banco (`boost_7`, `boost_30`, `alert_area`; em modo teste `7d`, `30d`, `alert`) → plano que a rota de compra aceita. Desconhecido: null.
 * Alerta de Área fora da venda (padrão): quem renova uma compra antiga de alerta renova como 7 dias (a rota recusaria `alert`); com a venda ligada, `alert`.
 */
export const planoDoTipoGravado = (tipo: string | null | undefined, alertaVenda: boolean = false): PlanoBoost | null => {
  const alerta: PlanoBoost = alertaVenda ? 'alert' : '7d';
  return ({ '7d': '7d', '30d': '30d', alert: alerta, boost_7: '7d', boost_30: '30d', alert_area: alerta } as Record<string, PlanoBoost>)[String(tipo)] ?? null;
};

export const PLANO_DIAS: Record<PlanoBoost, number> = { '7d': 7, '30d': 30, alert: 7 };
export const NOME_PLANO: Record<PlanoBoost, string> = { '7d': 'Boost de 7 dias', '30d': 'Boost de 30 dias', alert: 'Alerta Regional de 7 dias' };

/** Versão registrada junto ao aceite: a mesma data dos textos legais + o aviso do Boost («AAAA-MM-DD:boost»). */
export const VERSAO_AVISO_BOOST = `${VERSAO_TEXTOS_LEGAIS}:boost`;

export const TITULO_AVISO_BOOST = 'Antes de pagar, leia';

export const textoAvisoBoost = (plano: PlanoBoost): string[] => {
  const dias = PLANO_DIAS[plano];
  const comum = [
    'O Boost começa assim que o pagamento é confirmado.',
    'Por isso, depois do pagamento não há reembolso nem desistência, mesmo que você encontre o objeto antes do fim do prazo.',
    `Se o Boost não for ativado ou não funcionar por falha nossa, devolvemos o valor. Para pedir, escreva para ${EMAIL_CONTATO_LEGAL}.`,
  ];
  const especifico = plano === '30d'
    ? 'Este plano dura 30 dias. É um prazo longo: se você encontrar o objeto no meio dele, o valor pago não é devolvido, nem em parte.'
    : `Este plano dura ${dias} dias. Se você encontrar o objeto antes do fim, o valor pago não é devolvido, nem em parte.`;
  return [comum[0], comum[1], especifico, comum[2], FRASE_LIMITE_BOOST];
};

export const TEXTO_CAIXA_BOOST =
  'Quero que o Boost comece agora e entendo que, depois do pagamento, não poderei desistir nem pedir reembolso, salvo falha do serviço. Abro mão do direito de arrependimento de 7 dias.';

export const MSG_ACEITE_OBRIGATORIO = 'Para continuar, leia o aviso e marque a caixa de aceite do Boost.';
export const MSG_ACEITE_NAO_REGISTRADO = 'Não foi possível registrar o seu aceite agora. Nada foi cobrado. Tente novamente em alguns minutos.';
