import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { requireAdmin } from '@/lib/adminGuard';
import { esc } from '@/lib/email';
import { deliverEmail } from '@/lib/emailSend';
import { successResponse, internalErrorResponse } from '@/lib/response';
import { ocorrenciaForaDoBrasil } from '@/lib/regiaoBoost';

export const dynamic = 'force-dynamic';

// Dias em que as notificações de reengajamento são enviadas
const NOTIFICATION_DAYS = [3, 7, 15, 30];

const MESSAGES: Record<number, { subject: string; body: string }> = {
  3: {
    subject: 'Seu item ainda não foi encontrado 😔',
    body: `Seu item ainda não foi localizado.\n\nUm Boost faz seu registro aparecer primeiro na página inicial, no feed, nas listas e no mapa 👇\nhttps://backfindr.com/dashboard\n\nO Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.`,
  },
  7: {
    subject: 'Já faz uma semana — vale a pena tentar 🙏',
    body: `Já faz 7 dias desde que você registrou seu item.\n\nUm Boost coloca sua publicação em destaque: ela aparece primeiro na página inicial, no feed, nas listas e no mapa 👇\nhttps://backfindr.com/dashboard\n\nO Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.`,
  },
  15: {
    subject: 'Sua publicação está menos visível ⚠️',
    body: `Sua publicação está perdendo visibilidade com o tempo.\n\nUm Boost volta a colocar seu registro em primeiro na página inicial, no feed, nas listas e no mapa 👇\nhttps://backfindr.com/dashboard\n\nO Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.`,
  },
  30: {
    subject: 'Último aviso — mantenha sua busca ativa 🔔',
    body: `Já faz 30 dias. Sua publicação ainda está ativa, mas com visibilidade reduzida.\n\nMantenha sua busca ativa por mais 30 dias 👇\nhttps://backfindr.com/dashboard\n\nO Boost aumenta a visibilidade do seu registro, mas não garante que o objeto seja encontrado.`,
  },
};

// POST /api/v1/admin/boost-notifications — executar job de notificações
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const sent: { object_id: string; user_email: string; day: number }[] = [];
  const skipped: { object_id: string; day: number; reason: string }[] = [];

  try {
    for (const day of NOTIFICATION_DAYS) {
      // Buscar objetos com status lost/stolen, sem boost ativo, criados há ~X dias
      // e que ainda não receberam notificação desse dia
      const result = await query(
        `SELECT o.id as object_id, o.title, o.created_at, o.latitude, o.longitude, o.location,
                u.id as user_id, u.email, u.name
         FROM objects o
         JOIN users u ON o.user_id = u.id
         WHERE o.status IN ('lost', 'stolen')
           AND (o.is_boosted = false OR o.boost_expires_at < NOW())
           AND o.created_at <= NOW() - INTERVAL '${day} days'
           AND o.created_at > NOW() - INTERVAL '${day + 1} days'
           AND NOT EXISTS (
             SELECT 1 FROM boost_notifications bn
             WHERE bn.object_id = o.id AND bn.day = ${day}
           )
         LIMIT 100`
      );

      // Fora do Brasil não há Boost: não se oferece.
      for (const row of result.rows.filter((r) => !ocorrenciaForaDoBrasil(r))) {
        try {
          const msg = MESSAGES[day];

          // Aviso promocional de boost: categoria 'marketing' (exige opt-in e endereço não suprimido).
          const sendResult = await deliverEmail({
            to: row.email,
            subject: msg.subject,
            category: 'marketing',
            source: 'boost_nudge',
            recipient: { id: row.user_id },
            html: `<p>Olá, ${esc(row.name)}!</p><p>${esc(msg.body).replace(/\n/g, '<br>')}</p>`,
          });

          if (!sendResult.ok) {
            const why = sendResult.status === 'skipped' ? `ignorado: ${sendResult.reason}` : `falha: ${sendResult.error}`;
            skipped.push({ object_id: row.object_id, day, reason: why });
            continue;
          }

          // Só registra como notificado se o e-mail realmente saiu.
          await query(
            `INSERT INTO boost_notifications (object_id, user_id, day)
             VALUES ($1, $2, $3)
             ON CONFLICT (object_id, day) DO NOTHING`,
            [row.object_id, row.user_id, day]
          );

          sent.push({ object_id: row.object_id, user_email: row.email, day });
        } catch (err) {
          skipped.push({ object_id: row.object_id, day, reason: String(err) });
        }
      }
    }

    return successResponse({
      sent_count: sent.length,
      skipped_count: skipped.length,
      sent,
      skipped,
    });
  } catch (error) {
    return internalErrorResponse(error);
  }
}

// GET /api/v1/admin/boost-notifications — preview de quantas notificações seriam enviadas
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const preview: { day: number; count: number }[] = [];

    for (const day of NOTIFICATION_DAYS) {
      const result = await query(
        `SELECT o.latitude, o.longitude, o.location
         FROM objects o
         WHERE o.status IN ('lost', 'stolen')
           AND (o.is_boosted = false OR o.boost_expires_at < NOW())
           AND o.created_at <= NOW() - INTERVAL '${day} days'
           AND o.created_at > NOW() - INTERVAL '${day + 1} days'
           AND NOT EXISTS (
             SELECT 1 FROM boost_notifications bn
             WHERE bn.object_id = o.id AND bn.day = ${day}
           )`
      );
      preview.push({ day, count: result.rows.filter((r) => !ocorrenciaForaDoBrasil(r)).length });
    }

    return successResponse({ preview });
  } catch {
    return successResponse({ preview: NOTIFICATION_DAYS.map(d => ({ day: d, count: 0 })) });
  }
}
