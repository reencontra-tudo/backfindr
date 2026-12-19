// Match por IMEI: o mesmo IMEI (por hash) num objeto perdido/roubado e num achado, de contas diferentes, abre UMA conversa «aguardando o dono» pelo fluxo de mensagens
// que já existe (aviso, aceite, «É o meu»). O IMEI não aparece em nenhum texto, e-mail, push, sino, evento nem resposta: só o hash cruza os dois cadastros.
// REGRAS VIGENTES respeitadas (F-30, F-31, C-01, MC-02): objeto NOVO (depois de MATCHING_DESDE), nenhum dos dois legado (objeto nem dono), status opostos
// (perdido/roubado × achado), ordem das datas da OCORRÊNCIA, nenhum sinal público, contas diferentes, par avaliado uma vez só.
// Só roda com IMEI_MATCH_ATIVO=1 + MATCHING_ATIVO=1 + MENSAGENS_ATIVO=1 (ver cripto.ts). Falha aqui nunca derruba quem chamou.
import { query } from '@/lib/db';
import { donoRecebeAvisos, notificarSino, registrarSistema, tituloLimpo } from '@/lib/conversas';
import { avisarDono } from '@/lib/conversasAviso';
import { recordEvent } from '@/lib/events';
import { SYSTEM_ACCOUNT_ID } from '@/lib/systemAccount';
import { objetoEhNovoParaMatching, ordemDeDatasValida, ehSinalPublico, papeisDoPar, statusDosCandidatos } from '@/lib/matchingFiltro';
import { imeiMatchAtivo } from './cripto';

export const TEXTO_PRIMEIRA_MENSAGEM_IMEI = 'O número de identificação do aparelho informado no cadastro de um objeto achado coincide com o do seu cadastro. Você decide se quer conversar.';
export const TEXTO_SINO_ACHADOR = 'O número de identificação do aparelho que você cadastrou coincide com o de outro cadastro. O dono foi avisado e decide se quer conversar. Não há garantia de resposta.';
export const TITULO_SINO_ACHADOR = 'Aviso enviado ao dono';

interface Linha { id: string; user_id: string | null; status: string; title: string; category: string; source: string | null; is_legacy: boolean | null; created_at: unknown; occurrence_date: unknown }

/** Roda o match por IMEI para um objeto. Devolve quantas conversas novas abriu (0 quando desligado, sem IMEI ou sem par). Nunca lança. */
export async function executarMatchPorImei(objectId: string, env = process.env): Promise<number> {
  try {
    if (!imeiMatchAtivo(env)) return 0;
    const base = await query(`SELECT id, user_id, status, title, category, source, is_legacy, created_at, occurrence_date FROM objects WHERE id = $1`, [objectId]);
    const obj = base.rows[0] as Linha | undefined;
    if (!obj || !obj.user_id || obj.user_id === SYSTEM_ACCOUNT_ID || obj.is_legacy === true || ehSinalPublico(obj)) return 0;
    // o dono do gatilho também não pode ser legado nem conta de sistema (regra B)
    const dono = await query(`SELECT COALESCE(is_legacy, false) AS legado, COALESCE(is_system_account, false) AS sistema FROM users WHERE id = $1`, [obj.user_id]);
    if (!dono.rows[0] || dono.rows[0].legado === true || dono.rows[0].sistema === true) return 0;
    if (statusDosCandidatos(obj.status).length === 0) return 0; // só perdido, roubado e achado participam
    if (!objetoEhNovoParaMatching(obj.created_at)) return 0;    // regra A

    const cand = await query(
      `SELECT DISTINCT o.id, o.user_id, o.status, o.title, o.category, o.source, o.is_legacy, o.created_at, o.occurrence_date
         FROM object_imeis a
         JOIN object_imeis b ON b.imei_hash = a.imei_hash AND b.user_id <> a.user_id
         JOIN objects o ON o.id = b.object_id
        WHERE a.object_id = $1 AND o.status = ANY($2) AND o.id <> $1
          AND o.is_legacy = false AND o.source IS DISTINCT FROM 'public_signal' AND o.user_id IS DISTINCT FROM $3::uuid
          AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = o.user_id AND (u.is_legacy IS TRUE OR u.is_system_account IS TRUE))`,
      [objectId, statusDosCandidatos(obj.status), SYSTEM_ACCOUNT_ID],
    );

    let abertas = 0;
    for (const c of cand.rows as Linha[]) {
      if (!objetoEhNovoParaMatching(c.created_at)) continue;      // regra A (o outro lado também é novo)
      if (!ordemDeDatasValida(obj, c)) continue;                  // regra C
      const papeis = papeisDoPar(obj, c);
      if (!papeis) continue;
      if (await abrirConversaDoPar(papeis.perdido, papeis.achado)) abertas++;
    }
    return abertas;
  } catch (e) {
    console.error('[imei] match falhou:', (e as Error)?.name ?? 'erro'); // nunca o valor nem a mensagem do banco
    return 0;
  }
}

async function abrirConversaDoPar(perdido: Linha, achado: Linha): Promise<boolean> {
  const donoId = perdido.user_id as string; const achadorId = achado.user_id as string;
  // «par já avaliado» (qualquer resultado) não volta: a tabela é a trava
  const marca = await query(`INSERT INTO imei_matches (lost_object_id, found_object_id) VALUES ($1, $2) ON CONFLICT (lost_object_id, found_object_id) DO NOTHING RETURNING id`, [perdido.id, achado.id]);
  if (marca.rows.length === 0) return false;
  const ativa = await query(`SELECT id FROM conversas WHERE object_id = $1 AND achador_id = $2 AND estado IN ('aguardando','aberta')`, [perdido.id, achadorId]);
  if (ativa.rows.length > 0) { await query(`UPDATE imei_matches SET conversa_id = $1 WHERE id = $2`, [ativa.rows[0].id, marca.rows[0].id]); return false; }
  let conversaId: string;
  try {
    const ins = await query(
      `INSERT INTO conversas (object_id, objeto_titulo, achador_id, dono_id, estado, primeira_mensagem) VALUES ($1, $2, $3, $4, 'aguardando', $5) RETURNING id`,
      [perdido.id, tituloLimpo(perdido.title), achadorId, donoId, TEXTO_PRIMEIRA_MENSAGEM_IMEI],
    );
    conversaId = ins.rows[0].id as string;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return false;
    throw e;
  }
  await registrarSistema(conversaId, TEXTO_PRIMEIRA_MENSAGEM_IMEI);
  await query(`UPDATE imei_matches SET conversa_id = $1 WHERE id = $2`, [conversaId, marca.rows[0].id]);
  recordEvent({ object_id: perdido.id, type: 'conversa_aviso', title: 'Aviso por identificação do aparelho (aguardando o dono)', source: 'system', metadata: { conversa_id: conversaId, via: 'identificador' } }).catch(() => {});
  // Os dois lados: o dono (sino + push + e-mail de texto fixo, só se puder receber) e o achador (sino de texto fixo, só se puder receber).
  if (await donoRecebeAvisos(donoId, perdido.id)) await avisarDono(donoId, conversaId, { id: perdido.id, title: perdido.title, category: perdido.category, status: perdido.status });
  if (await donoRecebeAvisos(achadorId, achado.id)) await notificarSino(achadorId, { tipo: 'conversa_aviso_achador', titulo: TITULO_SINO_ACHADOR, texto: TEXTO_SINO_ACHADOR, conversaId });
  return true;
}
