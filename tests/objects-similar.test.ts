// Testes de integração do aviso de objeto parecido em POST /api/v1/objects.
// Usam um Postgres REAL (precisa de pg_trgm). Sem TEST_DATABASE_URL a suíte é pulada.
//
//   TEST_DATABASE_URL=postgres://postgres@127.0.0.1:54329/backfindr_test \
//     npx vitest@2 run --config tests/vitest.config.ts
//
// ATENÇÃO: o schema de teste é recriado (DROP/CREATE de users e objects). Use banco descartável.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';

const TEST_DB = process.env.TEST_DATABASE_URL;
if (TEST_DB) process.env.DATABASE_URL = TEST_DB;

// O token de teste é o próprio user_id.
vi.mock('@/lib/jwt', () => ({
  extractTokenFromHeader: (h: string | null) => (h?.startsWith('Bearer ') ? h.slice(7) : null),
  verifyToken: (t: string) => ({ sub: t }),
}));
vi.mock('@/lib/events', () => {
  const noop = () => Promise.resolve();
  return { Events: { objectCreated: noop, objectPublished: noop, objectIndexed: noop, qrGenerated: noop } };
});
vi.mock('@/lib/socialPost', () => ({ enqueueSocialPosts: () => Promise.resolve() }));

import { SYSTEM_ACCOUNT_ID } from '@/lib/systemAccount';
import { SINONIMOS_DO_AVISO, sqlComSinonimos, SIMILAR_DESCRIPTION_THRESHOLD, SIMILAR_MIN_DESCRIPTION_CHARS } from '@/lib/similarObjects';
import { readFileSync } from 'fs';
import path from 'path';

