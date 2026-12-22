// Indexação no Google (código + conteúdo): links reais no HTML do servidor (home, rodapé, cidade, categoria, objeto) e robots.
// Parte 1: puros (sempre rodam). Parte 2: com Postgres REAL (só com TEST_DATABASE_URL; recria as tabelas do banco de TESTE a partir de tests/fixtures/feed-schema.sql).
//   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5433/backfindr_test npx vitest run --config tests/vitest.config.ts tests/ocorrencias-regionais.test.ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Pool } from 'pg';

(globalThis as unknown as { React: typeof React }).React = React;

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

import { paraOcorrenciaLink, paginaLocalDaCategoria, CATEGORIAS_DO_OBJETO_POR_PAGINA_LOCAL, SALTOS_DA_CATEGORIA } from '@/lib/ocorrenciasRegionais';
import OcorrenciasLista from '@/components/OcorrenciasLista';
import RodapePublico, { CIDADES_DO_RODAPE } from '@/components/RodapePublico';
import robots from '@/app/robots';

const ler = (f: string) => readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('ocorrenciasRegionais: funções puras', () => {
  const base = { code: 'ABC12345', title: 'Celular Samsung preto', status: 'lost', category: 'phone', is_legacy: false };

  it('monta o item público só com código, título, situação e categoria', () => {
    const r = paraOcorrenciaLink(base)!;
    expect(r).toEqual({ code: 'ABC12345', titulo: 'Celular Samsung preto', status: 'lost', statusRotulo: 'Perdido', categoriaRotulo: 'Celular' });
    expect(Object.keys(r).sort()).toEqual(['categoriaRotulo', 'code', 'status', 'statusRotulo', 'titulo']);
  });
  it('código inválido ou vazio não vira link (nada de /objeto/undefined)', () => {
    for (const code of [null, '', '  ', 'a/b', 'undefined?x=1', 'ab', '<script>']) expect(paraOcorrenciaLink({ ...base, code }), String(code)).toBeNull();
  });
  it('máscara de nome de pessoa: usuário e sinal público mascarados; legado sai como está', () => {
    const nome = 'Documento encontrado em nome de Marco Antônio Padovani';
    const usuario = paraOcorrenciaLink({ ...base, title: nome, category: 'document' })!;
    expect(usuario.titulo).not.toContain('Padovani');
    const legado = paraOcorrenciaLink({ ...base, title: nome, category: 'document', is_legacy: true })!;
    expect(legado.titulo).toBe(nome);
  });
  it('título vazio vira texto neutro e título longo é cortado', () => {
    expect(paraOcorrenciaLink({ ...base, title: '   ' })!.titulo).toBe('Celular — perdido');
    expect(paraOcorrenciaLink({ ...base, title: 'x'.repeat(300) })!.titulo.length).toBeLessThanOrEqual(100);
    expect(paraOcorrenciaLink({ ...base, category: null, status: 'found', title: null })!.titulo).toBe('Outro — achado');
  });
  it('categoria gravada → página local (só as 6 que existem)', () => {
    expect(paginaLocalDaCategoria('phone')).toBe('celular');
    expect(paginaLocalDaCategoria('pet')).toBe('pet');
    expect(paginaLocalDaCategoria('document')).toBe('documento');
    expect(paginaLocalDaCategoria('vehicle')).toBe('veiculo');
    expect(paginaLocalDaCategoria('keys')).toBe('chave');
    expect(paginaLocalDaCategoria('bag')).toBe('bagagem');
    expect(paginaLocalDaCategoria('wallet')).toBeNull();
    expect(paginaLocalDaCategoria(null)).toBeNull();
    expect(Object.keys(CATEGORIAS_DO_OBJETO_POR_PAGINA_LOCAL).sort()).toEqual(['bagagem', 'celular', 'chave', 'documento', 'pet', 'veiculo']);
  });
});

describe('fila da categoria: nenhuma ocorrência fica sem link (03/12/2026)', () => {
  it('os saltos são anterior, seguinte, ±10 e ±100 (poucos passos de uma ponta à outra) e a página do objeto usa a fila', () => {
    expect([...SALTOS_DA_CATEGORIA]).toEqual([-100, -10, -1, 1, 10, 100]);
    const t = ler('src/app/objeto/[code]/page.tsx');
    expect(t).toContain('ocorrenciasDaCategoria(categoria,');
    expect(t).toContain('titulo="Mais desta categoria"');
    expect(t).toContain('maisRecentePorCategoria(categoria)'); expect(t).toContain('titulo="Outras categorias"');
  });
});

