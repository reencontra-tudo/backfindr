// Cartão compartilhável (imagem) de cada lugar: 4x5 = 1080×1350 (inline), 4x5-baixar = o mesmo com cabeçalho de download, link = 1200×630 (prévia do link).
// Gerado a partir do AGREGADO FIXO, no build (force-static): nunca consulta banco e nunca é `force-dynamic` (o site já passou do limite de CPU em 29–30/11/2026).
// Rota NOVA: não toca a rota atual de cartazes (/api/v1/objects/[id]/poster).
import { ImageResponse } from 'next/og';
import { achaLugar, formataNumero, lugaresDe, periodoPorExtenso, categoriasComDados, type Lugar } from '@/lib/furtos-roubos/dados';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const revalidate = 86400;

const FORMATOS = ['4x5', '4x5-baixar', 'link'] as const;
type Formato = (typeof FORMATOS)[number];

const caminhoLugar = (l: Lugar): string[] => [l.categoria, ...(l.nivel === 'estado' ? [] : l.nivel === 'municipio' ? [l.slug] : [l.municipio_slug!, l.slug])];

export function generateStaticParams() {
  return FORMATOS.flatMap((formato) => categoriasComDados().flatMap((cat) => lugaresDe(cat).map((l) => ({ formato, lugar: caminhoLugar(l) }))));
}

const AZUL = '#06255e';
const FUNDO = 'linear-gradient(160deg, #06255e 0%, #0a3a8f 58%, #065f63 125%)';

export async function GET(_req: Request, { params }: { params: { formato: string; lugar: string[] } }) {
  const formato = params.formato as Formato;
  const [cat, mun, bai] = params.lugar;
  const c = conteudoDe(cat); const l = c ? achaLugar(cat, mun, bai) : null;
  if (!FORMATOS.includes(formato) || !c || !l || params.lugar.length > 3) return new Response('Não encontrado', { status: 404 });

  const periodo = periodoPorExtenso(l.periodo_inicio, l.periodo_fim);
  const largo = formato === 'link';
  const w = 1200, h = largo ? 630 : 1350, W = largo ? 1200 : 1080;
  const nomeTam = largo ? 54 : (l.nome.length > 22 ? 70 : 84);
  const numTam = largo ? 190 : 250;

  const img = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: FUNDO, color: '#fff', padding: largo ? '44px 56px' : '64px 64px 56px' }}>
        <div style={{ display: 'flex', fontSize: largo ? 22 : 28, letterSpacing: 4, color: '#9fc0f2', fontWeight: 700 }}>FURTOS E ROUBOS · {c.objetoPlural.toUpperCase()}</div>
        <div style={{ display: 'flex', fontSize: nomeTam, fontWeight: 900, lineHeight: 1.08, marginTop: largo ? 14 : 36 }}>{l.nome}</div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 'auto' }}>
          <div style={{ display: 'flex', fontSize: numTam, fontWeight: 900, lineHeight: 1, letterSpacing: -4 }}>{formataNumero(l.total)}</div>
          <div style={{ display: 'flex', fontSize: largo ? 32 : 42, fontWeight: 700, marginTop: 8, color: '#39e0c0' }}>{c.objetoPlural} furtados e roubados</div>
          <div style={{ display: 'flex', fontSize: largo ? 26 : 34, marginTop: 6 }}>{periodo}</div>
          <div style={{ display: 'flex', fontSize: largo ? 22 : 30, marginTop: 12, color: '#d7e4fa' }}>furto {formataNumero(l.furto)} · roubo {formataNumero(l.roubo)}</div>
          <div style={{ display: 'flex', fontSize: largo ? 20 : 26, marginTop: largo ? 12 : 22, color: '#a9c2e8' }}>Fonte: SSP-SP (dado público) · boletins de ocorrência</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: largo ? 16 : 30, background: '#fff', color: AZUL, borderRadius: 18, padding: largo ? '14px 22px' : '22px 30px' }}>
            <div style={{ display: 'flex', fontSize: largo ? 24 : 32, fontWeight: 800 }}>Cadastre seu celular antes de precisar</div>
            <div style={{ display: 'flex', fontSize: largo ? 26 : 34, fontWeight: 800 }}>backfindr.com</div>
          </div>
        </div>
      </div>
    ),
    { width: W, height: h },
  );
  const bytes = await img.arrayBuffer();
  const nomeArquivo = `furtos-e-roubos-${c.slug}-${[mun, bai].filter(Boolean).join('-') || 'estado'}.png`;
  return new Response(bytes, {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
      ...(formato === '4x5-baixar' ? { 'content-disposition': `attachment; filename="${nomeArquivo}"` } : {}),
    },
  });
}
