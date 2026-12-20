// Registro de aceite (cadastro) e de versão do aviso do IMEI. SOMENTE SERVIDOR.
// DESLIGADO por padrão: só grava com ACEITE_REGISTRO_ATIVO=1 E com a migration 033 aplicada. Sem a chave, nada muda; sem as colunas, o erro é engolido
// (o cadastro e o IMEI nunca falham por causa do registro).
import { query } from '@/lib/db';
import { VERSAO_TEXTOS_LEGAIS } from './versao';
import { versaoAvisoImei } from './avisosImei';

export const aceiteRegistroAtivo = (env: Record<string, string | undefined> = process.env): boolean => env.ACEITE_REGISTRO_ATIVO === '1';

/** Cadastro por e-mail: guarda a versão dos Termos e da Política exibidos e quando. */
export async function registrarAceiteCadastro(userId: string, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  if (!aceiteRegistroAtivo(env)) return false;
  try {
    await query(`UPDATE users SET termos_versao = $2, politica_versao = $2, termos_aceitos_em = NOW() WHERE id = $1`, [userId, VERSAO_TEXTOS_LEGAIS]);
    return true;
  } catch { console.error('[aceite] registro do cadastro não gravado'); return false; }
}

/** IMEI gravado: guarda qual aviso (proprietário ou achado) estava ao lado do campo, e quando. */
export async function registrarAvisoDoImei(objectId: string, userId: string, env: Record<string, string | undefined> = process.env): Promise<boolean> {
  if (!aceiteRegistroAtivo(env)) return false;
  try {
    const o = await query(`SELECT status FROM objects WHERE id = $1`, [objectId]);
    await query(`UPDATE object_imeis SET aviso_versao = $3, aviso_em = NOW() WHERE object_id = $1 AND user_id = $2`, [objectId, userId, versaoAvisoImei(o.rows[0]?.status as string | undefined)]);
    return true;
  } catch { console.error('[aceite] versão do aviso do IMEI não gravada'); return false; }
}
