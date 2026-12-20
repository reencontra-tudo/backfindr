// Varredura FORA do pedido do usuário: marca disputas e abre os avisos por IMEI dos objetos com IMEI cadastrado ou alterado nas últimas 48 h.
// Roda só no servidor, por cron. Idempotente (o par já avaliado não volta). Devolve contagens, nunca valores.
import { query } from '@/lib/db';
import { marcarDisputasDoObjeto } from './armazenar';
import { executarMatchPorImei } from './matchPorImei';
import { imeiArmazenamentoDisponivel } from './cripto';

export const JANELA_HORAS = 48;
export const LIMITE_POR_VARREDURA = 200;

export async function varrerImeisRecentes(env = process.env): Promise<{ objetos: number; avisos: number }> {
  if (!imeiArmazenamentoDisponivel(env)) return { objetos: 0, avisos: 0 };
  const r = await query(
    `SELECT DISTINCT i.object_id FROM object_imeis i JOIN objects o ON o.id = i.object_id
      WHERE GREATEST(i.criado_em, o.updated_at) > NOW() - ($1 || ' hours')::interval LIMIT ${LIMITE_POR_VARREDURA}`,
    [String(JANELA_HORAS)],
  );
  let avisos = 0;
  for (const row of r.rows as { object_id: string }[]) {
    try { await marcarDisputasDoObjeto(row.object_id); } catch (e) { console.error('[imei] disputa falhou:', (e as Error)?.name ?? 'erro'); }
    avisos += await executarMatchPorImei(row.object_id, env);
  }
  return { objetos: r.rows.length, avisos };
}
