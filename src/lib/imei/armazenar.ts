// Gravar, ler (só o titular) e marcar disputa de IMEI. SOMENTE SERVIDOR. Nenhuma função registra o valor em log nem em evento.
import { query } from '@/lib/db';
import { cifrarImei, decifrarImei, hashDoImei, imeiArmazenamentoDisponivel, ImeiIndisponivel } from './cripto';
import { CATEGORIAS_COM_IMEI } from './normalizar';
import { registrarAvisoDoImei } from '@/lib/legal/registroAceite';

export const LIMITE_IMEIS_POR_DIA = 10;     // IMEIs novos por conta em 24 h
export const LIMITE_IMEIS_POR_CONTA = 30;   // IMEIs guardados por conta
export const MSG_LIMITE_IMEI = 'Você atingiu o limite de IMEIs informados. Cadastre sem o IMEI ou tente de novo mais tarde.';

export const categoriaAceitaImei = (categoria: unknown): boolean => typeof categoria === 'string' && CATEGORIAS_COM_IMEI.has(categoria);

/** Cabe mais `novos` IMEIs nesta conta? (antes de gravar o objeto, para não deixar cadastro pela metade) */
export async function cabeMaisImeis(userId: string, objectId: string | null, novos: string[], env = process.env): Promise<boolean> {
  if (novos.length === 0) return true;
  const hashes = novos.map((i) => hashDoImei(i, env));
  const r = await query(
    `SELECT COUNT(*) FILTER (WHERE criado_em > NOW() - INTERVAL '24 hours' AND NOT (object_id = $2 AND imei_hash = ANY($3)))::int AS dia,
            COUNT(*) FILTER (WHERE NOT (object_id = $2 AND imei_hash = ANY($3)))::int AS total
       FROM object_imeis WHERE user_id = $1`,
    [userId, objectId, hashes],
  );
  const { dia = 0, total = 0 } = (r.rows[0] ?? {}) as { dia?: number; total?: number };
  return dia + novos.length <= LIMITE_IMEIS_POR_DIA && total + novos.length <= LIMITE_IMEIS_POR_CONTA;
}

/** Substitui os IMEIs do objeto pelos informados (o titular edita a lista inteira). Devolve os hashes NOVOS (que ainda não estavam no objeto). */
export async function salvarImeisDoObjeto(objectId: string, userId: string, imeis: string[], env = process.env): Promise<string[]> {
  if (!imeiArmazenamentoDisponivel(env)) throw new ImeiIndisponivel();
  const novos = imeis.map((i, k) => ({ posicao: k + 1, hash: hashDoImei(i, env), cifrado: cifrarImei(i, env) }));
  const atuais = await query(`SELECT imei_hash FROM object_imeis WHERE object_id = $1 AND user_id = $2`, [objectId, userId]);
  const jaTinha = new Set((atuais.rows as { imei_hash: string }[]).map((x) => x.imei_hash));
  await query(`DELETE FROM object_imeis WHERE object_id = $1 AND user_id = $2`, [objectId, userId]);
  for (const n of novos) {
    await query(`INSERT INTO object_imeis (object_id, user_id, posicao, imei_hash, imei_cifrado) VALUES ($1, $2, $3, $4, $5)`, [objectId, userId, n.posicao, n.hash, n.cifrado]);
  }
  if (novos.length > 0) await registrarAvisoDoImei(objectId, userId, env); // versão do aviso (desligado por padrão; migration 033)
  // Retirada do IMEI: a marca interna de disputa (guarda o hash) deste objeto some junto com o valor cifrado e o hash de object_imeis (política, seção 12).
  await query(
    `DELETE FROM imei_disputas WHERE (object_id = $1 OR outro_object_id = $1) AND NOT (imei_hash = ANY($2::text[]))`,
    [objectId, novos.map((n) => n.hash)],
  );
  // Disputa e match NÃO são avaliados aqui: a resposta do cadastro faz sempre as mesmas consultas, haja ou não coincidência (a varredura fora do pedido cuida disso).
  return novos.map((n) => n.hash).filter((h) => !jaTinha.has(h));
}

/** Os IMEIs do objeto, decifrados, SÓ para o titular (a rota confere o dono antes). Sem segredos ou com valor ilegível: lista vazia. */
export async function imeisDoTitular(objectId: string, userId: string, env = process.env): Promise<string[]> {
  if (!imeiArmazenamentoDisponivel(env)) return [];
  const r = await query(`SELECT imei_cifrado FROM object_imeis WHERE object_id = $1 AND user_id = $2 ORDER BY posicao`, [objectId, userId]);
  const out: string[] = [];
  for (const row of r.rows as { imei_cifrado: string }[]) { try { out.push(decifrarImei(row.imei_cifrado, env)); } catch { /* valor ilegível: ignora */ } }
  return out;
}

const perdidoOuRoubado = (s: unknown) => s === 'lost' || s === 'stolen';
/** Par perdido/roubado × achado é um MATCH em potencial; qualquer outra combinação entre contas diferentes é uma DISPUTA (revisão interna do admin). */
export const ehParDeMatch = (a: unknown, b: unknown): boolean => (perdidoOuRoubado(a) && b === 'found') || (a === 'found' && perdidoOuRoubado(b));

/** Marca as disputas de um objeto, a partir dos IMEIs que ele já tem gravados (rodado pela varredura, fora do pedido do usuário). */
export async function marcarDisputasDoObjeto(objectId: string): Promise<void> {
  const r = await query(`SELECT user_id, imei_hash FROM object_imeis WHERE object_id = $1`, [objectId]);
  if (r.rows.length === 0) return;
  await marcarDisputas(objectId, r.rows[0].user_id as string, (r.rows as { imei_hash: string }[]).map((x) => x.imei_hash));
}

/** Marca disputa quando o mesmo IMEI existe em OUTRA conta e o par não é perdido×achado. Silencioso: ninguém é avisado nem vê a diferença. */
export async function marcarDisputas(objectId: string, userId: string, hashes: string[]): Promise<void> {
  if (hashes.length === 0) return;
  const meu = await query(`SELECT status FROM objects WHERE id = $1`, [objectId]);
  const meuStatus = meu.rows[0]?.status;
  const outros = await query(
    `SELECT i.imei_hash, i.object_id, i.user_id, o.status
       FROM object_imeis i JOIN objects o ON o.id = i.object_id
      WHERE i.imei_hash = ANY($1) AND i.user_id <> $2 AND i.object_id <> $3`,
    [hashes, userId, objectId],
  );
  for (const o of outros.rows as { imei_hash: string; object_id: string; user_id: string; status: string }[]) {
    if (ehParDeMatch(meuStatus, o.status)) continue;
    const [a, b] = objectId < o.object_id ? [objectId, o.object_id] : [o.object_id, objectId];
    const [ua, ub] = objectId < o.object_id ? [userId, o.user_id] : [o.user_id, userId];
    await query(
      `INSERT INTO imei_disputas (imei_hash, object_id, outro_object_id, user_id, outro_user_id) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (object_id, outro_object_id) DO NOTHING`,
      [o.imei_hash, a, b, ua, ub],
    );
  }
}
