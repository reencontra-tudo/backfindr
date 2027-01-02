// Fotos da ocorrência depois do cadastro (ver, incluir e remover na edição). Regras registradas em DECISOES.md (FOTO-01).
// SÓ servidor: usa node:crypto. A tela recebe ids e o limite pela rota GET /api/v1/objects/[id]/images.
import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { query } from '@/lib/db';
import { SYSTEM_ACCOUNT_ID } from '@/lib/systemAccount';

export const MAX_FOTOS = 10;
export const DIAS_RETENCAO_FOTO = 90;
export const ACAO_FOTO_REMOVIDA = 'foto_removida';

export const MSG_LIMITE_FOTOS = `Limite de ${MAX_FOTOS} fotos por ocorrência. Remova alguma antes de incluir outra.`;
export const MSG_BLOQUEIO_LEGADO = 'Registros e contas antigos (Webjetos) não permitem incluir nem remover fotos.';
export const MSG_BLOQUEIO_SINAL = 'Ocorrências de sinal público não permitem incluir nem remover fotos.';

/** Identificador estável da foto: depende só do conteúdo guardado (URL do R2 ou data URI antigo), não da posição. */
export const idDaFoto = (foto: string): string => createHash('sha256').update(foto).digest('hex').slice(0, 32);

export function lerFotos(bruto: unknown): string[] {
  try {
    const v = typeof bruto === 'string' ? JSON.parse(bruto) : bruto;
    return Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}

export interface ObjetoDasFotos { fotos: string[]; bloqueio: string | null; codigo: string | null }

/** A ocorrência DO DONO com as fotos e o motivo de bloqueio (legado ou sinal público). null = não existe ou não é dele. */
export async function objetoDasFotos(objectId: string, userId: string): Promise<ObjetoDasFotos | null> {
  const r = await query(
    `SELECT o.images, o.qr_code, o.source, o.is_legacy, u.is_legacy AS dono_legado
       FROM objects o LEFT JOIN users u ON u.id = o.user_id
      WHERE o.id = $1 AND o.user_id = $2`,
    [objectId, userId]
  );
  const o = r.rows[0];
  if (!o) return null;
  const bloqueio = o.source === 'public_signal' || userId === SYSTEM_ACCOUNT_ID ? MSG_BLOQUEIO_SINAL
    : o.is_legacy === true || o.dono_legado === true ? MSG_BLOQUEIO_LEGADO : null;
  return { fotos: lerFotos(o.images), bloqueio, codigo: (o.qr_code as string) ?? null };
}

/**
 * Invalida as páginas guardadas pelo Next que mostram a foto. O Feed ainda tem memória de 2 min por instância (lib/feed/query.ts) e, como o mapa
 * e a API do Feed, cache de borda: esses podem levar alguns minutos para refletir.
 */
export function revalidarPaginasDaFoto(codigo: string | null) {
  const caminhos: [string, 'page'?][] = [['/feed/[[...slug]]', 'page']];
  if (codigo) caminhos.push([`/objeto/${codigo}`], [`/scan/${codigo}`]);
  for (const [caminho, tipo] of caminhos) {
    // Falha de invalidação nunca desfaz a mudança já gravada: a página se atualiza no prazo normal do cache.
    try { revalidatePath(caminho, tipo); } catch (e) { console.warn('[fotos] não invalidou', caminho, e instanceof Error ? e.message : ''); }
  }
}
