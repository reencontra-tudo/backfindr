export const dynamic = 'force-dynamic';
import { successResponse } from '@/lib/response';
import { boostAceiteAtivo } from '@/lib/legal/aceiteBoost';
import { boostAlertaAreaVendaAtivo, boostAlertaProximidadeAtivo } from '@/lib/boostCopy';
import { getBoostPrices } from '@/lib/boostPrecos';

// GET /api/v1/boost/config — as telas perguntam: mostrar aviso e caixa de aceite? Alerta de Área à venda? Textos de proximidade liberados? Preços atuais
// (lidos de payment_settings, para calcular o valor por dia sem número fixo no código). Público, sem dado pessoal nenhum.
export async function GET() {
  const precos = await getBoostPrices();
  return successResponse({ aceite: boostAceiteAtivo(), alerta_venda: boostAlertaAreaVendaAtivo(), alerta_proximidade: boostAlertaProximidadeAtivo(), precos });
}