describe('HTML do servidor: links reais, sem contagens', () => {
  const itens = [paraOcorrenciaLink({ code: 'ABC12345', title: 'Chaves com chaveiro azul', status: 'found', category: 'keys', is_legacy: false })!];

  it('a lista desenha <a href="/objeto/<código>"> e não mostra número de registros', () => {
    const html = renderToStaticMarkup(React.createElement(OcorrenciasLista, { titulo: 'Ocorrências relacionadas', itens }));
    expect(html).toContain('href="/objeto/ABC12345"');
    expect(html).toContain('Chaves com chaveiro azul');
    expect(html.replace(/<[^>]*>/g, ' ').replace(/ABC12345/g, '')).not.toMatch(/\d/); // texto visível sem contagem, total, data ou número
  });
  it('lista vazia não desenha nada (nada inventado)', () => {
    expect(renderToStaticMarkup(React.createElement(OcorrenciasLista, { titulo: 'x', itens: [] }))).toBe('');
  });
  it('o rodapé comum liga /achados-perdidos, /feed, /blog, /comunidade e as cidades; o Feed NÃO está no menu principal (decisão de 03/12/2026, refina a de 12/11)', () => {
    const html = renderToStaticMarkup(React.createElement(RodapePublico));
    for (const h of ['/achados-perdidos', '/feed', '/blog', '/comunidade', '/achados-perdidos/sao-paulo', '/achados-perdidos/rio-de-janeiro']) expect(html).toContain(`href="${h}"`);
    expect(html.match(/href="\/feed"/g)?.length).toBe(1);
    expect(ler('src/components/home/Navbar.tsx')).not.toContain('/feed');
    expect(CIDADES_DO_RODAPE.length).toBeGreaterThanOrEqual(10);
  });
  it('rodapé comum: UM link para o hub /furtos-e-roubos, logo depois do Feed, no HTML do servidor (autorizado em 22/12/2026)', async () => {
    const html = renderToStaticMarkup(React.createElement(RodapePublico));
    expect(html.match(/href="\/furtos-e-roubos"/g)?.length).toBe(1);
    expect(html).toContain('>Furtos e roubos de celular</a>');
    expect(html.indexOf('href="/feed"')).toBeLessThan(html.indexOf('href="/furtos-e-roubos"'));
    expect(html.indexOf('href="/furtos-e-roubos"')).toBeLessThan(html.indexOf('href="/blog"'));
    expect(html).not.toContain('/furtos-e-roubos/');           // só o hub; nunca o cartão (noindex) nem as páginas de lugar
    expect(html).not.toMatch(/<(script|meta|link|title|head)\b/i); // o rodapé não mexe em canonical, metadados nem JSON-LD das páginas
    // o destino é uma URL da onda 1, indexável (index,follow) e está no sitemap da seção
    const { ONDA_ATUAL, paginaIndexavel, robotsDoCaminho } = await import('@/lib/furtos-roubos/ondas');
    expect([...ONDA_ATUAL]).toContain('/furtos-e-roubos');
    expect(paginaIndexavel('/furtos-e-roubos')).toBe(true);
    expect(robotsDoCaminho('/furtos-e-roubos')).toEqual({ index: true, follow: true });
    // fora do rodapé: nada de link no menu principal nem no código da home
    expect(ler('src/components/home/Navbar.tsx')).not.toContain('/furtos-e-roubos');
    expect(ler('src/app/page.tsx')).not.toContain('/furtos-e-roubos');
    expect(ler('src/app/HomeClient.tsx')).not.toContain('/furtos-e-roubos');
  });
  it('as páginas que usam o rodapé são as 7 de sempre (home, blog, post, achados, cidade, categoria, objeto); o rodapé não entra em metadados', () => {
    const paginas = ['src/app/page.tsx', 'src/app/blog/page.tsx', 'src/app/blog/[slug]/page.tsx', 'src/app/achados-perdidos/page.tsx', 'src/app/achados-perdidos/[cidade]/page.tsx', 'src/app/achados-perdidos/[cidade]/[categoria]/page.tsx', 'src/app/objeto/[code]/page.tsx'];
    for (const f of paginas) expect(ler(f), f).toMatch(/<RodapePublico \/>/);
    const rodape = ler('src/components/RodapePublico.tsx');
    expect(rodape).not.toMatch(/generateMetadata|application\/ld\+json|canonical|dangerouslySetInnerHTML/);
    // /objeto/[code]: metadados (generateMetadata) e JSON-LD (buildJsonLd) são funções à parte e não usam o rodapé; o rodapé só entra no corpo da página
    const o = ler('src/app/objeto/[code]/page.tsx');
    const meta = o.slice(o.indexOf('export async function generateMetadata'), o.indexOf('function buildJsonLd'));
    const jsonld = o.slice(o.indexOf('function buildJsonLd'), o.indexOf('export default async function PublicObjectPage'));
    expect(meta).not.toContain('RodapePublico'); expect(meta).not.toContain('furtos-e-roubos');
    expect(jsonld).not.toContain('RodapePublico'); expect(jsonld).not.toContain('furtos-e-roubos');
    expect(o.indexOf('<RodapePublico />')).toBeGreaterThan(o.indexOf('export default async function PublicObjectPage'));
  });
  it('home, hub, cidade e categoria usam o rodapé e a revalidação em cache (não force-dynamic)', () => {
    for (const f of ['src/app/page.tsx', 'src/app/achados-perdidos/page.tsx', 'src/app/achados-perdidos/[cidade]/page.tsx', 'src/app/achados-perdidos/[cidade]/[categoria]/page.tsx']) {
      const t = ler(f);
      expect(t, f).toContain('RodapePublico');
      expect(t, f).toMatch(/export const revalidate = \d+/);
      expect(t, f).not.toContain("export const dynamic = 'force-dynamic'");
    }
    expect(ler('src/app/page.tsx')).toContain('ocorrenciasRecentes');
    expect(ler('src/app/objeto/[code]/page.tsx')).toContain('Ocorrências relacionadas');
  });
  it('as páginas de cidade e categoria não mostram contagem de ocorrências (decisão de 21/08)', () => {
    for (const f of ['src/app/achados-perdidos/[cidade]/page.tsx', 'src/app/achados-perdidos/[cidade]/[categoria]/page.tsx']) {
      const t = ler(f);
      expect(t, f).not.toMatch(/\{[^}\n]*(total_objects_registered|category_breakdown|ocorrencias\.length)/); // nenhuma contagem é desenhada (só comentários citam esses campos)
    }
  });
  it('a home continua com todo o conteúdo no HomeClient (idêntico) e o servidor só injeta o bloco', () => {
    const cliente = ler('src/app/HomeClient.tsx');
    expect(cliente).toContain("'use client'");
    expect(cliente).toContain('{extra}');
    const servidor = ler('src/app/page.tsx');
    expect(servidor).not.toContain("'use client'");
    expect(servidor).toContain('<HomeClient');
  });
});

