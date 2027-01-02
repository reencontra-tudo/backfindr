// Programa de Colaboradores (E2): páginas de colaborador no sitemap. Só com COLABORADORES_ATIVO=1 (desligado: devolve [] sem tocar no banco, e o
// sitemap fica idêntico ao de antes). Só entram páginas ATIVAS, VERIFICADAS e com ao menos uma ocorrência elegível cadastrada com o código (PC-03).
// PC-16 (modo teste): colaborador cujo @nome começa com `teste-` NUNCA entra no sitemap.
// Nunca lança erro: qualquer falha devolve [] (o sitemap não pode quebrar).
import { query } from '@/lib/db';
import { FEED_ELIGIBILITY_WHERE } from '@/lib/feed/query';
import { ocorrenciaForaDoBrasil } from '@/lib/regiaoBoost';
import { colaboradoresAtivo } from './rota';

export interface EntradaSitemapColaborador { url: string; lastModified?: Date; changeFrequency: 'daily'; priority: number }

export async function paginasDeColaboradorParaSitemap(base: string): Promise<EntradaSitemapColaborador[]> {
  if (!colaboradoresAtivo()) return [];
  try {
    const r = await query(
      `SELECT c.slug, o.created_at AS ultima, o.latitude, o.longitude, o.location
         FROM colaboradores c
         JOIN objects o ON o.colaborador_id = c.id
        WHERE c.estado = 'ativo' AND c.verificado_em IS NOT NULL AND lower(c.slug) NOT LIKE 'teste-%' AND ${FEED_ELIGIBILITY_WHERE}
        ORDER BY c.slug, o.created_at DESC
        LIMIT 50000`,
    );
    // Uma entrada por página, com a data da ocorrência mais recente que a página de fato mostra (as fora do Brasil não contam).
    const ultimaPorSlug = new Map<string, string | Date | null>();
    for (const x of r.rows as Array<{ slug: string; ultima: string | Date | null; latitude: unknown; longitude: unknown; location: unknown }>) {
      const slug = String(x.slug).toLowerCase();
      if (!ultimaPorSlug.has(slug) && !ocorrenciaForaDoBrasil(x)) ultimaPorSlug.set(slug, x.ultima);
    }
    return [...ultimaPorSlug].slice(0, 5000).map(([slug, ultima]) => {
      const d = ultima ? new Date(ultima) : undefined;
      return { url: `${base}/@${slug}`, ...(d && !Number.isNaN(d.getTime()) ? { lastModified: d } : {}), changeFrequency: 'daily' as const, priority: 0.5 };
    });
  } catch { return []; }
}
