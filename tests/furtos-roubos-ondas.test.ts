import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ONDA_ATUAL, DADOS_ATUALIZADOS_EM, paginaIndexavel, robotsDoCaminho, urlsDoSitemap } from '@/lib/furtos-roubos/ondas';
import { metadadosDoLugar } from '@/lib/furtos-roubos/meta';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';
import { achaLugar, lugaresDe, caminhoDe } from '@/lib/furtos-roubos/dados';
import sitemap from '@/app/furtos-e-roubos/sitemap';
import robots from '@/app/robots';

const NA_LISTA = [
  '/furtos-e-roubos',
  '/furtos-e-roubos/celular',
  '/furtos-e-roubos/celular/sao-paulo',
  '/furtos-e-roubos/celular/guarulhos',
  '/furtos-e-roubos/celular/sao-paulo/pinheiros',
  '/furtos-e-roubos/celular/sao-paulo/bela-vista',
];
const c = conteudoDe('celular')!;

describe('onda 1: lista única', () => {
  it('tem exatamente as 6 URLs, sem repetição', () => {
    expect([...ONDA_ATUAL]).toEqual(NA_LISTA);
    expect(new Set(ONDA_ATUAL).size).toBe(6);
  });
});

describe('robots por página', () => {
  it('página da lista: index, follow (hub e as 5 de lugar)', () => {
    expect(robotsDoCaminho('/furtos-e-roubos')).toEqual({ index: true, follow: true });
    for (const caminho of NA_LISTA.slice(1)) {
      const partes = caminho.split('/').filter(Boolean).slice(1);
      const l = achaLugar(partes[0], partes[1], partes[2])!;
      expect(l, caminho).toBeTruthy();
      expect(caminhoDe(l)).toBe(caminho);
      expect(metadadosDoLugar(c, l).robots, caminho).toEqual({ index: true, follow: true });
    }
  });
  it('bairro FORA da lista (hoje os dados só têm 2 bairros, os da lista; por isso um bairro sintético): noindex, nofollow', () => {
    const base = achaLugar('celular', 'sao-paulo', 'pinheiros')!;
    const outro = { ...base, slug: 'outro-bairro', nome: 'Outro Bairro' };
    expect(paginaIndexavel(caminhoDe(outro))).toBe(false);
    expect(metadadosDoLugar(c, outro).robots).toEqual({ index: false, follow: false });
    const outroMunicipio = { ...base, nivel: 'municipio' as const, slug: 'osasco', municipio_slug: undefined };
    expect(metadadosDoLugar(c, outroMunicipio).robots).toEqual({ index: false, follow: false });
  });
  it('caminho desconhecido nunca é indexável; barra final não muda a regra', () => {
    expect(paginaIndexavel('/furtos-e-roubos/celular/sao-paulo/xyz')).toBe(false);
    expect(paginaIndexavel('/furtos-e-roubos/veiculo')).toBe(false);
    expect(paginaIndexavel('/furtos-e-roubos/celular/')).toBe(true);
  });
  it('layout mantém noindex como padrão seguro (404 e páginas sem robots próprio)', () => {
    expect(readFileSync('src/app/furtos-e-roubos/layout.tsx', 'utf8')).toMatch(/robots: \{ index: false, follow: false \}/);
  });
});

describe('cabeçalho X-Robots-Tag (next.config.js)', () => {
  it('só os cartões têm noindex no cabeçalho; nenhuma regra cobre as páginas', async () => {
    const cfg = createRequire(import.meta.url)('../next.config.js');
    const regras = (await cfg.headers()) as { source: string; headers: { key: string; value: string }[] }[];
    const furtos = regras.filter((r) => r.source.includes('furtos-e-roubos'));
    expect(furtos.map((r) => r.source)).toEqual(['/furtos-e-roubos/cartao/:path*']);
    expect(furtos[0].headers).toEqual([{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]);
    // nenhuma regra genérica pode casar com as páginas da lista
    for (const caminho of NA_LISTA) {
      for (const r of regras) {
        const re = new RegExp('^' + r.source.replace(/:path\*/g, '.*').replace(/:[a-z]+/g, '[^/]+') + '$');
        if (re.test(caminho)) expect(r.headers.some((h) => h.key === 'X-Robots-Tag' && /noindex/.test(h.value)), `${caminho} casa ${r.source}`).toBe(false);
      }
    }
  });
});

describe('sitemap da seção', () => {
  it('tem exatamente as 6 URLs da lista, absolutas no domínio canônico, com lastmod fixo', () => {
    const itens = sitemap();
    expect(itens.map((i) => i.url)).toEqual(urlsDoSitemap());
    expect(itens).toHaveLength(6);
    for (const i of itens) {
      expect(i.url.startsWith('https://backfindr.com/furtos-e-roubos')).toBe(true);
      expect(new URL(i.url).pathname).toSatisfy((p: string) => NA_LISTA.includes(p));
      expect((i.lastModified as Date).toISOString()).toBe(`${DADOS_ATUALIZADOS_EM}T00:00:00.000Z`);
    }
    expect(readFileSync('src/app/furtos-e-roubos/sitemap.ts', 'utf8')).not.toMatch(/new Date\(\)/);
  });
  it('o sitemap principal e o de achados-perdidos não citam o piloto (o sitemap da seção é próprio)', () => {
    for (const f of ['src/app/sitemap.ts', 'src/app/achados-perdidos/sitemap.ts']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/furtos-e-roubos|furtos-roubos/);
    }
  });
});

