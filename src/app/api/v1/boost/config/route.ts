export const dynamic = 'force-dynamic';
import { successResponse } from '@/lib/response';
import { boostAceiteAtivo } from '@/lib/legal/aceiteBoost';

// GET /api/v1/boost/config — a tela pergunta se deve mostrar o aviso e a caixa de aceite antes de pagar. Público, sem dado nenhum.
export async function GET() {
  return successResponse({ aceite: boostAceiteAtivo() });
}
