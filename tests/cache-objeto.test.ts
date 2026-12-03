// Cache de /objeto/[code] com INVALIDAÇÃO IMEDIATA (decisão do fundador, 03/12/2026): edição, arquivamento, remoção e anonimização têm de aparecer na hora.
// Parte 1: o auxiliar e a página (sempre rodam, sem Next real: `next/cache` é simulado). Parte 2: varredura do código (nenhuma rota nova altera `objects` sem invalidar).
// Parte 3: rotas reais com Postgres REAL (só com TEST_DATABASE_URL; recria as tabelas do banco de TESTE). Só dados FICTÍCIOS.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';
import React from 'react';

(globalThis as unknown as { React: typeof React }).React = React;
const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

const tags: string[] = []; const caminhos: Array<[string, string | undefined]> = [];
let falharInvalidacao = false;
vi.mock('next/cache', () => ({
  revalidateTag: (t: string) => { if (falharInvalidacao) throw new Error('Invariant: static generation store missing'); tags.push(t); },
  revalidatePath: (p: string, tipo?: string) => { if (falharInvalidacao) throw new Error('Invariant: static generation store missing'); caminhos.push([p, tipo]); },
}));
vi.mock('@/lib/jwt', () => ({
  extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  verifyToken: (t: string) => ({ sub: t }),
}));
vi.mock('@/lib/adminGuard', () => ({ requireAdmin: async () => ({ user: { id: 'admin' } }) }));
vi.mock('@/lib/events', () => {
  const noop = () => Promise.resolve();
  return { Events: { objectCreated: noop, objectPublished: noop, objectIndexed: noop, qrGenerated: noop, qrScanned: noop, statusChanged: noop, objectReturned: noop } };
});
vi.mock('@/lib/socialPost', () => ({ enqueueSocialPosts: () => Promise.resolve() }));

import { invalidarOcorrencia, codigosDasOcorrencias, tagDoObjeto, codigoValido, CAMINHOS_DE_LISTAS, TTL_PAGINA_OBJETO } from '@/lib/cacheObjeto';

const raiz = path.join(__dirname, '..');
const ler = (f: string) => readFileSync(path.join(raiz, f), 'utf8');
beforeEach(() => { tags.length = 0; caminhos.length = 0; falharInvalidacao = false; });

describe('invalidarOcorrencia (auxiliar)', () => {
  it('invalida a etiqueta e o caminho da página da ocorrência e as listas que mostram o título dela', () => {
    invalidarOcorrencia('ABC12345');
    expect(tags).toEqual(['objeto:ABC12345']);
    expect(caminhos.map(([p]) => p)).toContain('/objeto/ABC12345');
    for (const [p, tipo] of CAMINHOS_DE_LISTAS) expect(caminhos).toContainEqual([p, tipo]);
    // as listas incluem: outras páginas de ocorrência, cidade, categoria, Feed e home
    const lista = CAMINHOS_DE_LISTAS.map(([p]) => p);
    for (const p of ['/objeto/[code]', '/achados-perdidos/[cidade]', '/achados-perdidos/[cidade]/[categoria]', '/feed/[[...slug]]', '/']) expect(lista).toContain(p);
  });
  it('vários códigos: um de cada, sem repetir; código inválido, vazio ou com barra é ignorado (nunca vira caminho)', () => {
    invalidarOcorrencia(['AAA11111', 'AAA11111', 'BBB22222', '', null, undefined, 'a/b', '../x', 'ab', '<script>']);
    expect(tags).toEqual(['objeto:AAA11111', 'objeto:BBB22222']);
    const proprios = caminhos.map(([p]) => p).filter((p) => p.startsWith('/objeto/') && !p.includes('['));
    expect(proprios).toEqual(['/objeto/AAA11111', '/objeto/BBB22222']);
  });
  it('limpa também a memória do Feed desta instância (o limite das outras instâncias está documentado no auxiliar)', () => {
    expect(ler('src/lib/cacheObjeto.ts')).toContain('resetFeedCache();');
    expect(ler('src/lib/cacheObjeto.ts')).toMatch(/outras instâncias\s+\/\/ podem mostrar a lista antiga por até 2 minutos/);
  });
  it('sem código (rotina em lote): só as listas e todas as páginas de ocorrência, nenhuma etiqueta específica', () => {
    invalidarOcorrencia();
    expect(tags).toEqual([]);
    expect(caminhos).toContainEqual(['/objeto/[code]', 'page']);
  });
  it('NUNCA lança: se o Next falhar, a edição segue (o TTL cobre o pior caso)', () => {
    falharInvalidacao = true;
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => invalidarOcorrencia('ABC12345')).not.toThrow();
    expect(erro).toHaveBeenCalled();
    erro.mockRestore();
  });
  it('código válido: 3 a 64 letras, números, «-» e «_»', () => {
    for (const ok of ['ABC', 'Z8FST9GF', 'a_b-c']) expect(codigoValido(ok)).toBe(true);
    for (const ruim of ['', 'ab', 'a b', 'a/b', 'a?b', 'x'.repeat(65), null, 5]) expect(codigoValido(ruim)).toBe(false);
    expect(tagDoObjeto('ABC12345')).toBe('objeto:ABC12345');
  });
});

