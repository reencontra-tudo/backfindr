// Boost só para ocorrências PERDIDAS e ROUBADAS (decisão do Marcos, 20/12/2026). Protegido, achado e qualquer outro status não têm Boost.
// Função pura: a MESMA regra é usada pelo servidor (que recusa a compra) e pelas telas (que não mostram a oferta).
// A trava vale para COMPRAR um Boost. Um Boost já pago continua ativado pelo webhook mesmo que o status do objeto tenha mudado
// entre o checkout e o pagamento (o dinheiro já foi cobrado); Boosts existentes não são alterados.

export const MSG_BOOST_STATUS_INVALIDO = 'O Boost só está disponível para objetos perdidos ou roubados.';
export const CODIGO_BOOST_STATUS_INVALIDO = 'boost_status_invalido';

export function boostPermitidoParaStatus(status: unknown): boolean {
  return status === 'lost' || status === 'stolen';
}
