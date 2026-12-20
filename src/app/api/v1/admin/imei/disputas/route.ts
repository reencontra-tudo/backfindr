export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminGuard';
import { query } from '@/lib/db';
import { successResponse, internalErrorResponse } from '@/lib/response';

// GET /api/v1/admin/imei/disputas — revisão interna: ids dos dois objetos e das duas contas e o início do hash (nunca o IMEI). Só admin. Somente leitura.
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;
  try {
    const r = await query(
      `SELECT id, left(imei_hash, 10) AS hash_inicio, object_id, outro_object_id, user_id, outro_user_id, estado, criada_em
         FROM imei_disputas ORDER BY criada_em DESC LIMIT 200`,
    );
    return successResponse({ disputas: r.rows });
  } catch (e) {
    return internalErrorResponse(e);
  }
}