describe.skipIf(!TEST_DB)('POST /api/v1/objects — aviso de objeto parecido', () => {
  let pool: Pool;
  let POST: (req: NextRequest) => Promise<Response>;
  let userId: string;

  const countObjects = async (uid: string) =>
    Number((await pool.query('SELECT COUNT(*) FROM objects WHERE user_id = $1', [uid])).rows[0].count);

  const seed = async (uid: string, o: { title: string; description?: string | null; category?: string; status?: string }) => {
    await pool.query(
      `INSERT INTO objects (user_id, title, description, status, category, type, qr_code)
       VALUES ($1, $2, $3, $4, $5, $5, $6)`,
      [uid, o.title, o.description ?? null, o.status ?? 'lost', o.category ?? 'document', randomUUID().slice(0, 8)],
    );
  };

  const post = (uid: string, body: Record<string, unknown>) =>
    POST(
      new NextRequest('http://localhost/api/v1/objects', {
        method: 'POST',
        headers: { authorization: `Bearer ${uid}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

  const newBody = (over: Record<string, unknown> = {}) => ({
    title: 'Carteira de identidade',
    description: 'Modelo novo Cin',
    category: 'document',
    status: 'lost',
    ...over,
  });

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DB });
    await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await pool.query('DROP TABLE IF EXISTS objects, users CASCADE');
    await pool.query(`CREATE TABLE users (id uuid PRIMARY KEY, plan text, plan_expires_at timestamptz)`);
    await pool.query(`CREATE TABLE objects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title varchar NOT NULL, description text, status varchar DEFAULT 'lost',
      type varchar NOT NULL, location varchar, latitude numeric, longitude numeric,
      qr_code varchar NOT NULL UNIQUE, images jsonb DEFAULT '[]', created_at timestamp DEFAULT now(),
      updated_at timestamp DEFAULT now(), category varchar, is_public boolean DEFAULT true,
      reward_amount numeric, reward_description text, category_fields jsonb DEFAULT '{}',
      subject_name varchar, document_type varchar, is_legacy boolean DEFAULT false)`); // is_legacy: a rota conta só objetos não legados (PL-01)
    await pool.query('CREATE INDEX idx_objects_user_id ON objects (user_id)');
    await pool.query('CREATE INDEX idx_objects_title_trgm ON objects USING gin (title gin_trgm_ops)');
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}'))));
    ({ POST } = await import('@/app/api/v1/objects/route'));
  });

  beforeEach(async () => {
    userId = randomUUID();
    // plano business: não esbarra no limite do plano free
    await pool.query(`INSERT INTO users (id, plan) VALUES ($1, 'business')`, [userId]);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await pool?.end();
  });

  it('(a) objeto novo sem parecido -> 201', async () => {
    await seed(userId, { title: 'Mochila azul', description: 'Mochila escolar com chaveiro', category: 'bag' });
    const res = await post(userId, newBody());
    expect(res.status).toBe(201);
    expect(await countObjects(userId)).toBe(2);
  });

  it('(b) mesma descrição + mesma categoria -> 409 e nada é inserido', async () => {
    await seed(userId, { title: 'RG', description: '  MODELO novo cin ' });
    const res = await post(userId, newBody({ title: 'Documento qualquer' }));
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.error).toBe('SIMILAR_OBJECT_FOUND');
    expect(data.similar_objects).toHaveLength(1);
    expect(Object.keys(data.similar_objects[0]).sort()).toEqual(['created_at', 'description', 'id', 'status', 'title']);
    expect(await countObjects(userId)).toBe(1);
  });

  it('(c) título parecido (caso real: indentidade/identidade) -> 409', async () => {
    await seed(userId, { title: 'Carteira de indentidade', description: 'texto totalmente diferente aqui' });
    const res = await post(userId, newBody());
    expect(res.status).toBe(409);
    expect((await res.json()).similar_objects[0].title).toBe('Carteira de indentidade');
    expect(await countObjects(userId)).toBe(1);
  });

  it('(d) confirm_duplicate: true cria normalmente e não grava a flag', async () => {
    await seed(userId, { title: 'Carteira de identidade', description: 'Modelo novo Cin' });
    const res = await post(userId, newBody({ confirm_duplicate: true }));
    expect(res.status).toBe(201);
    expect(await countObjects(userId)).toBe(2);
    const row = (await pool.query('SELECT category_fields FROM objects WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [userId])).rows[0];
    expect(row.category_fields).not.toHaveProperty('confirm_duplicate');
  });

  it('(e) objeto parecido de OUTRO usuário não dispara aviso', async () => {
    const other = randomUUID();
    await pool.query(`INSERT INTO users (id, plan) VALUES ($1, 'business')`, [other]);
    await seed(other, { title: 'Carteira de identidade', description: 'Modelo novo Cin' });
    const res = await post(userId, newBody());
    expect(res.status).toBe(201);
  });

  it('(f) categoria diferente não dispara aviso', async () => {
    await seed(userId, { title: 'Carteira de identidade', description: 'Modelo novo Cin', category: 'wallet' });
    const res = await post(userId, newBody());
    expect(res.status).toBe(201);
  });

  it('retorna no máximo 3 objetos parecidos, do mais recente ao mais antigo', async () => {
    for (let i = 0; i < 5; i++) await seed(userId, { title: `Item ${i}`, description: 'Modelo novo Cin' });
    const res = await post(userId, newBody({ title: 'Outro título' }));
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.similar_objects).toHaveLength(3);
    expect(data.similar_objects[0].title).toBe('Item 4');
  });

  it('objeto apagado (status deleted) não conta como parecido', async () => {
    await seed(userId, { title: 'Carteira de identidade', description: 'Modelo novo Cin', status: 'deleted' });
    expect((await post(userId, newBody())).status).toBe(201);
  });

  it('descrição vazia não casa com descrição vazia; títulos distintos -> 201', async () => {
    await seed(userId, { title: 'Guarda-chuva preto', description: '   ' });
    const res = await post(userId, newBody({ title: 'Carteira de identidade', description: '' }));
    expect(res.status).toBe(201);
  });

  it('conta de sistema não passa pela checagem', async () => {
    await pool.query(`INSERT INTO users (id, plan) VALUES ($1, 'business')`, [SYSTEM_ACCOUNT_ID]);
    await seed(SYSTEM_ACCOUNT_ID, { title: 'Carteira de identidade', description: 'Modelo novo Cin' });
    expect((await post(SYSTEM_ACCOUNT_ID, newBody())).status).toBe(201);
    await pool.query('DELETE FROM users WHERE id = $1', [SYSTEM_ACCOUNT_ID]);
  });
  // ── Etapa 1 (25/12/2026): descrição parecida e sinônimos. Caso real: «Bracelete de pedras naturais» × «Pulseira de pedras naturais e dourado»
  //    (mesma pessoa, mesma categoria): título 0,42, descrição 0,74, e o aviso antigo não pegou.
  const CASO = {
    antigo: { title: 'Bracelete de pedras naturais ', description: 'Bracelete de pedras naturais', category: 'jewelry' },
    novo: { title: 'Pulseira de pedras naturais e dourado ', description: 'Bracelete com centro de pedras naturais ', category: 'jewelry' },
  };

  it('(g) CASO REAL: descrição parecida (e sinônimo pulseira/bracelete) -> 409 e nada é inserido', async () => {
    await seed(userId, CASO.antigo);
    const res = await post(userId, { ...CASO.novo, status: 'lost' });
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.error).toBe('SIMILAR_OBJECT_FOUND');
    expect(data.similar_objects).toHaveLength(1);
    expect(Object.keys(data.similar_objects[0]).sort()).toEqual(['created_at', 'description', 'id', 'status', 'title']);   // mesmo formato de antes
    expect(await countObjects(userId)).toBe(1);
  });

  it('(g2) o mesmo caso com «Registrar mesmo assim» (confirm_duplicate) cria normalmente', async () => {
    await seed(userId, CASO.antigo);
    const res = await post(userId, { ...CASO.novo, status: 'lost', confirm_duplicate: true });
    expect(res.status).toBe(201);
    expect(await countObjects(userId)).toBe(2);
  });

  it('(h) descrição parecida, sem sinônimo e com título bem diferente -> 409', async () => {
    await seed(userId, { title: 'Item 1', description: 'Chaveiro azul com a chave de casa e o controle do portão', category: 'keys' });
    const res = await post(userId, { title: 'Outro nome qualquer', description: 'Chave de casa com chaveiro azul e controle do portão', category: 'keys', status: 'lost' });
    expect(res.status).toBe(409);
  });

  it('(i) sinônimo no título (bracelete = pulseira), descrições diferentes -> 409', async () => {
    await seed(userId, { title: 'Bracelete dourado de pedras', description: 'texto sem relação nenhuma aqui', category: 'jewelry' });
    const res = await post(userId, { title: 'Pulseira dourada de pedras', description: 'outra coisa totalmente distinta', category: 'jewelry', status: 'lost' });
    expect(res.status).toBe(409);
  });

  it('(j) título de um × descrição do outro (o mesmo texto em campos diferentes) -> 409, nos dois sentidos', async () => {
    await seed(userId, { title: 'Meu anel', description: 'Anel de ouro com pedra azul no centro', category: 'jewelry' });
    expect((await post(userId, { title: 'Anel de ouro com pedra azul no centro', description: 'curto', category: 'jewelry', status: 'lost' })).status).toBe(409);
    await pool.query('DELETE FROM objects WHERE user_id = $1', [userId]);
    await seed(userId, { title: 'Anel de ouro com pedra azul no centro', description: 'curto', category: 'jewelry' });
    expect((await post(userId, { title: 'Meu anel', description: 'Anel de ouro com pedra azul no centro', category: 'jewelry', status: 'lost' })).status).toBe(409);
  });

  it('(k) objetos DIFERENTES da mesma pessoa e categoria não geram aviso (sem falso positivo)', async () => {
    await seed(userId, { title: 'Anel de ouro com pedra azul', description: 'Anel de noivado da minha avó', category: 'jewelry' });
    const res = await post(userId, { title: 'Colar de prata', description: 'Colar com pingente de coração e corrente fina', category: 'jewelry', status: 'lost' });
    expect(res.status).toBe(201);
    expect(await countObjects(userId)).toBe(2);
  });

  it('(l) descrição curta demais não vale como parecida (limite de caracteres) e vazia continua não valendo', async () => {
    await seed(userId, { title: 'Aaaa bbbb', description: 'perdi', category: 'jewelry' });
    expect((await post(userId, { title: 'Cccc dddd', description: 'perdi!', category: 'jewelry', status: 'lost' })).status).toBe(201);
    expect(SIMILAR_MIN_DESCRIPTION_CHARS).toBe(10);
  });

  it('(m) o caso real NÃO avisa para outro usuário nem para outra categoria, e objeto apagado não conta', async () => {
    const other = randomUUID();
    await pool.query(`INSERT INTO users (id, plan) VALUES ($1, 'business')`, [other]);
    await seed(other, CASO.antigo);
    expect((await post(userId, { ...CASO.novo, status: 'lost' })).status).toBe(201);
    await pool.query('DELETE FROM objects WHERE user_id = $1', [userId]);
    await seed(userId, { ...CASO.antigo, category: 'wallet' });
    expect((await post(userId, { ...CASO.novo, status: 'lost' })).status).toBe(201);
    await pool.query('DELETE FROM objects WHERE user_id = $1', [userId]);
    await seed(userId, { ...CASO.antigo, status: 'deleted' });
    expect((await post(userId, { ...CASO.novo, status: 'lost' })).status).toBe(201);
  });

  it('(n) o aviso continua NUNCA bloqueando e com no máximo 3 itens, do mais recente ao mais antigo, também pelas regras novas', async () => {
    for (let i = 0; i < 5; i++) await seed(userId, { title: `Bracelete número ${i}`, description: 'Bracelete com centro de pedras naturais', category: 'jewelry' });
    const res = await post(userId, { title: 'Algo', description: 'Bracelete com centro de pedras naturais e fecho', category: 'jewelry', status: 'lost' });
    const data = await res.json();
    expect(res.status).toBe(409);
    expect(data.similar_objects).toHaveLength(3);
    expect(data.similar_objects[0].title).toBe('Bracelete número 4');
  });
});

describe('aviso de objeto parecido: lista de sinônimos (sem banco)', () => {
  it('só palavras minúsculas, sem cadeia nem ciclo, e o SQL troca todas as chaves pelo valor', () => {
    for (const [de, para] of Object.entries(SINONIMOS_DO_AVISO)) {
      expect(de).toBe(de.toLowerCase()); expect(para).toBe(para.toLowerCase());
      expect(de).not.toBe(para); expect(Object.keys(SINONIMOS_DO_AVISO)).not.toContain(para);   // sem cadeia (a→b→c) nem ciclo
      expect(sqlComSinonimos('x')).toContain(`'${para}'`);
    }
    expect(SINONIMOS_DO_AVISO.bracelete).toBe('pulseira');
    expect(sqlComSinonimos('title').startsWith('regexp_replace(')).toBe(true);
    expect(sqlComSinonimos('title')).toContain('lower(title)');
  });
  it('limites: descrição parecida a partir de 0,60 e título como antes', () => { expect(SIMILAR_DESCRIPTION_THRESHOLD).toBe(0.6); });
});

describe('aviso de objeto parecido: medição de escolhas (PostHog, sem texto)', () => {
  const ler = (f: string) => readFileSync(path.join(__dirname, '..', f), 'utf8');
  it('os dois eventos existem e levam só categoria, quantidade e escolha', () => {
    const t = ler('src/providers/PostHogProvider.tsx');
    expect(t).toContain("posthog.capture('aviso_parecido_exibido', { categoria, quantidade })");
    expect(t).toContain("posthog.capture('aviso_parecido_escolha', { escolha, categoria })");
    expect(t).toContain("'ver_existente' | 'registrar_mesmo_assim' | 'fechar'");
  });
  it('a tela registra o aviso e cada escolha SEM título, descrição nem id de objeto', () => {
    const t = ler('src/app/dashboard/objects/new/page.tsx');
    expect(t).toContain('analytics.avisoParecidoExibido(String(data.category), parecidos.length)');
    for (const e of ['ver_existente', 'registrar_mesmo_assim', 'fechar']) expect(t).toContain(`analytics.avisoParecidoEscolha('${e}'`);
    const chamadas = t.match(/analytics\.avisoParecido\w+\([^)]*\)/g) ?? [];
    expect(chamadas.length).toBeGreaterThanOrEqual(5);
    for (const c of chamadas) expect(c, c).not.toMatch(/title|description|\.id\b|obj\./);
  });
  it('o modal continua com os três caminhos (ver existente, registrar mesmo assim, cancelar)', () => {
    const t = ler('src/app/dashboard/objects/new/page.tsx');
    for (const txt of ['Ver objeto existente', 'Registrar mesmo assim', 'Cancelar']) expect(t).toContain(txt);
    expect(t).toContain('confirmDuplicateSubmit');
  });
});
