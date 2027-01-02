export const dynamic = 'force-dynamic';
export const maxDuration = 60;

import { NextRequest } from 'next/server';
import { query } from '@/lib/db';
import { MAX_FOTOS, MSG_LIMITE_FOTOS, idDaFoto, lerFotos, objetoDasFotos, revalidarPaginasDaFoto } from '@/lib/fotos';
import { verifyToken, extractTokenFromHeader } from '@/lib/jwt';
import { successResponse, errorResponse, unauthorizedResponse, notFoundResponse, internalErrorResponse } from '@/lib/response';
import { uploadMultipleToR2, deleteMultipleFromR2, detectMimeType } from '@/lib/storage';

/**
 * POST /api/v1/objects/[id]/images
 * Faz upload de imagens para um objeto existente.
 * Body: { images: string[] } — array de data URIs (data:image/jpeg;base64,...)
 *
 * Fluxo:
 *  1. Se R2 estiver configurado → faz upload para Cloudflare R2 e salva URLs
 *  2. Se R2 não estiver configurado → salva Base64 no banco (legado)
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const token = extractTokenFromHeader(request.headers.get('authorization'));
    if (!token) return unauthorizedResponse();
    const payload = verifyToken(token);
    if (!payload) return unauthorizedResponse();

    const body = await request.json();
    const { images } = body as { images: string[] };

    if (!Array.isArray(images) || images.length === 0) {
      return successResponse({ detail: 'images array is required' }, 400);
    }

    // Validar que são data URIs de imagem
    const validImages = images.filter(
      (img) => typeof img === 'string' && img.startsWith('data:image/')
    );

    if (validImages.length === 0) {
      return successResponse({ detail: 'No valid image data URIs provided' }, 400);
    }

    // Dono, bloqueio (legado / sinal público) e limite: tudo conferido ANTES de subir qualquer arquivo ao R2.
    const objeto = await objetoDasFotos(params.id, payload.sub as string);
    if (!objeto) return notFoundResponse();
    if (objeto.bloqueio) return errorResponse(objeto.bloqueio, 403);
    if (objeto.fotos.length + validImages.length > MAX_FOTOS) return errorResponse(MSG_LIMITE_FOTOS, 400);

    // ── Upload para R2 (se configurado) ──────────────────────────────────────
    let newImages: string[] = validImages; // fallback: Base64 original
    let chavesNovas: string[] = [];

    const r2Configured = !!(
      process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY
    );

    if (r2Configured) {
      try {
        const uploads = await uploadMultipleToR2({
          folder: 'objects',
          entityId: params.id,
          images: validImages.map((img) => ({
            data: img,
            mimeType: detectMimeType(img),
          })),
        });
        newImages = uploads.map((u) => u.url);
        chavesNovas = uploads.map((u) => u.key);
      } catch (uploadError) {
        console.error('[R2] Upload failed, falling back to Base64:', uploadError);
        // Mantém Base64 como fallback — não quebra o fluxo
        newImages = validImages;
      }
    }

    // Acréscimo numa única instrução: dois envios (ou um envio e uma remoção) ao mesmo tempo não se sobrescrevem nem passam de 10.
    const result = await query(
      `UPDATE objects
          SET images = (CASE WHEN jsonb_typeof(images) = 'array' THEN images ELSE '[]'::jsonb END) || $1::jsonb, updated_at = NOW()
        WHERE id = $2 AND user_id = $3
          AND jsonb_array_length(CASE WHEN jsonb_typeof(images) = 'array' THEN images ELSE '[]'::jsonb END) + $4::int <= $5::int
    RETURNING images`,
      [JSON.stringify(newImages), params.id, payload.sub, newImages.length, MAX_FOTOS]
    );

    if (result.rows.length === 0) {
      // Outro envio encheu o limite enquanto este subia: o arquivo recém-enviado nunca fez parte da ocorrência e é descartado.
      if (chavesNovas.length) await deleteMultipleFromR2(chavesNovas).catch((e) => console.error('[R2] Limpeza falhou:', e));
      return errorResponse(MSG_LIMITE_FOTOS, 400);
    }

    const photos = lerFotos(result.rows[0].images);
    revalidarPaginasDaFoto(objeto.codigo);

    return successResponse({
      photos,
      count: photos.length,
      storage: r2Configured ? 'r2' : 'base64',
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}

/**
 * GET /api/v1/objects/[id]/images — só o dono. Fotos com identificador estável, o limite e o motivo de bloqueio (se houver).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const token = extractTokenFromHeader(request.headers.get('authorization'));
    if (!token) return unauthorizedResponse();
    const payload = verifyToken(token);
    if (!payload) return unauthorizedResponse();

    const objeto = await objetoDasFotos(params.id, payload.sub as string);
    if (!objeto) return notFoundResponse();
    return successResponse({
      fotos: objeto.fotos.map((url) => ({ id: idDaFoto(url), url })),
      limite: MAX_FOTOS,
      bloqueio: objeto.bloqueio,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}

/**
 * DELETE /api/v1/objects/[id]/images — DESATIVADO. Apagava todas as fotos (inclusive no R2), sem rastro e sem bloqueio de legado.
 * A remoção é uma por vez, em DELETE /api/v1/objects/[id]/images/[fotoId], com retenção do arquivo.
 */
export async function DELETE() {
  return errorResponse('Remover todas as fotos de uma vez não é permitido. Remova uma foto por vez.', 405);
}