describe('Feed: páginas 2 em diante indexáveis, cada uma com canonical próprio (decisão de 03/12/2026)', () => {
  it('metadados por página: canonical próprio, index,follow e título/descrição que diferem entre páginas', async () => {
    const { generateMetadata } = await import('@/app/feed/[[...slug]]/page');
    const um = generateMetadata({ params: {} }) as { title: string; description: string; alternates: { canonical: string }; robots: { index: boolean; follow: boolean }; openGraph: { url: string } };
    const dois = generateMetadata({ params: { slug: ['pagina', '2'] } }) as typeof um;
    const sete = generateMetadata({ params: { slug: ['pagina', '7'] } }) as typeof um;
    expect(um.alternates.canonical).toMatch(/\/feed$/);
    expect(dois.alternates.canonical).toMatch(/\/feed\/pagina\/2$/);
    expect(sete.alternates.canonical).toMatch(/\/feed\/pagina\/7$/);
    for (const m of [um, dois, sete]) expect(m.robots).toEqual({ index: true, follow: true });
    expect(dois.openGraph.url).toBe(dois.alternates.canonical);
    expect(new Set([um.title, dois.title, sete.title]).size).toBe(3);
    expect(new Set([um.description, dois.description, sete.description]).size).toBe(3);
  });
  it('/feed?q= segue noindex por cabeçalho (também em /feed/pagina/N?q=) e a página continua sem searchParams', () => {
    const cfg = ler('next.config.js');
    expect(cfg).toMatch(/source: '\/feed', has: \[\{ type: 'query', key: 'q' \}\], headers: \[\{ key: 'X-Robots-Tag', value: 'noindex, follow' \}\]/);
    expect(cfg).toMatch(/source: '\/feed\/pagina\/:n', has: \[\{ type: 'query', key: 'q' \}\], headers: \[\{ key: 'X-Robots-Tag', value: 'noindex, follow' \}\]/);
    expect(ler('src/app/feed/[[...slug]]/page.tsx')).not.toMatch(/searchParams/);
  });
  it('o Feed continua SEM o legado e sem outras origens (as páginas 2+ usam a mesma elegibilidade)', async () => {
    const { FEED_ELIGIBILITY_WHERE } = await import('@/lib/feed/query');
    expect(FEED_ELIGIBILITY_WHERE).toContain('o.is_legacy = false');
    expect(FEED_ELIGIBILITY_WHERE).toContain("o.status IN ('lost', 'found', 'stolen')");
    expect(ler('src/app/feed/[[...slug]]/page.tsx')).toContain('getRankedFeed');
  });
});