// 22/12/2026: o robots.txt passa a listar o sitemap do mapa (antes só o principal e o de achados-perdidos). Atualiza o teste que dizia «o robots.ts não foi mexido»
// (escrito quando o piloto estava escondido, MO-02; a onda 1 está aberta desde 19/12/2026, MO-13). Só a lista `sitemap` muda; o resto é o de sempre.
describe('robots.txt: sitemap do mapa de ocorrências', () => {
  const r = robots();
  const base = r.host as string;
  it('lista os 3 sitemaps, na ordem, com o domínio do site', () => {
    expect(base).toBe('https://backfindr.com');
    expect(r.sitemap).toEqual([`${base}/sitemap.xml`, `${base}/achados-perdidos/sitemap.xml`, `${base}/furtos-e-roubos/sitemap.xml`]);
  });
  it('o endereço novo é o da rota que serve o sitemap da seção', () => {
    expect(readFileSync('src/app/furtos-e-roubos/sitemap.ts', 'utf8')).toContain('export default function sitemap');
    expect(sitemap().length).toBe(6);
  });
  it('allow, disallow, bots de IA e host IDÊNTICOS ao anterior', () => {
    expect(r.rules).toEqual([
      {
        userAgent: '*',
        allow: ['/', '/map', '/buscar', '/achei', '/perdi', '/encontrei', '/roubado', '/proteger', '/pet', '/flow/', '/objeto/', '/blog/', '/pricing', '/faq', '/parceiro', '/terms', '/privacy',
          '/api/v1/objects/*/poster?format=vertical&publico=1'],
        disallow: ['/dashboard/', '/admin/', '/api/', '/scan/', '/u/', '/checkout/'],
      },
      { userAgent: 'GPTBot', disallow: ['/'] },
      { userAgent: 'CCBot', disallow: ['/'] },
      { userAgent: 'anthropic-ai', disallow: ['/'] },
    ]);
  });
  it('nada de /furtos-e-roubos é bloqueado (o cartão depende do noindex por cabeçalho, que só vale se o Google puder rastrear a URL)', () => {
    for (const regra of r.rules as Array<{ disallow?: string[] | string }>) {
      const bloqueios = ([] as string[]).concat(regra.disallow ?? []);
      expect(bloqueios.some((b) => b.startsWith('/furtos-e-roubos'))).toBe(false);
    }
  });
  it('no código, o piloto aparece em UMA linha do robots.ts: a do sitemap', () => {
    const linhas = readFileSync('src/app/robots.ts', 'utf8').split('\n').filter((l) => /furtos-e-roubos|furtos-roubos/.test(l));
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toContain('${BASE_URL}/furtos-e-roubos/sitemap.xml');
  });
});

describe('SEO do hub', () => {
  it('o hub tem og e twitter próprios (não herda título e imagem da home), canonical da própria URL e imagem 1200×630', async () => {
    const { metadata } = await import('@/app/furtos-e-roubos/page');
    expect(metadata.alternates?.canonical).toBe('https://backfindr.com/furtos-e-roubos');
    const og = metadata.openGraph as { url: string; title: string; images: { url: string; width: number; height: number }[] };
    expect(og.url).toBe('https://backfindr.com/furtos-e-roubos');
    expect(og.title).toMatch(/Furtos e roubos/);
    expect(og.images[0]).toMatchObject({ url: 'https://backfindr.com/furtos-e-roubos/cartao/link/celular', width: 1200, height: 630 });
    expect((metadata.twitter as { card: string }).card).toBe('summary_large_image');
  });
});