describe('a página /objeto/[code] é guardada e a busca do objeto leva a etiqueta', () => {
  const t = ler('src/app/objeto/[code]/page.tsx');
  it('revalidate = TTL do auxiliar, cache sob demanda (generateStaticParams vazio) e etiqueta na busca', async () => {
    expect(t).toContain('export const revalidate = TTL_PAGINA_OBJETO;');
    expect(t).toContain('export function generateStaticParams() { return []; }');
    expect(t).toContain('next: { revalidate: TTL_PAGINA_OBJETO, tags: [tagDoObjeto(code)] }');
    expect(t).not.toContain("export const dynamic = 'force-dynamic'");
    expect(TTL_PAGINA_OBJETO).toBe(300);
    const m = await import('@/app/objeto/[code]/page');
    expect(m.revalidate).toBe(300);
    expect(m.generateStaticParams()).toEqual([]);
    expect(m.dynamicParams).toBe(true);
  });
  it('404 da API vira «não encontrado»; QUALQUER outro erro lança (não vira 404 guardado no cache)', async () => {
    const { default: Pagina } = await import('@/app/objeto/[code]/page');
    const antes = globalThis.fetch;
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      globalThis.fetch = (async () => new Response('{}', { status: 404 })) as typeof fetch;
      await expect(Pagina({ params: { code: 'NAOEXISTE' } })).rejects.toThrow(/NEXT_NOT_FOUND|not found/i);
      for (const status of [500, 502, 503, 429]) {
        globalThis.fetch = (async () => new Response('{}', { status })) as typeof fetch;
        const r = await Pagina({ params: { code: 'ABC12345' } }).then(() => 'renderizou', (e: Error) => String(e.message));
        expect(r, `status ${status}`).toContain(`API do objeto respondeu ${status}`);
        expect(r).not.toMatch(/NEXT_NOT_FOUND/);
      }
      globalThis.fetch = (async () => { throw new Error('rede caiu'); }) as typeof fetch;
      await expect(Pagina({ params: { code: 'ABC12345' } })).rejects.toThrow('rede caiu');
    } finally { globalThis.fetch = antes; erro.mockRestore(); }
  });
});

