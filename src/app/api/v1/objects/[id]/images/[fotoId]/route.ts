export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextRequest } from 'next/server';
import { getClient } from '@/lib/db';
import { verifyToken, extractTokenFromHeader } from '@/lib/jwt';
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse } from '@/lib/response';
import { uploadToR2, detectMimeType, isR2Url } from '@/lib/storage';
import { ACAO_FOTO_REMOVIDA, DIAS_RETENCAO_FOTO, idDaFoto, lerFotos, objetoDasFotos, revalidarPaginasDaFoto } from '@/lib/fotos';

const MSG_NAO_ACHOU = 'Foto não encontrada. Recarregue a página e tente de novo.';
const MSG_FALHA = 'Não foi possível remover a foto agora. Nada foi alterado.';

/**
 * DELETE /api/v1/objects/[id]/images/[fotoId] — o DONO remove UMA foto.
 * A foto sai da ocorrência; o arquivo NÃO é apagado: fica retido (90 dias) com registro em `auditoria` (quem, quando, qual objeto).
 * Não há apagamento automático. O autor vai em `depois.quem` e NÃO em `ator_id`: a trilha só aceita INSERT, e a chave estrangeira
 * `ator_id … ON DELETE SET NULL` tentaria um UPDATE ao excluir a conta, o que impediria a exclusão (pedido de LGPD).
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; fotoId: string } }
) {
  try {
    const token = extractTokenFromHeader(request.headers.get('authorization'));
    if (!token) return unauthorizedResponse();
    const payload = verifyToken(token);
    if (!payload) return unauthorizedResponse();
    const userId = payload.sub as string;

    const objeto = await objetoDasFotos(params.id, userId);
    if (!objeto) return notFoundResponse();
    if (objeto.bloqueio) return errorResponse(objeto.bloqueio, 403);
    const foto = objeto.fotos.find((f) => idDaFoto(f) === params.fotoId);
    if (!foto) return errorResponse(MSG_NAO_ACHOU, 404);

    // Foto antiga em base64: o arquivo É o texto guardado na ocorrência. Antes de tirar, vira arquivo no R2 (a trilha é imutável e não
    // pode guardar o conteúdo, senão um pedido de apagamento não o alcançaria). Sem R2, nada é removido.
    let arquivo = foto;
    if (!isR2Url(foto)) {
      try {
        arquivo = (await uploadToR2({ folder: 'objects', entityId: `${params.id}/removidas`, data: foto, mimeType: detectMimeType(foto) })).url;
      } catch (e) {
        console.error('[fotos] não foi possível guardar a foto antiga:', e);
        return errorResponse(MSG_FALHA, 503);
      }
    }

    // Tirar da ocorrência e registrar: as duas coisas ou nenhuma.
    const client = await getClient();
    let photos: string[];
    try {
      await client.query('BEGIN');
      const r = await client.query('SELECT images FROM objects WHERE id = $1 AND user_id = $2 FOR UPDATE', [params.id, userId]);
      const atuais = lerFotos(r.rows[0]?.images);
      const posicao = atuais.findIndex((f) => idDaFoto(f) === params.fotoId);
      if (posicao < 0) { await client.query('ROLLBACK'); return errorResponse(MSG_NAO_ACHOU, 404); }
      photos = atuais.filter((_, i) => i !== posicao);
      await client.query('UPDATE objects SET images = $1::jsonb, updated_at = NOW() WHERE id = $2 AND user_id = $3', [JSON.stringify(photos), params.id, userId]);
      await client.query(
        `INSERT INTO auditoria (ator_id, acao, alvo_tipo, alvo_id, antes, depois) VALUES (NULL, $1, 'objeto', $2, $3::jsonb, $4::jsonb)`,
        [
          ACAO_FOTO_REMOVIDA,
          params.id,
          JSON.stringify({ arquivo, origem: isR2Url(foto) ? 'url' : 'base64', foto_id: params.fotoId, posicao }),
          JSON.stringify({ quem: userId, reter_ate: new Date(Date.now() + DIAS_RETENCAO_FOTO * 86_400_000).toISOString() }),
        ]
      );
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }

    revalidarPaginasDaFoto(objeto.codigo);
    return successResponse({ photos, count: photos.length });
  } catch (error) {
    console.error('[fotos] remoção falhou:', error);
    return errorResponse(MSG_FALHA, 500);
  }
}
