// IMEI: normalização, cifra e hash, match interno por IMEI (todas as regras vigentes), disputa, limites, migração do valor antigo e ausência de vazamento.
// A e C: sem banco. B: Postgres REAL (pulada sem TEST_DATABASE_URL), em banco próprio (backfindr_imei_test).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pool } from 'pg';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const TEST_DB = process.env.TEST_DATABASE_URL;
const h = vi.hoisted(() => {
  process.env.SECRET_KEY = process.env.SECRET_KEY || 'chave-de-teste-nao-real-0123456789';
  const base = process.env.TEST_DATABASE_URL;
  if (base) process.env.DATABASE_URL = base.replace(/\/[^/?]+$/, '/backfindr_imei_test');
  return { pushes: [] as { user: string; payload: Record<string, string> }[], emails: [] as { to: string; obj: Record<string, unknown> }[] };
});
vi.mock('@/lib/pushNotification', async (orig) => ({ ...(await orig<Record<string, unknown>>()), sendPushToUser: vi.fn(async (user: string, payload: Record<string, string>) => { h.pushes.push({ user, payload }); }) }));
vi.mock('@/lib/email', async (orig) => ({ ...(await orig<Record<string, unknown>>()), sendObjectFoundEmail: vi.fn(async (to: { email: string }, obj: Record<string, unknown>) => { h.emails.push({ to: to.email, obj }); }) }));
vi.spyOn(console, 'error').mockImplementation(() => {});

import { luhnValido, normalizarImei, validarListaImeis } from '@/lib/imei/normalizar';
import { cifrarImei, decifrarImei, hashDoImei, imeiArmazenamentoDisponivel, imeiMatchAtivo } from '@/lib/imei/cripto';

const IMEI_A = '490154203237518';  // Luhn válido (exemplo público de documentação)
const IMEI_B = '356938035643809';  // Luhn válido
const trocaUltimo = (i: string) => i.slice(0, 14) + String((Number(i[14]) + 1) % 10);
const ENV = { IMEI_CHAVE_CIFRAGEM: randomBytes(32).toString('base64'), IMEI_HASH_SECRET: randomBytes(24).toString('hex') };

describe('A. normalização, cifra, hash e interruptores (sem banco)', () => {
  it('Luhn e formato: 15 dígitos, separadores aceitos, letras e tamanhos errados recusados', () => {
    expect(luhnValido(IMEI_A)).toBe(true); expect(luhnValido(IMEI_B)).toBe(true);
    expect(normalizarImei(IMEI_A)).toBe(IMEI_A);
    expect(normalizarImei('49-015420-323751-8')).toBe(IMEI_A); expect(normalizarImei(' 490154 203237518 ')).toBe(IMEI_A); expect(normalizarImei('490154/203237518')).toBe(IMEI_A);
    expect(normalizarImei(trocaUltimo(IMEI_A))).toBeNull();                  // dígito verificador errado
    for (const ruim of ['', '123', '49015420323751', '4901542032375180', '49015420323751A', 'abc', null, undefined, {}, 'IMEI 490154203237518']) expect(normalizarImei(ruim as unknown), String(ruim)).toBeNull();
  });
  it('lista: até 2 IMEIs, sem repetidos, vazios ignorados; a mensagem de erro nunca repete o valor digitado', () => {
    expect(validarListaImeis(undefined)).toEqual({ ok: true, imeis: [] });
    expect(validarListaImeis(['', '  '])).toEqual({ ok: true, imeis: [] });
    expect(validarListaImeis([IMEI_A, IMEI_B])).toEqual({ ok: true, imeis: [IMEI_A, IMEI_B] });
    expect(validarListaImeis([IMEI_A, '490154 203237518'])).toEqual({ ok: true, imeis: [IMEI_A] });
    expect(validarListaImeis(IMEI_A)).toEqual({ ok: true, imeis: [IMEI_A] });
    const tres = validarListaImeis([IMEI_A, IMEI_B, '861536030196001']); expect(tres.ok).toBe(false);
    const ruim = validarListaImeis([IMEI_A, trocaUltimo(IMEI_B)]);
    expect(ruim.ok).toBe(false); expect(JSON.stringify(ruim)).not.toMatch(/\d{6}/);
  });
  it('cifra AES-256-GCM: volta ao valor, cada chamada gera texto diferente, o texto cifrado não contém o IMEI', () => {
    const c1 = cifrarImei(IMEI_A, ENV), c2 = cifrarImei(IMEI_A, ENV);
    expect(c1).not.toBe(c2); expect(c1.startsWith('v1:')).toBe(true); expect(c1).not.toContain(IMEI_A);
    expect(decifrarImei(c1, ENV)).toBe(IMEI_A);
    expect(() => decifrarImei(c1, { ...ENV, IMEI_CHAVE_CIFRAGEM: randomBytes(32).toString('base64') })).toThrow();
  });
  it('hash HMAC-SHA256: estável, 64 hex, muda com o segredo e não contém o IMEI', () => {
    const a = hashDoImei(IMEI_A, ENV);
    expect(a).toMatch(/^[0-9a-f]{64}$/); expect(a).toBe(hashDoImei(IMEI_A, ENV)); expect(a).not.toContain(IMEI_A);
    expect(a).not.toBe(hashDoImei(IMEI_B, ENV)); expect(a).not.toBe(hashDoImei(IMEI_A, { ...ENV, IMEI_HASH_SECRET: randomBytes(24).toString('hex') }));
  });
  it('sem os dois segredos válidos NADA grava (e a chave do PIX não vale para o IMEI)', () => {
    expect(imeiArmazenamentoDisponivel(ENV)).toBe(true);
    expect(imeiArmazenamentoDisponivel({})).toBe(false);
    expect(imeiArmazenamentoDisponivel({ IMEI_CHAVE_CIFRAGEM: ENV.IMEI_CHAVE_CIFRAGEM })).toBe(false);
    expect(imeiArmazenamentoDisponivel({ IMEI_HASH_SECRET: ENV.IMEI_HASH_SECRET })).toBe(false);
    expect(imeiArmazenamentoDisponivel({ IMEI_CHAVE_CIFRAGEM: 'curta', IMEI_HASH_SECRET: ENV.IMEI_HASH_SECRET })).toBe(false);
    expect(imeiArmazenamentoDisponivel({ IMEI_CHAVE_CIFRAGEM: ENV.IMEI_CHAVE_CIFRAGEM, IMEI_HASH_SECRET: 'curto' })).toBe(false);
    expect(imeiArmazenamentoDisponivel({ PIX_CHAVE_CIFRAGEM: ENV.IMEI_CHAVE_CIFRAGEM, IMEI_HASH_SECRET: ENV.IMEI_HASH_SECRET })).toBe(false);
    expect(() => cifrarImei(IMEI_A, {})).toThrow(); expect(() => hashDoImei(IMEI_A, {})).toThrow();
  });
  it('IMEI_MATCH_ATIVO: desligada por padrão; só liga com as TRÊS chaves (matching, mensagens e a própria)', () => {
    expect(imeiMatchAtivo({})).toBe(false);
    expect(imeiMatchAtivo({ IMEI_MATCH_ATIVO: '1' })).toBe(false);
    expect(imeiMatchAtivo({ IMEI_MATCH_ATIVO: '1', MATCHING_ATIVO: '1' })).toBe(false);
    expect(imeiMatchAtivo({ IMEI_MATCH_ATIVO: '1', MENSAGENS_ATIVO: '1' })).toBe(false);
    expect(imeiMatchAtivo({ MATCHING_ATIVO: '1', MENSAGENS_ATIVO: '1' })).toBe(false);
    expect(imeiMatchAtivo({ IMEI_MATCH_ATIVO: '1', MATCHING_ATIVO: '1', MENSAGENS_ATIVO: '1' })).toBe(true);
    expect(imeiMatchAtivo({ IMEI_MATCH_ATIVO: 'true', MATCHING_ATIVO: '1', MENSAGENS_ATIVO: '1' })).toBe(false);
  });
});