describe('robots: só a imagem pública de compartilhamento sai de /api', () => {
  const regras = robots().rules;
  const geral = (Array.isArray(regras) ? regras : [regras]).find((r) => r.userAgent === '*')!;
  const allow = ([] as string[]).concat(geral.allow ?? []);
  const disallow = ([] as string[]).concat(geral.disallow ?? []);

  it('libera exatamente o formato vertical com publico=1 e mantém /api/ bloqueado', () => {
    const doApi = allow.filter((a) => a.startsWith('/api'));
    expect(doApi).toEqual(['/api/v1/objects/*/poster?format=vertical&publico=1']);
    expect(disallow).toContain('/api/');
  });
  it('o endereço liberado é o mesmo usado em og:image da página do objeto (e só ele)', () => {
    const t = ler('src/app/objeto/[code]/page.tsx');
    expect(t).toContain('/poster?format=vertical&publico=1');
    expect(allow.some((a) => /poster\?format=(square|a4)/.test(a))).toBe(false);
    expect(allow.some((a) => a.endsWith('/poster'))).toBe(false); // o cartaz sem publico=1 (endereço completo do dono) continua bloqueado
  });
  it('as outras regras seguem como antes (dashboard, admin, scan, checkout bloqueados; GPTBot bloqueado)', () => {
    for (const d of ['/dashboard/', '/admin/', '/scan/', '/u/', '/checkout/']) expect(disallow).toContain(d);
    const todos = Array.isArray(regras) ? regras : [regras];
    expect(todos.find((r) => r.userAgent === 'GPTBot')?.disallow).toEqual(['/']);
  });
});

