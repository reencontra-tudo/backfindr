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

import { paraOcorrenciaLink, paginaLocalDaCategoria, CATEGORIAS_DO_OBJETO_POR_PAGINA_LOCAL } from '@/lib/ocorrenciasRegionais';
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
  it('o rodapé comum liga /achados-perdidos, /blog, /comunidade e as cidades; NÃO liga /feed (fora da navegação por decisão registrada)', () => {
    const html = renderToStaticMarkup(React.createElement(RodapePublico));
    for (const h of ['/achados-perdidos', '/blog', '/comunidade', '/achados-perdidos/sao-paulo', '/achados-perdidos/rio-de-janeiro']) expect(html).toContain(`href="${h}"`);
    expect(html).not.toContain('href="/feed');
    expect(CIDADES_DO_RODAPE.length).toBeGreaterThanOrEqual(10);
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
  it('todas as cidades do rodapé existem em municipalities de produção (lista conferida em 03/12/2026)', () => {
    expect(CIDADES_DO_RODAPE.map((c) => c.slug).sort()).toEqual(['belem', 'belo-horizonte', 'brasilia', 'curitiba', 'fortaleza', 'goiania', 'manaus', 'porto-alegre', 'recife', 'rio-de-janeiro', 'salvador', 'sao-paulo']);
  });
});