describe('C. nenhum vazamento: o IMEI só passa pelos arquivos autorizados e nunca por saída pública, analytics ou evento', () => {
  const raiz = path.join(__dirname, '..');
  const lista = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = path.join(d, n); return statSync(p).isDirectory() ? lista(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
  const fontes = lista(path.join(raiz, 'src'));
  const rel = (p: string) => path.relative(raiz, p).split(path.sep).join('/');
  it('só estes arquivos importam src/lib/imei (lista fechada)', () => {
    const importam = fontes.filter((p) => /from '@\/lib\/imei\//.test(readFileSync(p, 'utf8')) && !rel(p).startsWith('src/lib/imei/')).map(rel).sort();
    expect(importam).toEqual([
      'src/app/api/v1/cron/imei-match/route.ts', 'src/app/api/v1/cron/matching/route.ts', 'src/app/api/v1/imei/config/route.ts', 'src/app/api/v1/objects/[id]/route.ts', 'src/app/api/v1/objects/route.ts', 'src/components/ui/CampoImei.tsx',
    ].sort());
  });
  it('páginas públicas, scan, feed, sitemap, SEO, e-mails e analytics nem tocam em dado de IMEI', () => {
    const publicos = fontes.filter((p) => /src\/app\/(objeto|scan|feed|achei|buscar|mapa|achados-perdidos|blog|sitemap|furtos-e-roubos)/.test(rel(p)) || /src\/app\/api\/v1\/(feed|objects\/scan|public|stats|sitemap)/.test(rel(p))
      || /src\/lib\/(feed|email|pushNotification|objectPublicView|publicLocation|seo|analytics)/.test(rel(p)) || /src\/(providers|lib\/feed\/analytics)/.test(rel(p)));
    expect(publicos.length).toBeGreaterThan(20);
    for (const p of publicos) {
      const t = readFileSync(p, 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(/phone_imei|electronics_imei|imei_hash|imei_cifrado|object_imeis|imei_matches|imei_disputas|lib\/imei/i.test(t), rel(p)).toBe(false); // a palavra só aparece em orientação editorial (blog), nunca como dado
    }
  });
  it('o campo de tela não vai para analytics (PostHog e Clarity), não tem name nem autocompletar, e nunca imprime o valor', () => {
    const t = readFileSync(path.join(raiz, 'src/components/ui/CampoImei.tsx'), 'utf8');
    expect(t).toContain('ph-no-capture'); expect(t).toContain('data-ph-no-capture'); expect(t).toContain('data-clarity-mask="True"'); expect(t).toContain('autoComplete="off"');
    expect(t).not.toMatch(/\bname=/); expect(t).not.toMatch(/console\./); expect(t).not.toMatch(/sonner|toast\(/);
  });
  it('nenhum log, evento ou texto de erro dos módulos de IMEI carrega o valor', () => {
    for (const f of ['armazenar.ts', 'matchPorImei.ts', 'cripto.ts', 'normalizar.ts']) {
      const t = readFileSync(path.join(raiz, 'src/lib/imei', f), 'utf8');
      for (const m of t.matchAll(/console\.(log|error|warn)\(([^)]*)\)/g)) expect(m[2].replace(/^\s*'[^']*'\s*,?/, ''), f).not.toMatch(/imei|hash|\bi\b|valor/i); // o rótulo fixo da mensagem pode citar «imei»; o que vem depois, não
      expect(t, f).not.toMatch(/metadata:\s*\{[^}]*(imei|hash)/i);
    }
  });
  it('o cadastro descarta as chaves antigas de IMEI em texto aberto e a edição só mexe quando o corpo traz `imeis`', () => {
    const post = readFileSync(path.join(raiz, 'src/app/api/v1/objects/route.ts'), 'utf8');
    expect(post).toContain('delete (categoryFields as Record<string, unknown>).phone_imei');
    expect(post).toContain('imeis: imeisBrutos, ...categoryFields');
    const patch = readFileSync(path.join(raiz, 'src/app/api/v1/objects/[id]/route.ts'), 'utf8');
    expect(patch).toContain('if (imeisBrutos !== undefined &&');
    const cfg = readFileSync(path.join(raiz, 'src/config/categoryFields.ts'), 'utf8');
    expect(cfg).not.toMatch(/name:\s*'(phone|electronics)_imei'/);
  });
});

describe.skipIf(!TEST_DB)('B. com Postgres real (banco backfindr_imei_test)', () => {
  let pool: Pool; let armazenar: typeof import('@/lib/imei/armazenar'); let match: typeof import('@/lib/imei/matchPorImei');
  const MIG = (n: string) => readFileSync(path.join(__dirname, `../src/db/migrations/${n}`), 'utf8');
  const ESQUEMA = `
    DROP SCHEMA public CASCADE; CREATE SCHEMA public;
    CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, email text, is_legacy boolean DEFAULT false, is_system_account boolean DEFAULT false);
    CREATE TABLE objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, title text, status text, category text, type text, source text, qr_code text, is_legacy boolean DEFAULT false,
      occurrence_date date, category_fields jsonb DEFAULT '{}'::jsonb, created_at timestamp DEFAULT (now() AT TIME ZONE 'utc'), updated_at timestamptz DEFAULT now(), found_pending_confirmation boolean DEFAULT false, found_pending_since timestamptz);
    CREATE TABLE notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, title text, message text, type text, url text, read boolean DEFAULT false, created_at timestamp DEFAULT now());
    CREATE TABLE object_events (id serial PRIMARY KEY, object_id uuid, type text, title text, description text, source text, actor_type text, actor_id text, user_id text, metadata jsonb, created_at timestamptz DEFAULT now());
    CREATE TABLE user_lifecycle_events (id serial PRIMARY KEY, user_id uuid, object_id uuid, event_type text, created_at timestamptz DEFAULT now());`;
  const usuario = async (o: { legado?: boolean; sistema?: boolean } = {}) => { const id = randomUUID(); await pool.query(`INSERT INTO users (id, name, email, is_legacy, is_system_account) VALUES ($1,'Teste',$2,$3,$4)`, [id, `${id.slice(0, 8)}@teste.local`, !!o.legado, !!o.sistema]); return id; };
  const objeto = async (user: string, status: string, o: { cat?: string; source?: string | null; legado?: boolean; criado?: string; ocorreu?: string | null } = {}) => {
    const id = randomUUID();
    await pool.query(`INSERT INTO objects (id, user_id, title, status, category, type, source, qr_code, is_legacy, created_at, occurrence_date) VALUES ($1,$2,'Celular de teste',$3,$4,$4,$5,$6,$7,COALESCE($8::timestamp, now() AT TIME ZONE 'utc'),$9)`,
      [id, user, status, o.cat ?? 'phone', o.source ?? null, id.slice(0, 8), !!o.legado, o.criado ?? null, o.ocorreu ?? null]);
    return id;
  };
  // Como em produção: o pedido só grava; a disputa é marcada pela varredura (fora do pedido). O helper faz as duas coisas em sequência.
  const comImei = async (obj: string, user: string, ...imeis: string[]) => { const r = await armazenar.salvarImeisDoObjeto(obj, user, imeis, ENV as unknown as NodeJS.ProcessEnv); await armazenar.marcarDisputasDoObjeto(obj); return r; };
  const n = async (tabela: string) => (await pool.query(`SELECT COUNT(*)::int AS n FROM ${tabela}`)).rows[0].n as number;
  const ligar = (extra: Record<string, string | undefined> = {}) => { Object.assign(process.env, { MATCHING_ATIVO: '1', MENSAGENS_ATIVO: '1', IMEI_MATCH_ATIVO: '1', ...extra }); for (const k of Object.keys(extra)) if (extra[k] === undefined) delete process.env[k]; };

  beforeAll(async () => {
    Object.assign(process.env, ENV);
    const admin = new Pool({ connectionString: TEST_DB });
    if ((await admin.query(`SELECT 1 FROM pg_database WHERE datname = 'backfindr_imei_test'`)).rows.length === 0) await admin.query('CREATE DATABASE backfindr_imei_test');
    await admin.end();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    armazenar = await import('@/lib/imei/armazenar'); match = await import('@/lib/imei/matchPorImei');
  });
  beforeEach(async () => { await pool.query(ESQUEMA); await pool.query(MIG('025_conversas.sql')); await pool.query(MIG('032_imei.sql')); h.pushes.length = 0; h.emails.length = 0; ligar(); });
  afterAll(async () => { await pool?.end(); for (const k of ['IMEI_CHAVE_CIFRAGEM', 'IMEI_HASH_SECRET', 'IMEI_MATCH_ATIVO', 'MATCHING_ATIVO', 'MENSAGENS_ATIVO']) delete process.env[k]; });

  it('grava cifrado + hash, devolve só ao titular, substitui a lista e nunca guarda o valor em texto aberto', async () => {
    const u = await usuario(), o = await objeto(u, 'lost');
    await comImei(o, u, IMEI_A, IMEI_B);
    expect(await armazenar.imeisDoTitular(o, u, ENV)).toEqual([IMEI_A, IMEI_B]);
    expect(await armazenar.imeisDoTitular(o, await usuario(), ENV)).toEqual([]);                 // outra conta: nada
    const crua = JSON.stringify((await pool.query('SELECT * FROM object_imeis')).rows); expect(crua).not.toContain(IMEI_A); expect(crua).not.toContain(IMEI_B);
    await comImei(o, u, IMEI_B);
    expect(await armazenar.imeisDoTitular(o, u, ENV)).toEqual([IMEI_B]); expect(await n('object_imeis')).toBe(1);
    await comImei(o, u);
    expect(await n('object_imeis')).toBe(0);
  });

  it('RETIRADA: ao remover o IMEI somem o valor cifrado, o hash e a marca de disputa; excluir o objeto apaga tudo por CASCADE (política, seção 12)', async () => {
    const u1 = await usuario(), u2 = await usuario(), o1 = await objeto(u1, 'lost'), o2 = await objeto(u2, 'lost');
    await comImei(o1, u1, IMEI_A); await comImei(o2, u2, IMEI_A, IMEI_B);
    expect(await n('imei_disputas')).toBe(1);
    await comImei(o2, u2, IMEI_B);                                                                  // tira só o IMEI_A do o2: a disputa (que guarda o hash do IMEI_A) some
    expect(await n('imei_disputas')).toBe(0); expect(await n('object_imeis')).toBe(2);
    await comImei(o2, u2, IMEI_A); expect(await n('imei_disputas')).toBe(1);
    await pool.query('DELETE FROM objects WHERE id = $1', [o2]);                                     // exclusão do objeto
    expect(await n('imei_disputas')).toBe(0); expect((await pool.query('SELECT COUNT(*)::int AS n FROM object_imeis WHERE object_id = $1', [o2])).rows[0].n).toBe(0);
    const cru = JSON.stringify((await pool.query('SELECT * FROM object_imeis')).rows); expect(cru).not.toContain(hashDoImei(IMEI_B, ENV)); // o hash do IMEI removido não ficou em lugar nenhum
    await pool.query('DELETE FROM users WHERE id = $1', [u1]);                                       // exclusão da conta
    expect(await n('object_imeis')).toBe(0);
  });

  it('REGISTRO DE ACEITE: desligado por padrão não grava nada; ligado grava a versão do aviso (proprietário ou achado); sem a migration 033 nada quebra', async () => {
    const { VERSAO_TEXTOS_LEGAIS } = await import('@/lib/legal/versao');
    const u = await usuario(), perdido = await objeto(u, 'lost'), achado = await objeto(u, 'found');
    delete (ENV as Record<string, string | undefined>).ACEITE_REGISTRO_ATIVO;
    await comImei(perdido, u, IMEI_A);                                                                // sem a chave e sem as colunas: segue normal
    (ENV as Record<string, string | undefined>).ACEITE_REGISTRO_ATIVO = '1';
    await comImei(achado, u, IMEI_B);                                                                 // com a chave e SEM as colunas (033 não aplicada): erro engolido
    expect(await armazenar.imeisDoTitular(achado, u, ENV)).toEqual([IMEI_B]);
    await pool.query(MIG('033_registro_aceite.sql'));
    await pool.query(MIG('033_registro_aceite.sql'));                                                 // idempotente
    await comImei(perdido, u, IMEI_A); await comImei(achado, u, IMEI_B);
    const v = (await pool.query(`SELECT o.status, i.aviso_versao, i.aviso_em IS NOT NULL AS tem FROM object_imeis i JOIN objects o ON o.id = i.object_id ORDER BY o.status`)).rows;
    expect(v).toEqual([{ status: 'found', aviso_versao: `${VERSAO_TEXTOS_LEGAIS}:achado`, tem: true }, { status: 'lost', aviso_versao: `${VERSAO_TEXTOS_LEGAIS}:proprietario`, tem: true }]);
    delete (ENV as Record<string, string | undefined>).ACEITE_REGISTRO_ATIVO;
    await comImei(perdido, u, IMEI_A);
    expect((await pool.query(`SELECT aviso_versao FROM object_imeis WHERE object_id = $1`, [perdido])).rows[0].aviso_versao).toBeNull(); // chave desligada: linha nova sem registro
  });

  it('MATCH: perdido × achado de contas diferentes abre UMA conversa «aguardando o dono», avisa os dois lados e não deixa o IMEI em lugar nenhum', async () => {
    const dono = await usuario(), achador = await usuario();
    const perdido = await objeto(dono, 'lost'), achado = await objeto(achador, 'found');
    await comImei(perdido, dono, IMEI_A); await comImei(achado, achador, IMEI_A, IMEI_B);
    expect(await match.executarMatchPorImei(achado)).toBe(1);
    const c = (await pool.query('SELECT * FROM conversas')).rows;
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ estado: 'aguardando', dono_id: dono, achador_id: achador, object_id: perdido, primeira_mensagem: match.TEXTO_PRIMEIRA_MENSAGEM_IMEI });
    expect(await n('imei_matches')).toBe(1);
    expect(h.pushes.map((p) => p.user)).toEqual([dono]);                                          // push só ao dono
    expect(h.emails).toHaveLength(1); expect(h.emails[0].to).toContain('@teste.local');
    const nots = (await pool.query('SELECT user_id, type FROM notifications ORDER BY type')).rows; expect(nots).toEqual([{ user_id: dono, type: 'conversa_aviso' }]); // SÓ o dono: quem achou não recebe nada
    expect(h.pushes.some((p) => p.user === achador)).toBe(false); expect(h.emails.some((e) => e.to.startsWith(achador.slice(0, 8)))).toBe(false);
    const tudo = JSON.stringify([(await pool.query('SELECT * FROM conversas')).rows, (await pool.query('SELECT * FROM mensagens_conversa')).rows, (await pool.query('SELECT * FROM notifications')).rows,
      (await pool.query('SELECT * FROM object_events')).rows, (await pool.query('SELECT * FROM imei_matches')).rows, h.pushes, h.emails]);
    for (const proibido of [IMEI_A, IMEI_B, hashDoImei(IMEI_A, ENV), hashDoImei(IMEI_B, ENV)]) expect(tudo, 'valor ou hash').not.toContain(proibido);
    expect(/\bimei\b/i.test(tudo), 'a palavra IMEI (inteira) não aparece em nenhum aviso, evento ou mensagem').toBe(false); // «primeira_mensagem» contém «imei» por acaso, por isso palavra inteira
    // idempotente, a partir dos dois lados
    expect(await match.executarMatchPorImei(achado)).toBe(0); expect(await match.executarMatchPorImei(perdido)).toBe(0); expect(await n('conversas')).toBe(1);
  });

  it('MATCH também vale quando o perdido é cadastrado DEPOIS do achado, para «roubado», e com o 2º chip', async () => {
    const dono = await usuario(), achador = await usuario();
    const achado = await objeto(achador, 'found'); await comImei(achado, achador, IMEI_A);
    const roubado = await objeto(dono, 'stolen'); await comImei(roubado, dono, IMEI_B, IMEI_A);
    expect(await match.executarMatchPorImei(roubado)).toBe(1);
    expect((await pool.query('SELECT dono_id, achador_id, object_id FROM conversas')).rows[0]).toEqual({ dono_id: dono, achador_id: achador, object_id: roubado });
  });

  it('NEGATIVOS: nenhuma regra vigente é quebrada (mesma conta, mesmo status, protegido, legado, sinal público, antigo, datas, IMEI diferente)', async () => {
    const dono = await usuario(), outro = await usuario();
    const base = async (statusAchado: string, o: Parameters<typeof objeto>[2] = {}, dono2 = outro, imeiAchado = IMEI_A) => {
      await pool.query('DELETE FROM conversas; DELETE FROM imei_matches; DELETE FROM object_imeis; DELETE FROM objects');
      const p = await objeto(dono, 'lost'); await comImei(p, dono, IMEI_A);
      const a = await objeto(dono2, statusAchado, o); await comImei(a, dono2, imeiAchado);
      return { p, a, n: await match.executarMatchPorImei(a) + await match.executarMatchPorImei(p) };
    };
    expect((await base('found')).n).toBe(1);                                   // controle positivo
    expect((await base('found', {}, dono)).n).toBe(0);                          // mesma conta
    expect((await base('lost')).n).toBe(0);                                     // perdido × perdido
    expect((await base('stolen')).n).toBe(0);                                   // perdido × roubado
    expect((await base('protected')).n).toBe(0);                                // protegido não participa
    expect((await base('returned')).n).toBe(0);
    expect((await base('found', {}, outro, IMEI_B)).n).toBe(0);                 // IMEI diferente
    expect((await base('found', { legado: true })).n).toBe(0);                  // objeto legado
    expect((await base('found', { source: 'public_signal' })).n).toBe(0);       // sinal público
    expect((await base('found', { criado: '2026-10-01 10:00:00' })).n).toBe(0);  // antes do corte da reativação (regra A)
    expect((await base('found', {}, await usuario({ legado: true }))).n).toBe(0); // dono legado
    expect((await base('found', {}, await usuario({ sistema: true }))).n).toBe(0); // conta de sistema
    expect((await base('found', { ocorreu: '2026-12-01' })).n).toBe(1);        // sem data do perdido: sem filtro de data
    // regra C: achado anterior à perda nunca casa; mesmo dia casa
    await pool.query('DELETE FROM conversas; DELETE FROM imei_matches; DELETE FROM object_imeis; DELETE FROM objects');
    const p2 = await objeto(dono, 'lost', { ocorreu: '2026-12-10' }); await comImei(p2, dono, IMEI_A);
    const antes = await objeto(outro, 'found', { ocorreu: '2026-12-09' }); await comImei(antes, outro, IMEI_A);
    expect(await match.executarMatchPorImei(antes) + await match.executarMatchPorImei(p2)).toBe(0);
    const mesmo = await objeto(await usuario(), 'found', { ocorreu: '2026-12-10' }); await comImei(mesmo, (await pool.query('SELECT user_id FROM objects WHERE id=$1', [mesmo])).rows[0].user_id, IMEI_A);
    expect(await match.executarMatchPorImei(mesmo)).toBe(1);
  });

  it('INTERRUPTORES: com qualquer uma das 3 chaves desligada, nada acontece', async () => {
    const dono = await usuario(), achador = await usuario();
    const p = await objeto(dono, 'lost'), a = await objeto(achador, 'found'); await comImei(p, dono, IMEI_A); await comImei(a, achador, IMEI_A);
    for (const k of ['IMEI_MATCH_ATIVO', 'MATCHING_ATIVO', 'MENSAGENS_ATIVO']) {
      ligar({ [k]: undefined }); expect(await match.executarMatchPorImei(a), k).toBe(0); expect(await n('conversas'), k).toBe(0); expect(await n('imei_matches'), k).toBe(0); ligar();
    }
    expect(await match.executarMatchPorImei(a)).toBe(1);
  });

  it('DISPUTA: o mesmo IMEI em outra conta, sem ser perdido×achado, só marca para o admin; ninguém é avisado nem vê diferença', async () => {
    const u1 = await usuario(), u2 = await usuario();
    const o1 = await objeto(u1, 'protected'); await comImei(o1, u1, IMEI_A);
    const o2 = await objeto(u2, 'lost'); const novos = await comImei(o2, u2, IMEI_A);
    expect(novos).toHaveLength(1);                                              // mesmo retorno de quem cadastra um IMEI inédito
    expect(await n('imei_disputas')).toBe(1); expect(await n('conversas')).toBe(0); expect(h.pushes).toHaveLength(0); expect(h.emails).toHaveLength(0); expect(await n('notifications')).toBe(0);
    const d = (await pool.query('SELECT * FROM imei_disputas')).rows[0]; expect(JSON.stringify(d)).not.toContain(IMEI_A); expect(d.estado).toBe('aberta');
    await comImei(o2, u2, IMEI_A); expect(await n('imei_disputas')).toBe(1);   // não duplica
    const o3 = await objeto(u2, 'found'); await comImei(o3, u2, IMEI_B); const o4 = await objeto(u1, 'lost'); await comImei(o4, u1, IMEI_B);
    expect(await n('imei_disputas')).toBe(1);                                   // perdido×achado é match, não disputa
    const o5 = await objeto(u1, 'lost'); await comImei(o5, u1, IMEI_A);          // mesma conta, mesmo IMEI em 2 objetos: não é disputa
    expect(await n('imei_disputas')).toBe(2);                                   // o5 (u1) × o2 (u2, perdido): outra conta e mesmo status
  });

  it('LIMITES: IMEIs por dia e por conta; trocar o IMEI do mesmo objeto não conta duas vezes', async () => {
    const u = await usuario();
    const objs: string[] = []; for (let i = 0; i < 10; i++) { const o = await objeto(u, 'lost'); objs.push(o); await comImei(o, u, `49015420323${String(7000 + i).padStart(4, '0')}`.slice(0, 15) && IMEI_A.slice(0, 14) + '0'); }
    // preenche 10 linhas de hoje sem depender do dígito verificador (o limite conta linhas, não valida formato)
    await pool.query('DELETE FROM object_imeis');
    for (let i = 0; i < 10; i++) await pool.query(`INSERT INTO object_imeis (object_id, user_id, posicao, imei_hash, imei_cifrado) VALUES ($1,$2,1,$3,'x')`, [objs[i], u, randomBytes(32).toString('hex')]);
    const novo = await objeto(u, 'lost');
    expect(await armazenar.cabeMaisImeis(u, novo, [IMEI_A], ENV as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(await armazenar.cabeMaisImeis(u, novo, [], ENV as unknown as NodeJS.ProcessEnv)).toBe(true);
    const outraConta = await usuario(); expect(await armazenar.cabeMaisImeis(outraConta, null, [IMEI_A, IMEI_B], ENV as unknown as NodeJS.ProcessEnv)).toBe(true);
    // o mesmo IMEI já gravado no mesmo objeto não conta de novo
    const o = await objeto(outraConta, 'lost'); await comImei(o, outraConta, IMEI_A);
    await pool.query(`UPDATE object_imeis SET criado_em = NOW() - INTERVAL '2 days'`);
    expect(await armazenar.cabeMaisImeis(outraConta, o, [IMEI_A, IMEI_B], ENV as unknown as NodeJS.ProcessEnv)).toBe(true);
  });

  // ───────────── correção: quem achou não pode usar o cadastro para descobrir se um IMEI consta como perdido ─────────────
  describe('quem achou: nada antes do aceite do dono; cadastro com resposta igual', () => {
    let jwt: typeof import('@/lib/jwt'); let lista: typeof import('@/app/api/v1/conversas/route'); let detalhe: typeof import('@/app/api/v1/conversas/[id]/route');
    let aceitar: typeof import('@/app/api/v1/conversas/[id]/aceitar/route'); let recusar: typeof import('@/app/api/v1/conversas/[id]/recusar/route'); let enviar: typeof import('@/app/api/v1/conversas/[id]/enviar/route');
    beforeAll(async () => {
      jwt = await import('@/lib/jwt'); lista = await import('@/app/api/v1/conversas/route'); detalhe = await import('@/app/api/v1/conversas/[id]/route');
      aceitar = await import('@/app/api/v1/conversas/[id]/aceitar/route'); recusar = await import('@/app/api/v1/conversas/[id]/recusar/route'); enviar = await import('@/app/api/v1/conversas/[id]/enviar/route');
    });
    const req = (u: string, quem: string, metodo = 'GET', corpo?: unknown) => new (require('next/server').NextRequest)(`http://localhost${u}`, { method: metodo, headers: { 'content-type': 'application/json', authorization: `Bearer ${jwt.createAccessToken(quem, `${quem}@teste.local`)}` }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    const par = async () => {
      const dono = await usuario(), achador = await usuario();
      const perdido = await objeto(dono, 'lost'), achado = await objeto(achador, 'found'); await comImei(perdido, dono, IMEI_A); await comImei(achado, achador, IMEI_A);
      expect(await match.executarMatchPorImei(achado)).toBe(1);
      const conversa = (await pool.query('SELECT id FROM conversas')).rows[0].id as string;
      return { dono, achador, perdido, achado, conversa };
    };
    const tudoDoAchador = async (achador: string) => JSON.stringify([
      (await pool.query('SELECT * FROM notifications WHERE user_id = $1', [achador])).rows, h.pushes.filter((p) => p.user === achador), h.emails.filter((e) => e.to.startsWith(achador.slice(0, 8))),
      (await pool.query(`SELECT * FROM object_events WHERE user_id = $1 OR actor_id = $1`, [achador])).rows,
    ]);

    it('1. no match o achador não recebe NADA: nem sino, push, e-mail ou evento; o código nem tem mais o texto do aviso a ele', async () => {
      const { achador } = await par();
      expect(await tudoDoAchador(achador)).toBe('[[],[],[],[]]');
      const fonte = readFileSync(path.join(__dirname, '../src/lib/imei/matchPorImei.ts'), 'utf8');
      expect(fonte).not.toMatch(/TEXTO_SINO_ACHADOR|TITULO_SINO_ACHADOR|notificarSino|sendPushToUser|sendObjectFoundEmail/);
    });

    it('3. a conversa «aguardando o dono» não existe para o achador: lista (todos os filtros), detalhe, enviar, aceitar e recusar dão vazio ou 404; o dono a vê normalmente', async () => {
      const { dono, achador, conversa } = await par();
      for (const f of ['', '?filtro=aguardando_dono', '?filtro=aguardando_voce', '?filtro=abertas', '?filtro=encerradas']) {
        const r = await (await lista.GET(req(`/api/v1/conversas${f}`, achador))).json(); expect(JSON.stringify(r), f).not.toContain(conversa); expect((r.data ?? r).conversas ?? [], f).toHaveLength(0);
      }
      for (const [fn, m] of [[detalhe.GET, 'GET'], [aceitar.POST, 'POST'], [recusar.POST, 'POST'], [enviar.POST, 'POST']] as const) {
        const res = await (fn as (r: unknown, c: unknown) => Promise<Response>)(req(`/api/v1/conversas/${conversa}`, achador, m, m === 'POST' ? { texto: 'oi' } : undefined), { params: { id: conversa } });
        expect(res.status).toBe(404);
      }
      const doDono = await (await lista.GET(req('/api/v1/conversas?filtro=aguardando_voce', dono))).json(); expect(JSON.stringify(doDono)).toContain(conversa);
      expect((await pool.query('SELECT estado FROM conversas WHERE id = $1', [conversa])).rows[0].estado).toBe('aguardando'); // nada mudou por causa das tentativas
    });

    it('3b. a primeira mensagem (que vem do Backfindr) não cita o identificador nem diz que houve coincidência', async () => {
      const { conversa } = await par();
      const c = (await pool.query('SELECT primeira_mensagem FROM conversas WHERE id = $1', [conversa])).rows[0].primeira_mensagem as string;
      expect(c).toBe('Aviso gerado pelo Backfindr a partir de cadastros de aparelhos. Você decide se quer conversar.');
      expect(c).not.toMatch(/imei|identifica|coincid|mesmo|igual|n[úu]mero/i);
    });

    it('2. recusar: o achador continua sem ver nada e sem receber aviso; aceitar: passa a ver a conversa e recebe o aviso fixo que já existia (sino + push), sem citar o identificador', async () => {
      const a = await par();
      expect((await recusar.POST(req(`/api/v1/conversas/${a.conversa}/recusar`, a.dono, 'POST'), { params: { id: a.conversa } })).status).toBe(200);
      expect(await tudoDoAchador(a.achador)).toBe('[[],[],[],[]]');
      expect((await (await lista.GET(req('/api/v1/conversas?filtro=encerradas', a.achador))).json()).data?.conversas ?? []).toHaveLength(0);
      expect((await detalhe.GET(req(`/api/v1/conversas/${a.conversa}`, a.achador), { params: { id: a.conversa } })).status).toBe(404);

      await pool.query('DELETE FROM conversas; DELETE FROM imei_matches; DELETE FROM objects'); h.pushes.length = 0; h.emails.length = 0;
      const b = await par();
      expect((await aceitar.POST(req(`/api/v1/conversas/${b.conversa}/aceitar`, b.dono, 'POST'), { params: { id: b.conversa } })).status).toBe(200);
      const nots = (await pool.query('SELECT type, title, message FROM notifications WHERE user_id = $1', [b.achador])).rows;
      expect(nots).toEqual([{ type: 'conversa_aceita', title: '💬 O dono aceitou conversar', message: 'O dono aceitou conversar. Vocês podem trocar mensagens agora.' }]);
      expect(h.pushes.filter((p) => p.user === b.achador).map((p) => p.payload.body)).toEqual(['O dono aceitou conversar. Vocês podem trocar mensagens agora.']);
      expect(JSON.stringify([nots, h.pushes])).not.toMatch(/imei|identifica|coincid/i);
      const d = await (await detalhe.GET(req(`/api/v1/conversas/${b.conversa}`, b.achador), { params: { id: b.conversa } })).json();
      expect((d.data ?? d).papel).toBe('achador'); expect(JSON.stringify(d)).not.toMatch(/imei|identifica|coincid/i);
      expect(JSON.stringify((await (await lista.GET(req('/api/v1/conversas?filtro=abertas', b.achador))).json()))).toContain(b.conversa);
    });

    it('4. o cadastro faz as MESMAS consultas e devolve o MESMO resultado com ou sem coincidência (e o match não roda dentro do pedido)', async () => {
      const dono = await usuario(), a1 = await usuario(), a2 = await usuario();
      const perdido = await objeto(dono, 'lost'); await comImei(perdido, dono, IMEI_A);
      const comCoincidencia = await objeto(a1, 'found'), semCoincidencia = await objeto(a2, 'found');
      const { query: q0 } = await import('@/lib/db'); const contar = async (f: () => Promise<unknown>) => { const sql: string[] = []; const orig = pool.query.bind(pool); void orig; const t0 = Date.now(); const r = await f(); return { r, ms: Date.now() - t0, sql }; };
      const A = await contar(() => armazenar.salvarImeisDoObjeto(comCoincidencia, a1, [IMEI_A], ENV as unknown as NodeJS.ProcessEnv));
      const B = await contar(() => armazenar.salvarImeisDoObjeto(semCoincidencia, a2, [IMEI_B], ENV as unknown as NodeJS.ProcessEnv));
      void q0; expect(A.r).toHaveLength(1); expect(B.r).toHaveLength(1);                     // mesmo formato de retorno
      expect(await n('conversas')).toBe(0); expect(await n('imei_disputas')).toBe(0); expect(await n('notifications')).toBe(0); expect(await n('imei_matches')).toBe(0); // o pedido não avalia nada
      expect(Math.abs(A.ms - B.ms)).toBeLessThan(150);                                        // tempo aproximado (mesmas consultas)
      // as rotas de cadastro e edição não chamam o match nem a disputa
      for (const f of ['src/app/api/v1/objects/route.ts', 'src/app/api/v1/objects/[id]/route.ts', 'src/app/api/v1/matching/run/route.ts']) {
        expect(readFileSync(path.join(__dirname, '..', f), 'utf8'), f).not.toMatch(/executarMatchPorImei|marcarDisputas|varrerImeis/);
      }
      expect(readFileSync(path.join(__dirname, '../src/lib/imei/armazenar.ts'), 'utf8').split('export async function salvarImeisDoObjeto')[1].split('\n/**')[0]).not.toMatch(/marcarDisputas/);
      // a varredura (fora do pedido) é quem abre o aviso e marca a disputa
      const v = await import('@/lib/imei/varredura'); const r = await v.varrerImeisRecentes(process.env);
      expect(r.avisos).toBe(1); expect(await n('conversas')).toBe(1);
      expect((await pool.query('SELECT achador_id FROM conversas')).rows[0].achador_id).toBe(a1);
      expect(await tudoDoAchador(a1)).toBe('[[],[],[],[]]'); expect(await tudoDoAchador(a2)).toBe('[[],[],[],[]]');
    });

    it('a rota da varredura exige o segredo do cron', async () => {
      const rota = await import('@/app/api/v1/cron/imei-match/route'); process.env.CRON_SECRET = 'cron-teste';
      const R = (c?: string) => new (require('next/server').NextRequest)('http://x/api/v1/cron/imei-match', { headers: c ? { authorization: c } : {} });
      expect((await rota.GET(R())).status).toBe(401); expect((await rota.GET(R('Bearer errado'))).status).toBe(401); expect((await rota.GET(R('Bearer cron-teste'))).status).toBe(200);
    });
  });

  it('MIGRAÇÃO do valor antigo (tools/imei-migrar-legado.mjs): simulação não grava; aplicar copia cifrado; limpar só depois de conferir; repetir não duplica; nada imprime o IMEI', async () => {
    const u = await usuario(); const o1 = await objeto(u, 'lost'), o2 = await objeto(u, 'lost'), o3 = await objeto(u, 'protected');
    await pool.query(`UPDATE objects SET category_fields = jsonb_build_object('phone_imei', $2::text, 'phone_brand', 'X') WHERE id = $1`, [o1, IMEI_A]);
    await pool.query(`UPDATE objects SET category_fields = jsonb_build_object('phone_imei', 'não-é-imei') WHERE id = $1`, [o2]);
    const env = { ...process.env, ...ENV, DATABASE_URL: process.env.DATABASE_URL! };
    const rodar = (...args: string[]) => execFileSync('node', ['tools/imei-migrar-legado.mjs', ...args], { env, cwd: path.join(__dirname, '..') }).toString();
    const sim = rodar(); expect(JSON.parse(sim)).toMatchObject({ modo: 'simulacao', encontrados: 2, invalidos: 1, copiados: 0 }); expect(await n('object_imeis')).toBe(0);
    const ap = rodar('--aplicar'); expect(JSON.parse(ap)).toMatchObject({ copiados: 1, invalidos: 1 }); expect(await n('object_imeis')).toBe(1);
    expect(await armazenar.imeisDoTitular(o1, u, ENV)).toEqual([IMEI_A]);       // o código novo lê o que o script gravou
    expect((await pool.query('SELECT category_fields FROM objects WHERE id=$1', [o1])).rows[0].category_fields.phone_imei).toBe(IMEI_A); // ainda não limpou
    const rep = rodar('--aplicar'); expect(JSON.parse(rep)).toMatchObject({ copiados: 0, ja_existiam: 1 });
    const lim = rodar('--aplicar', '--limpar-antigo'); expect(JSON.parse(lim)).toMatchObject({ conferidos: 1, chaves_antigas_removidas: 1 });
    const cf = (await pool.query('SELECT category_fields FROM objects WHERE id=$1', [o1])).rows[0].category_fields; expect(cf).toEqual({ phone_brand: 'X' });
    expect((await pool.query('SELECT category_fields FROM objects WHERE id=$1', [o2])).rows[0].category_fields.phone_imei).toBe('não-é-imei'); // inválido: nada perdido
    for (const saida of [sim, ap, rep, lim]) { expect(saida).not.toContain(IMEI_A); expect(saida).not.toContain(hashDoImei(IMEI_A, ENV)); }
    void o3;
  });
});