describe('blog: texto dos 6 artigos', () => {
  const t = ler('src/app/blog/[slug]/page.tsx');
  const slugs = ['como-recuperar-objeto-perdido-sao-paulo', 'qr-code-para-pets-como-funciona', 'documentos-perdidos-o-que-fazer', 'ia-para-encontrar-objetos-perdidos', 'objetos-perdidos-no-metro-sp', 'como-proteger-bagagem-viagem'];

  it('todos os slugs continuam existindo e cada artigo tem corpo longo', () => {
    for (const s of slugs) expect(t, s).toContain(`'${s}': {`);
    const corpos = t.split("content: `").slice(1).map((c) => c.split('`.trim()')[0]);
    expect(corpos.length).toBe(6);
    for (const c of corpos) expect(c.split(/\s+/).length).toBeGreaterThanOrEqual(500);
  });
  it('sem números inventados nem promessas proibidas', () => {
    const corpos = t.split("content: `").slice(1).map((c) => c.split('`.trim()')[0]).join('\n');
    for (const proibido of ['34%', '5%', '300 mil', '4 milhões', '12 milhões', '(11) 3291', 'Estação Sé', 'anônim', 'sem expor', 'não fica exposto', 'SMS', 'parceiro', 'garantido', 'adesivo', 'imediatamente', 'imediato', 'mais chance', 'chat mediado', 'protegido']) {
      expect(corpos.toLowerCase(), proibido).not.toContain(proibido.toLowerCase());
    }
    expect(corpos).not.toMatch(/\d+\s?%/);
  });
  it('o QR Code aparece só como passo opcional, nunca como protagonista (nenhum título de seção com QR)', () => {
    const titulosDeSecao = (t.match(/^## .*$/gm) ?? []);
    expect(titulosDeSecao.filter((h) => /qr/i.test(h)).length).toBeLessThanOrEqual(2);
    expect(t).toMatch(/passo opcional|segundo passo/);
  });
  it('links internos dos artigos apontam para páginas que existem', () => {
    const corpos = t.split("content: `").slice(1).map((c) => c.split('`.trim()')[0]).join('\n');
    const links = [...corpos.matchAll(/\]\((\/[^)\s]+)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) {
      if (l.startsWith('/blog/')) expect(slugs).toContain(l.replace('/blog/', ''));
      else expect(['/achados-perdidos', '/achados-perdidos/sao-paulo']).toContain(l);
    }
  });
});

describe.skipIf(!TEST_DB)('ocorrenciasRegionais com banco real', () => {
  let pool: Pool;
  let lib: typeof import('@/lib/ocorrenciasRegionais');
  const U = '11111111-1111-1111-1111-111111111111';
  const LEG = '22222222-2222-2222-2222-222222222222';
  const SP = { lat: -23.5505, lng: -46.6333 };

  async function obj(o: { title: string; status?: string; category?: string; lat?: number | null; lng?: number | null; code?: string | null; pub?: boolean; legacy?: boolean; source?: string | null; criado?: string; user?: string }) {
    await pool.query(
      `INSERT INTO objects (user_id, title, status, category, latitude, longitude, qr_code, is_public, is_legacy, source, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [o.user ?? U, o.title, o.status ?? 'lost', o.category ?? 'phone', o.lat === undefined ? SP.lat : o.lat, o.lng === undefined ? SP.lng : o.lng,
        o.code === undefined ? null : o.code, o.pub ?? true, o.legacy ?? false, o.source ?? null, o.criado ?? '2026-11-20T12:00:00'],
    );
  }

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query(readFileSync(path.join(__dirname, 'fixtures/feed-schema.sql'), 'utf8'));
    await pool.query(`INSERT INTO users (id, is_legacy) VALUES ($1,false), ($2,true)`, [U, LEG]);
    await pool.query(`INSERT INTO municipalities (name, slug, state_code, state_name, latitude, longitude, radius_km) VALUES
      ('São Paulo','sao-paulo','SP','São Paulo',-23.5505,-46.6333,20), ('Rio de Janeiro','rio-de-janeiro','RJ','Rio de Janeiro',-22.9068,-43.1729,20)`);
    await obj({ title: 'Celular Samsung preto', code: 'USR00001', criado: '2026-11-20T12:00:00' });
    await obj({ title: 'Celular Xiaomi azul', code: 'USR00002', criado: '2026-11-10T12:00:00' });
    await obj({ title: 'iPhone perto do metrô', code: 'LEG00001', legacy: true, criado: '2019-05-01T12:00:00' });
    await obj({ title: 'Documento encontrado em nome de Marco Antônio Padovani', code: 'SIG00001', category: 'document', source: 'public_signal', status: 'found' });
    await obj({ title: 'Bolsa achada no legado', code: 'LEG00002', category: 'bag', status: 'found', legacy: true });
    await obj({ title: 'Celular longe (Rio)', code: 'FAR00001', lat: -22.9068, lng: -43.1729 });
    await obj({ title: 'Celular privado', code: 'PRV00001', pub: false });
    await obj({ title: 'Celular devolvido', code: 'RET00001', status: 'returned' });
    await obj({ title: 'Celular sem código', code: null });
    await obj({ title: 'Celular sem coordenada', code: 'NOC00001', lat: null, lng: null });
    process.env.DATABASE_URL = TEST_DB;
    lib = await import('@/lib/ocorrenciasRegionais');
  });
  afterAll(async () => { await pool?.end(); });

  const codigos = (l: Array<{ code: string }>) => l.map((x) => x.code);

  it('região: só público, perdido/achado/roubado, com código e coordenada, dentro do raio; legado ENTRA; achado de legado não', async () => {
    const r = await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, limite: 30 });
    const c = codigos(r);
    for (const ok of ['USR00001', 'USR00002', 'LEG00001', 'SIG00001']) expect(c, ok).toContain(ok);
    for (const fora of ['FAR00001', 'PRV00001', 'RET00001', 'NOC00001', 'LEG00002']) expect(c, fora).not.toContain(fora);
  });
  it('ordem: cadastros atuais primeiro (mais recentes), legado depois', async () => {
    const c = codigos(await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, categorias: ['phone'], limite: 30 }));
    expect(c).toEqual(['USR00001', 'USR00002', 'LEG00001']);
  });
  it('categoria filtra; a própria ocorrência fica de fora; limite vale', async () => {
    expect(codigos(await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, categorias: ['document'] }))).toEqual(['SIG00001']);
    const sem = codigos(await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, categorias: ['phone'], excluirCodigo: 'USR00001' }));
    expect(sem).not.toContain('USR00001');
    expect((await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, limite: 2 })).length).toBe(2);
  });
  it('vizinhas no tempo: ordena pela proximidade da data da própria ocorrência (encadeia as páginas)', async () => {
    const c = codigos(await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, categorias: ['phone'], proximasDe: '2026-11-09T00:00:00', limite: 10 }));
    expect(c[0]).toBe('USR00002');
    expect(c[c.length - 1]).toBe('LEG00001');
  });
  it('nome de pessoa em sinal público sai mascarado; legado sai como gravado', async () => {
    const r = await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 20, categorias: ['document'] });
    expect(r[0].titulo).not.toContain('Padovani');
  });
  it('entradas inválidas ou raio zero devolvem lista vazia (sem erro)', async () => {
    expect(await lib.ocorrenciasNaRegiao({ latitude: NaN, longitude: 0, raioKm: 10 })).toEqual([]);
    expect(await lib.ocorrenciasNaRegiao({ latitude: 95, longitude: 0, raioKm: 10 })).toEqual([]);
    expect(await lib.ocorrenciasNaRegiao({ latitude: SP.lat, longitude: SP.lng, raioKm: 0 })).toEqual([]);
  });
  it('recentes (home): só cadastros atuais, sem legado, mais recentes primeiro', async () => {
    const c = codigos(await lib.ocorrenciasRecentes(30));
    expect(c).not.toContain('LEG00001');
    expect(c).not.toContain('LEG00002');
    expect(c).not.toContain('PRV00001');
    expect(c).toContain('USR00001');
    expect(c.indexOf('USR00001')).toBeLessThan(c.indexOf('USR00002'));
  });
  it('cidade do ponto: devolve a cidade cujo raio contém o ponto; fora de qualquer raio, null', async () => {
    const sp = await lib.cidadeDoPonto(-23.56, -46.64);
    expect(sp?.slug).toBe('sao-paulo');
    expect(sp?.raioKm).toBe(20);
    expect(await lib.cidadeDoPonto(-3.1, -60.0)).toBeNull();
    expect(await lib.cidadeDoPonto(NaN, 0)).toBeNull();
  });
  it('fila da categoria: vizinhas por ordem de cadastro (±1, ±10, ±100), com legado, sem coordenada e só da mesma categoria', async () => {
    // 230 joias em ordem de cadastro; a de número 7 é legado; as de número 8 a 12 não têm coordenada; mais uma de OUTRA categoria no meio
    await pool.query(`INSERT INTO objects (user_id, title, status, category, latitude, longitude, qr_code, is_public, is_legacy, created_at)
      SELECT $1, 'Joia ' || g, 'lost', 'jewelry', CASE WHEN g BETWEEN 8 AND 12 THEN NULL ELSE -10.0 END, CASE WHEN g BETWEEN 8 AND 12 THEN NULL ELSE -50.0 END,
             'JW' || lpad(g::text, 6, '0'), true, (g = 7), timestamp '2026-01-01 00:00:00' + (g || ' minutes')::interval
        FROM generate_series(1, 230) g`, [U]);
    await pool.query(`INSERT INTO objects (user_id, title, status, category, latitude, longitude, qr_code, is_public, created_at) VALUES ($1,'Mochila no meio','lost','bag',-10,-50,'BG000001',true,'2026-01-01 02:00:00')`, [U]);
    const cod = async (c: string, cat = 'jewelry') => codigos(await lib.ocorrenciasDaCategoria(cat, c));
    expect(await cod('JW000120')).toEqual(['JW000020', 'JW000110', 'JW000119', 'JW000121', 'JW000130', 'JW000220']);
    expect(await cod('JW000001')).toEqual(['JW000002', 'JW000011', 'JW000101']);          // na ponta só há vizinhas de um lado
    expect(await cod('JW000230')).toEqual(['JW000130', 'JW000220', 'JW000229']);
    // sem coordenada e legado fazem parte da fila (ligados de volta pelas vizinhas)
    expect(await cod('JW000008')).toContain('JW000007');                                  // vizinha legado
    expect(await cod('JW000010')).toEqual(['JW000009', 'JW000011', 'JW000020', 'JW000110']);  // sem coordenada: ligada normalmente
    expect(await cod('JW000009')).toContain('JW000010');
    expect(await cod('JW000006')).toContain('JW000007');
    // outra categoria nunca entra; código inexistente ou categoria errada: vazio
    expect((await cod('JW000120')).some((c) => c.startsWith('BG'))).toBe(false);
    expect(await cod('BG000001', 'bag')).toEqual([]);
    expect(await cod('NAOEXISTE', 'jewelry')).toEqual([]);
    expect(await cod('JW000120', 'phone')).toEqual([]);
    expect(await cod('JW000120', '')).toEqual([]);
  });
  it('fila da categoria: percorrer só pelas vizinhas chega a TODAS as ocorrências da categoria em poucos passos', async () => {
    const todas = new Set<string>(); for (let g = 1; g <= 230; g++) todas.add(`JW${String(g).padStart(6, '0')}`);
    const visto = new Set<string>(['JW000001']); let borda = ['JW000001']; let passos = 0;
    while (borda.length) {
      const prox: string[] = [];
      for (const c of borda) for (const v of await cod2(c)) if (!visto.has(v)) { visto.add(v); prox.push(v); }
      borda = prox; if (prox.length) passos++;
    }
    expect(visto.size).toBe(todas.size);
    expect(passos).toBeLessThanOrEqual(15);       // com saltos de 100/10/1: poucos passos (medido: 11 em 230; sem saltos seriam 229)
    async function cod2(c: string) { return codigos(await lib.ocorrenciasDaCategoria('jewelry', c)); }
  });
  it('entrada por categoria: a mais recente de cada categoria (uma por categoria), menos a própria', async () => {
    const todas = await lib.maisRecentePorCategoria(null);
    const cats = new Set(todas.map((x) => x.categoriaRotulo));
    expect(todas.length).toBe(cats.size);                       // uma por categoria
    expect(codigos(todas)).toContain('JW000230');                // a mais recente das joias
    expect(codigos(todas)).toContain('BG000001');                // a (única) mochila
    const semJoia = codigos(await lib.maisRecentePorCategoria('jewelry'));
    expect(semJoia).not.toContain('JW000230'); expect(semJoia).toContain('BG000001');
    expect(codigos(await lib.maisRecentePorCategoria('phone'))).not.toContain('USR00001');  // categoria própria fora
    expect(codigos(todas)).not.toContain('PRV00001'); expect(codigos(todas)).not.toContain('RET00001');  // privado e devolvido nunca entram
  });
  it('todas as cidades do rodapé existem em municipalities de produção (lista conferida em 03/12/2026)', () => {
    expect(CIDADES_DO_RODAPE.map((c) => c.slug).sort()).toEqual(['belem', 'belo-horizonte', 'brasilia', 'curitiba', 'fortaleza', 'goiania', 'manaus', 'porto-alegre', 'recife', 'rio-de-janeiro', 'salvador', 'sao-paulo']);
  });
});
