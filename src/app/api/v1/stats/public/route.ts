// GET /api/v1/stats/public — números públicos da landing page, sempre iguais ao banco.
// Sem autenticação. Cache de 5 minutos no edge.
// Sem piso nem valores de exemplo: se o banco falhar, a resposta vem sem números (a página esconde o bloco).

import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 300; // 5 minutos

const CATEGORY_EMOJI: Record<string, string> = {
  phone: '📱', wallet: '👛', keys: '🔑', bag: '🎒', pet: '🐾',
  bike: '🚲', vehicle: '🚗', document: '📄', jewelry: '💍',
  electronics: '💻', clothing: '👕', other: '📦',
};

export async function GET() {
  try {
    const [objectsRes, recentRes] = await Promise.all([
      query(`SELECT COUNT(*) AS count FROM objects`),
      query(`
        SELECT
          title,
          category,
          location,
          updated_at
        FROM objects
        WHERE status = 'returned'
          AND updated_at > NOW() - INTERVAL '30 days'
        ORDER BY updated_at DESC
        LIMIT 6
      `),
    ]);

    const totalObjects = parseInt(objectsRes.rows[0]?.count ?? '0', 10);

    // Só registros reais dos últimos 30 dias; sem eles, a lista vem vazia.
    const recentRecoveries = recentRes.rows.map((row) => {
      const loc = row.location as { address?: string; city?: string } | null;
      const city = loc?.city ?? loc?.address?.split(',').slice(-2).join(',').trim() ?? 'Brasil';
      const hoursAgo = Math.max(1, Math.round(
        (Date.now() - new Date(row.updated_at).getTime()) / (1000 * 60 * 60)
      ));
      return {
        title:     row.title as string,
        category:  row.category as string,
        emoji:     CATEGORY_EMOJI[row.category as string] ?? '📦',
        city,
        hours_ago: hoursAgo,
      };
    });

    return NextResponse.json(
      {
        total_objects:     Number.isFinite(totalObjects) ? totalObjects : undefined,
        recent_recoveries: recentRecoveries,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch {
    // Banco indisponível: responde sem números (sem erro 500); a página esconde o bloco.
    return NextResponse.json(
      { recent_recoveries: [] },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } },
    );
  }
}
