// Registro do aceite da compra do Boost. SOMENTE SERVIDOR.
// DESLIGADO por padrão (BOOST_ACEITE_ATIVO=1 liga). OPOSTO do aceite do cadastro: aqui, se o aceite não puder ser gravado, a compra NÃO prossegue
// (sem a prova do consentimento não se cria a preferência de pagamento). Exige a migration 034 aplicada ANTES de ligar a chave.
import { query } from '@/lib/db';
import { VERSAO_AVISO_BOOST, PLANO_DIAS, MSG_ACEITE_OBRIGATORIO, MSG_ACEITE_NAO_REGISTRADO, type PlanoBoost } from './avisoBoost';

export const boostAceiteAtivo = (env: Record<string, string | undefined> = process.env): boolean => env.BOOST_ACEITE_ATIVO === '1';

export const CODIGO_ACEITE_OBRIGATORIO = 'aceite_boost_obrigatorio';
export const CODIGO_ACEITE_NAO_REGISTRADO = 'aceite_boost_nao_registrado';

export type ResultadoAceiteBoost =
  | { ok: true; aceiteId: string | null }
  | { ok: false; status: 400 | 503; codigo: string; mensagem: string };

/** Corpo esperado: `aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST }`. A versão e o plano gravados são os do SERVIDOR, não os que o navegador diz. */
export function aceiteInformado(corpo: unknown): boolean {
  const a = (corpo as { aceite_boost?: { aceito?: unknown; versao?: unknown } } | null)?.aceite_boost;
  return a?.aceito === true && a?.versao === VERSAO_AVISO_BOOST;
}

export async function exigirAceiteBoost(
  args: { userId: string; objectId: string; plano: PlanoBoost; corpo: unknown },
  env: Record<string, string | undefined> = process.env,
): Promise<ResultadoAceiteBoost> {
  if (!boostAceiteAtivo(env)) return { ok: true, aceiteId: null };
  if (!aceiteInformado(args.corpo)) return { ok: false, status: 400, codigo: CODIGO_ACEITE_OBRIGATORIO, mensagem: MSG_ACEITE_OBRIGATORIO };
  try {
    const r = await query(
      `INSERT INTO boost_aceites (user_id, object_id, boost_tipo, plano_dias, aviso_versao) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [args.userId, args.objectId, args.plano, PLANO_DIAS[args.plano], VERSAO_AVISO_BOOST],
    );
    const id = r.rows?.[0]?.id;
    if (!id) throw new Error('sem id');
    return { ok: true, aceiteId: String(id) };
  } catch {
    console.error('[boost-aceite] aceite não gravado; compra não prossegue');
    return { ok: false, status: 503, codigo: CODIGO_ACEITE_NAO_REGISTRADO, mensagem: MSG_ACEITE_NAO_REGISTRADO };
  }
}

/** Guarda o id da preferência de pagamento junto ao aceite (melhor esforço: o aceite já está gravado). */
export async function vincularPreferenciaAoAceite(aceiteId: string | null, preferenceId: unknown): Promise<void> {
  if (!aceiteId || !preferenceId) return;
  try { await query(`UPDATE boost_aceites SET preference_id = $2 WHERE id = $1`, [aceiteId, String(preferenceId)]); }
  catch { console.error('[boost-aceite] preferência não vinculada ao aceite'); }
}
