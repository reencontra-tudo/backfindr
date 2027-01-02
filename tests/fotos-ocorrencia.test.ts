// Fotos na edição da ocorrência (FOTO-01): dono inclui e remove; outro usuário, legado e sinal público são recusados; limite de 10;
// remover uma não afeta as outras; o arquivo fica retido com registro. Postgres REAL (pulado sem TEST_DATABASE_URL), banco próprio.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const TEST_DB = process.env.TEST_DATABASE_URL;
vi.hoisted(() => { const b = process.env.TEST_DATABASE_URL; if (b) process.env.DATABASE_URL = b.replace(/\/[^/?]+$/, '/backfindr_fotos_test'); });
vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'log').mockImplementation(() => {});

// O token de teste é o próprio user_id.
vi.mock('@/lib/jwt', () => ({
  extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  verifyToken: (t: string) => ({ sub: t }),
}));
const revalidados = vi.hoisted(() => [] as string[]);
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => { revalidados.push(p); } }));

// R2 falso: nenhuma chamada externa. Guarda o que foi enviado e o que foi apagado.
const r2 = vi.hoisted(() => ({ enviados: [] as string[], apagados: [] as string[], falhar: false }));
vi.mock('@/lib/storage', async (orig) => {
  const real = await orig<typeof import('@/lib/storage')>();
  const subir = async ({ entityId }: { entityId: string }) => {
    if (r2.falhar) throw new Error('R2 fora');
    const key = `objects/${entityId}/${randomUUID()}.jpg`; r2.enviados.push(key);
    return { key, url: `https://r2.exemplo/${key}` };
  };
  return {
    ...real,
    uploadToR2: subir,
    uploadMultipleToR2: async (p: { entityId: string; images: unknown[] }) => Promise.all(p.images.map(() => subir(p))),
    deleteMultipleFromR2: async (k: string[]) => { r2.apagados.push(...k); },
  };
});

import { SYSTEM_ACCOUNT_ID } from '@/lib/systemAccount';
import { idDaFoto, MAX_FOTOS } from '@/lib/fotos';

const data = (n: number) => `data:image/jpeg;base64,${Buffer.from(`foto-${n}`).toString('base64')}`;
const url = (n: number) => `https://r2.exemplo/objects/x/${n}.jpg`;

