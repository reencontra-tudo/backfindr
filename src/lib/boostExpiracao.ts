// Encerramento dos Boosts vencidos. SOMENTE SERVIDOR. Chamado pelo cron/matching atrás de BOOST_EXPIRACAO_ATIVO (desligada por padrão), dentro de try/catch.
// Mexe SÓ em vencidos: objetos com is_boosted = true e boost_expires_at já passado; boosts 'active' com expires_at já passado (status passa a 'expired' e a coluna booleana `active` passa a false; nenhum código lê essa coluna, conferido em 20/12/2026).
// Não toca em updated_at do objeto (a ordenação das listas usa essa coluna) nem em boost_expires_at (fica como histórico).
import { query } from '@/lib/db';

export async function encerrarBoostsVencidos(): Promise<{ objetos: number; boosts: number }> {
  const o = await query(
    `UPDATE objects SET is_boosted = false WHERE is_boosted = true AND boost_expires_at IS NOT NULL AND boost_expires_at <= NOW()`
  );
  const b = await query(
    `UPDATE boosts SET status = 'expired', active = false, updated_at = NOW() WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= NOW()`
  );
  return { objetos: o.rowCount ?? 0, boosts: b.rowCount ?? 0 };
}
