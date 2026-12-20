export const dynamic = 'force-dynamic';
import { successResponse } from '@/lib/response';
import { imeiArmazenamentoDisponivel, imeiMatchAtivo } from '@/lib/imei/cripto';

// GET /api/v1/imei/config — a tela pergunta se pode mostrar o campo de IMEI (os dois segredos do servidor estão definidos) e se o aviso de match está ligado (texto da dica). Público, sem dado nenhum.
export async function GET() {
  return successResponse({ disponivel: imeiArmazenamentoDisponivel(), match: imeiMatchAtivo() });
}