describe('identificador da foto', () => {
  it('é estável e depende só do conteúdo (URL ou base64)', () => {
    expect(idDaFoto(url(1))).toBe(idDaFoto(url(1)));
    expect(idDaFoto(url(1))).not.toBe(idDaFoto(url(2)));
    expect(idDaFoto(data(1))).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe.skipIf(!TEST_DB)('fotos na edição, com Postgres real', () => {
  let pool: Pool;
  let fotos: typeof import('@/app/api/v1/objects/[id]/images/route');
  let uma: typeof import('@/app/api/v1/objects/[id]/images/[fotoId]/route');
  let objeto: typeof import('@/app/api/v1/objects/[id]/route');
  let criar: typeof import('@/app/api/v1/objects/route');

  const ESQUEMA = `DROP SCHEMA public CASCADE; CREATE SCHEMA public;
    CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), is_legacy boolean DEFAULT false, plan text, plan_expires_at timestamptz);
    CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE CASCADE, title text DEFAULT 't',
      status text DEFAULT 'lost', images jsonb DEFAULT '[]', qr_code text, source text, is_legacy boolean DEFAULT false, updated_at timestamptz DEFAULT now(), created_at timestamptz DEFAULT now());`;

  const usuario = async (legado = false, id: string = randomUUID()) => { await pool.query('INSERT INTO users (id, is_legacy) VALUES ($1,$2)', [id, legado]); return id; };
  const ocorrencia = async (dono: string, o: { fotos?: string[]; legado?: boolean; source?: string } = {}) =>
    (await pool.query('INSERT INTO objects (user_id, images, is_legacy, source, qr_code) VALUES ($1,$2::jsonb,$3,$4,$5) RETURNING id',
      [dono, JSON.stringify(o.fotos ?? []), !!o.legado, o.source ?? null, 'COD123'])).rows[0].id as string;
  const guardadas = async (id: string) => (await pool.query('SELECT images FROM objects WHERE id=$1', [id])).rows[0].images as string[];
  const trilha = async () => (await pool.query('SELECT * FROM auditoria ORDER BY criado_em')).rows;

  const req = (quem: string | null, method: string, body?: unknown) => new NextRequest('http://x/api', {
    method, headers: { ...(quem ? { authorization: `Bearer ${quem}` } : {}), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const incluir = (quem: string | null, id: string, imagens: string[]) => fotos.POST(req(quem, 'POST', { images: imagens }), { params: { id } });
  const remover = (quem: string | null, id: string, fotoId: string) => uma.DELETE(req(quem, 'DELETE'), { params: { id, fotoId } });

  beforeAll(async () => {
    const adm = new Pool({ connectionString: TEST_DB });
    if ((await adm.query(`SELECT 1 FROM pg_database WHERE datname='backfindr_fotos_test'`)).rows.length === 0) await adm.query('CREATE DATABASE backfindr_fotos_test');
    await adm.end();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    fotos = await import('@/app/api/v1/objects/[id]/images/route');
    uma = await import('@/app/api/v1/objects/[id]/images/[fotoId]/route');
    objeto = await import('@/app/api/v1/objects/[id]/route');
    criar = await import('@/app/api/v1/objects/route');
  });
  beforeEach(async () => {
    await pool.query(ESQUEMA);
    await pool.query(readFileSync(path.join(__dirname, '../src/db/migrations/030_colaboradores_auditoria.sql'), 'utf8'));
    process.env.R2_ACCOUNT_ID = 'x'; process.env.R2_ACCESS_KEY_ID = 'x'; process.env.R2_SECRET_ACCESS_KEY = 'x';
    r2.enviados.length = 0; r2.apagados.length = 0; r2.falhar = false; revalidados.length = 0;
  });
  afterAll(async () => {
    await pool?.end();
    const { closePool } = await import('@/lib/db'); await closePool();
    delete process.env.R2_ACCOUNT_ID; delete process.env.R2_ACCESS_KEY_ID; delete process.env.R2_SECRET_ACCESS_KEY;
  });

  it('o dono inclui (acrescenta ao fim) e as páginas são invalidadas', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1)] });
    const r = await incluir(dono, id, [data(2)]);
    expect(r.status).toBe(200);
    const salvas = await guardadas(id);
    expect(salvas).toHaveLength(2); expect(salvas[0]).toBe(url(1)); expect(salvas[1]).toContain(`/objects/${id}/`);
    expect(revalidados).toEqual(expect.arrayContaining(['/feed/[[...slug]]', '/objeto/COD123', '/scan/COD123']));
    const lista = await (await fotos.GET(req(dono, 'GET'), { params: { id } })).json();
    expect(lista).toEqual({ fotos: salvas.map((u) => ({ id: idDaFoto(u), url: u })), limite: 10, bloqueio: null });
  });

  it('o cadastro segue como antes: ocorrência nova recebe as 5 fotos num único envio', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono);
    const r = await incluir(dono, id, [1, 2, 3, 4, 5].map(data));
    expect(r.status).toBe(200); expect((await r.json()).count).toBe(5);
  });

  it('remover uma não afeta as outras; o arquivo fica retido, com registro de quem, quando e qual objeto', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1), url(2), url(3)] });
    const antes = Date.now();
    const r = await remover(dono, id, idDaFoto(url(2)));
    expect(r.status).toBe(200);
    expect(await guardadas(id)).toEqual([url(1), url(3)]);
    expect(r2.apagados).toEqual([]); // nada apagado no R2
    const [linha, ...resto] = await trilha();
    expect(resto).toEqual([]);
    expect(linha).toMatchObject({ acao: 'foto_removida', alvo_tipo: 'objeto', alvo_id: id, ator_id: null });
    expect(linha.antes).toMatchObject({ arquivo: url(2), origem: 'url', posicao: 1 });
    expect(linha.depois.quem).toBe(dono);
    const dias = (Date.parse(linha.depois.reter_ate) - antes) / 86_400_000;
    expect(dias).toBeGreaterThan(89.9); expect(dias).toBeLessThan(90.1);
    expect(linha.criado_em).toBeInstanceOf(Date);
  });

  it('base64 antigo: remove a foto certa e guarda o arquivo no R2 antes; a trilha não leva o conteúdo', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [data(1), url(2)] });
    expect((await remover(dono, id, idDaFoto(data(1)))).status).toBe(200);
    expect(await guardadas(id)).toEqual([url(2)]);
    expect(r2.enviados).toHaveLength(1); expect(r2.enviados[0]).toContain(`objects/${id}/removidas/`);
    const [linha] = await trilha();
    expect(linha.antes.origem).toBe('base64'); expect(linha.antes.arquivo).toBe(`https://r2.exemplo/${r2.enviados[0]}`);
    expect(JSON.stringify(linha)).not.toContain('data:image');
  });

  it('base64 antigo com o R2 fora: erro e nada muda', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [data(1)] });
    r2.falhar = true;
    expect((await remover(dono, id, idDaFoto(data(1)))).status).toBe(503);
    expect(await guardadas(id)).toEqual([data(1)]); expect(await trilha()).toEqual([]);
  });

  it('sem conseguir registrar na trilha, a foto não sai (e a resposta é de erro)', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1)] });
    await pool.query('DROP TABLE auditoria');
    const r = await remover(dono, id, idDaFoto(url(1)));
    expect(r.status).toBe(500); expect(await guardadas(id)).toEqual([url(1)]);
    expect((await r.json()).detail).not.toContain('auditoria');
  });

  it('outro usuário e quem não está logado são recusados', async () => {
    const dono = await usuario(); const outro = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1)] });
    expect((await incluir(outro, id, [data(2)])).status).toBe(404);
    expect((await remover(outro, id, idDaFoto(url(1)))).status).toBe(404);
    expect((await fotos.GET(req(outro, 'GET'), { params: { id } })).status).toBe(404);
    expect((await incluir(null, id, [data(2)])).status).toBe(401);
    expect((await remover(null, id, idDaFoto(url(1)))).status).toBe(401);
    expect(await guardadas(id)).toEqual([url(1)]); expect(r2.enviados).toEqual([]);
  });

  it.each([
    ['conta legada', { contaLegada: true, o: {} }],
    ['objeto legado', { contaLegada: false, o: { legado: true } }],
    ['sinal público', { contaLegada: false, o: { source: 'public_signal' } }],
  ])('%s: não inclui nem remove, e nada sobe ao R2', async (_n, c) => {
    const dono = await usuario(c.contaLegada); const id = await ocorrencia(dono, { fotos: [url(1)], ...c.o });
    expect((await incluir(dono, id, [data(2)])).status).toBe(403);
    expect((await remover(dono, id, idDaFoto(url(1)))).status).toBe(403);
    expect(await guardadas(id)).toEqual([url(1)]); expect(r2.enviados).toEqual([]); expect(await trilha()).toEqual([]);
    expect((await (await fotos.GET(req(dono, 'GET'), { params: { id } })).json()).bloqueio).toBeTruthy();
  });

  it('conta de sistema (sinal público) é bloqueada mesmo sem a marca de origem', async () => {
    const dono = await usuario(false, SYSTEM_ACCOUNT_ID); const id = await ocorrencia(dono);
    expect((await incluir(dono, id, [data(1)])).status).toBe(403);
  });

  it('limite de 10 no total: aceita a 10ª e recusa o excedente com mensagem clara, antes de subir ao R2', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: Array.from({ length: 9 }, (_, i) => url(i)) });
    expect((await incluir(dono, id, [data(1), data(2)])).status).toBe(400);
    expect(r2.enviados).toEqual([]);
    expect((await incluir(dono, id, [data(1)])).status).toBe(200);
    const r = await incluir(dono, id, [data(2)]);
    expect(r.status).toBe(400); expect((await r.json()).detail).toContain(`Limite de ${MAX_FOTOS} fotos`);
    expect(await guardadas(id)).toHaveLength(10); expect(r2.enviados).toHaveLength(1);
  });

  it('dois envios ao mesmo tempo na 10ª vaga: só um entra e o arquivo sobrante é descartado', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: Array.from({ length: 9 }, (_, i) => url(i)) });
    const status = (await Promise.all([incluir(dono, id, [data(1)]), incluir(dono, id, [data(2)])])).map((r) => r.status).sort();
    expect(status).toEqual([200, 400]);
    expect(await guardadas(id)).toHaveLength(10);
    expect(r2.apagados).toHaveLength(r2.enviados.length - 1);
  });

  it('a remoção em massa foi desativada e o PATCH não troca fotos', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1), url(2)] });
    expect((await fotos.DELETE()).status).toBe(405);
    const r = await objeto.PATCH(req(dono, 'PATCH', { images: [] }), { params: { id } });
    expect(r.status).toBe(400);
    expect(await guardadas(id)).toEqual([url(1), url(2)]);
  });

  it('criação com fotos no corpo: mesmas regras (conta legada e mais de 10 recusadas)', async () => {
    const legado = await usuario(true); const dono = await usuario();
    const corpo = (n: number) => ({ title: 'x', category: 'other', images: Array.from({ length: n }, (_, i) => url(i)) });
    expect((await criar.POST(req(legado, 'POST', corpo(1)))).status).toBe(403);
    expect((await criar.POST(req(dono, 'POST', corpo(11)))).status).toBe(400);
    expect((await pool.query('SELECT COUNT(*)::int AS n FROM objects')).rows[0].n).toBe(0);
  });

  it('LGPD: as retidas são achadas por pessoa mesmo depois de excluir a ocorrência e a conta, e a exclusão da conta não é barrada', async () => {
    const dono = await usuario(); const id = await ocorrencia(dono, { fotos: [url(1), url(2)] });
    expect((await remover(dono, id, idDaFoto(url(1)))).status).toBe(200);
    await pool.query('DELETE FROM users WHERE id = $1', [dono]); // leva a ocorrência junto (cascata)
    const consulta = readFileSync(path.join(__dirname, '../docs/fotos-retidas-lgpd.md'), 'utf8').match(/```sql\n([\s\S]*?)```/)![1];
    const achadas = (await pool.query(consulta.replace(/:'usuario'/g, '$1'), [dono])).rows;
    expect(achadas).toEqual([expect.objectContaining({ ocorrencia: id, arquivo: url(1) })]);
  });

  it('por que o autor não vai em ator_id: com ele, a trilha só-INSERT impediria excluir a conta', async () => {
    const dono = await usuario();
    await pool.query(`INSERT INTO auditoria (ator_id, acao, alvo_tipo, alvo_id) VALUES ($1,'foto_removida','objeto','x')`, [dono]);
    await expect(pool.query('DELETE FROM users WHERE id = $1', [dono])).rejects.toThrow(/só aceita INSERT/);
  });
});