describe('varredura: toda rota que altera `objects` invalida o cache (inclusive as que vierem depois, como a anonimização)', () => {
  // Arquivos que alteram `objects` MAS não mudam nada que a página pública mostra. Cada exceção tem motivo, e o teste confere se o motivo ainda vale.
  const EXCECOES: Record<string, string> = {
    'src/app/api/v1/boost/route.ts': 'is_boosted / boost_expires_at',
    'src/app/api/v1/webhooks/mercadopago/route.ts': 'is_boosted / boost_expires_at',
    'src/app/api/v1/conversas/[id]/e-o-meu/route.ts': 'found_pending_confirmation',
    'src/app/api/v1/cron/found-pending-reminders/route.ts': 'found_pending_confirmation',
    'src/app/api/v1/objects/scan/[code]/notify/route.ts': 'found_pending_confirmation',
    'src/app/api/v1/admin/migrate-search/route.ts': 'search_vector',
  };
  function arquivos(dir: string, out: string[] = []): string[] {
    for (const n of readdirSync(dir)) {
      const f = path.join(dir, n);
      if (statSync(f).isDirectory()) { if (n !== 'node_modules') arquivos(f, out); } else if (/\.(ts|tsx)$/.test(n)) out.push(f);
    }
    return out;
  }
  const ALTERA = /\b(UPDATE\s+"?objects"?\s|DELETE\s+FROM\s+"?objects"?\b)/i;
  const todos = arquivos(path.join(raiz, 'src')).map((f) => path.relative(raiz, f)).filter((f) => !f.startsWith('src/db/') && !f.endsWith('cacheObjeto.ts'));
  const alteram = todos.filter((f) => ALTERA.test(ler(f)));

  it('existem rotas que alteram `objects` (a varredura enxerga o código)', () => { expect(alteram.length).toBeGreaterThanOrEqual(12); });
  it('cada uma chama invalidarOcorrencia(...) ou está na lista de exceções com motivo', () => {
    const faltando = alteram.filter((f) => !/\binvalidarOcorrencia\(/.test(ler(f)) && !(f in EXCECOES));
    expect(faltando, `estas rotas alteram «objects» e NÃO invalidam o cache de /objeto/[code]: ${faltando.join(', ')}`).toEqual([]);
  });
  it('as exceções são reais: o arquivo ainda altera `objects` e a página pública continua sem ler esse campo', () => {
    const scan = ler('src/app/api/v1/objects/scan/[code]/route.ts');
    const campo: Record<string, RegExp> = {
      is_boosted: /is_boosted|boost_expires_at/, found_pending_confirmation: /found_pending/, search_vector: /search_vector/,
    };
    for (const [f, motivo] of Object.entries(EXCECOES)) {
      expect(ALTERA.test(ler(f)), `${f} não altera mais objects: tire da lista`).toBe(true);
      const chave = motivo.startsWith('is_boosted') ? 'is_boosted' : motivo;
      expect(scan, `a leitura pública por código passou a usar «${motivo}»: ${f} precisa invalidar o cache`).not.toMatch(campo[chave]);
    }
  });
  it('a invalidação vem DEPOIS da gravação e o código é lido ANTES de apagar', () => {
    const dono = ler('src/app/api/v1/objects/[id]/route.ts');
    const delDono = dono.slice(dono.indexOf('export async function DELETE'));
    expect(delDono.indexOf('codigosDasOcorrencias')).toBeGreaterThan(-1);
    expect(delDono.indexOf('codigosDasOcorrencias')).toBeLessThan(delDono.indexOf('DELETE FROM objects'));
    expect(delDono.indexOf('DELETE FROM objects')).toBeLessThan(delDono.indexOf('invalidarOcorrencia('));
    const patch = dono.slice(dono.indexOf('export async function PATCH'), dono.indexOf('export async function DELETE'));
    expect(patch.lastIndexOf('UPDATE objects')).toBeLessThan(patch.indexOf('invalidarOcorrencia('));   // depois de TODAS as gravações do PATCH
    const adm = ler('src/app/api/v1/admin/objects/[id]/route.ts');
    const delAdm = adm.slice(adm.indexOf('export async function DELETE'));
    expect(delAdm.indexOf('codigosDasOcorrencias')).toBeLessThan(delAdm.indexOf('DELETE FROM objects'));
  });
});

describe.skipIf(!TEST_DB)('rotas reais com Postgres: a mudança invalida o cache na hora', () => {
  let pool: Pool;
  const DONO = randomUUID();
  const req = (metodo: string, corpo?: unknown, dono = DONO) => new NextRequest('http://localhost/x', {
    method: metodo, headers: { authorization: `Bearer ${dono}`, 'content-type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  async function nova(code: string, extra: { status?: string; title?: string } = {}) {
    const id = randomUUID();
    await pool.query(`INSERT INTO objects (id, user_id, title, status, category, qr_code, is_public, latitude, longitude) VALUES ($1,$2,$3,$4,'phone',$5,true,-23.55,-46.63)`,
      [id, DONO, extra.title ?? 'Celular preto', extra.status ?? 'lost', code]);
    return id;
  }
  const propriosDaPagina = (code: string) => caminhos.filter(([p]) => p === `/objeto/${code}`).length;

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query(readFileSync(path.join(__dirname, 'fixtures/feed-schema.sql'), 'utf8'));
    await pool.query(`CREATE TABLE IF NOT EXISTS reports (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), object_id uuid, status text DEFAULT 'open', reason text, resolved_at timestamptz, updated_at timestamptz)`);
    await pool.query(`INSERT INTO users (id) VALUES ($1)`, [DONO]);
    process.env.DATABASE_URL = TEST_DB;
  });
  afterAll(async () => { await pool?.end(); });

  it('EDIÇÃO pelo dono: o título novo invalida a página (tag e caminho) e as listas', async () => {
    const id = await nova('EDT00001');
    const { PATCH } = await import('@/app/api/v1/objects/[id]/route');
    const r = await PATCH(req('PATCH', { title: 'Celular azul editado' }), { params: { id } });
    expect(r.status).toBe(200);
    expect(tags).toEqual(['objeto:EDT00001']);
    expect(propriosDaPagina('EDT00001')).toBe(1);
    expect(caminhos).toContainEqual(['/achados-perdidos/[cidade]', 'page']);
    expect(caminhos).toContainEqual(['/', undefined]);
    expect((await pool.query('SELECT title FROM objects WHERE id=$1', [id])).rows[0].title).toBe('Celular azul editado');
  });
  it('ARQUIVAMENTO pelo dono (situação) invalida na hora', async () => {
    const id = await nova('ARQ00001');
    const { PATCH } = await import('@/app/api/v1/objects/[id]/route');
    const r = await PATCH(req('PATCH', { status: 'archived' }), { params: { id } });
    // se «archived» não for permitido ao dono, a rota recusa ANTES de gravar e não invalida nada (nada mudou)
    if (r.status === 200) { expect(tags).toEqual(['objeto:ARQ00001']); } else { expect(r.status).toBe(400); expect(tags).toEqual([]); }
    const r2 = await PATCH(req('PATCH', { status: 'returned' }), { params: { id } });
    expect(r2.status).toBe(200); expect(tags).toContain('objeto:ARQ00001');
  });
  it('PATCH de outra pessoa ou de objeto inexistente: 404 e NADA é invalidado', async () => {
    const id = await nova('OUT00001');
    const { PATCH } = await import('@/app/api/v1/objects/[id]/route');
    const r = await PATCH(req('PATCH', { title: 'invasor' }, randomUUID()), { params: { id } });
    expect(r.status).toBe(404); expect(tags).toEqual([]); expect(caminhos).toEqual([]);
  });
  it('REMOÇÃO pelo dono: o código é lido antes de apagar e a página some do cache na hora', async () => {
    const id = await nova('DEL00001');
    const { DELETE } = await import('@/app/api/v1/objects/[id]/route');
    const r = await DELETE(req('DELETE'), { params: { id } });
    expect(r.status).toBe(200);
    expect((await pool.query('SELECT 1 FROM objects WHERE id=$1', [id])).rowCount).toBe(0);
    expect(tags).toEqual(['objeto:DEL00001']); expect(propriosDaPagina('DEL00001')).toBe(1);
  });
  it('fotos: remover as fotos invalida na hora', async () => {
    const id = await nova('FOT00001');
    const { DELETE } = await import('@/app/api/v1/objects/[id]/images/route');
    const r = await DELETE(req('DELETE'), { params: { id } });
    expect(r.status).toBe(200); expect(tags).toEqual(['objeto:FOT00001']);
  });
  it('ADMIN: trocar a situação e remover invalidam na hora (código lido antes de apagar)', async () => {
    const a = await nova('ADM00001'), b = await nova('ADM00002');
    const adm = await import('@/app/api/v1/admin/objects/[id]/route');
    const r1 = await adm.PATCH(req('PATCH', { status: 'archived' }), { params: { id: a } });
    expect(r1.status).toBe(200); expect(tags).toContain('objeto:ADM00001');
    tags.length = 0; caminhos.length = 0;
    const r2 = await adm.DELETE(req('DELETE'), { params: { id: b } });
    expect(r2.status).toBe(200); expect(tags).toEqual(['objeto:ADM00002']);
  });
  it('ADMIN: remoção por denúncia (moderação) invalida na hora', async () => {
    const id = await nova('MOD00001');
    const rep = (await pool.query(`INSERT INTO reports (object_id) VALUES ($1) RETURNING id`, [id])).rows[0].id;
    const { POST } = await import('@/app/api/v1/admin/moderacao/route');
    const r = await POST(req('POST', { report_id: rep, action: 'remove_object' }));
    expect(r.status).toBe(200); expect(tags).toEqual(['objeto:MOD00001']);
    expect((await pool.query('SELECT status FROM objects WHERE id=$1', [id])).rows[0].status).toBe('archived');
  });
  it('se a invalidação falhar, a edição e a remoção continuam funcionando (resposta 200)', async () => {
    const id = await nova('FAL00001'); falharInvalidacao = true;
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { PATCH, DELETE } = await import('@/app/api/v1/objects/[id]/route');
    expect((await PATCH(req('PATCH', { title: 'ok mesmo assim' }), { params: { id } })).status).toBe(200);
    expect((await DELETE(req('DELETE'), { params: { id } })).status).toBe(200);
    erro.mockRestore();
  });
  it('lê códigos pelos ids (só os que existem) e devolve lista vazia sem ids válidos', async () => {
    const id = await nova('LEI00001');
    expect(await codigosDasOcorrencias([id, randomUUID(), 'não-é-uuid'])).toEqual(['LEI00001']);
    expect(await codigosDasOcorrencias([])).toEqual([]);
    expect(await codigosDasOcorrencias(['x'])).toEqual([]);
  });
});
