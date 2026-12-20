// Funil das páginas /furtos-e-roubos (20/12/2026): QR próprio (sem serviço de terceiros), QR na tela de sucesso, texto verdadeiro do mapa
// e origem do cadastro (middleware first-touch + ref). Caminho completo com banco descartável (TEST_DATABASE_URL).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import pg from 'pg';
import { enderecoEscaneamento, qrPngDataUrl, QR_TEMA_PADRAO } from '@/lib/qr/gerarQr';
import { acrescentarRef, ehNavegacaoDePagina, MATCHER_MIDDLEWARE, refValido } from '@/lib/origemCadastro';
import { textoVisibilidade } from '@/lib/textoVisibilidade';
import { CTA_DESTINO } from '@/components/furtos-roubos/cta';
import { middleware } from '@/middleware';

vi.hoisted(() => { process.env.SECRET_KEY = 'chave-de-teste-descartavel-0123456789abcdef'; });
const APP = 'https://backfindr.com';
const src = (f: string) => readFileSync(f, 'utf8');
function decodifica(dataUrl: string): string | null {
  const png = PNG.sync.read(Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: 'attemptBoth' })?.data ?? null;
}
function paraPretoEBranco(dataUrl: string, fg: string): string {
  const png = PNG.sync.read(Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  for (let i = 0; i < png.data.length; i += 4) {
    const cor = [...png.data.slice(i, i + 3)].map((v) => v.toString(16).padStart(2, '0')).join('');
    const v = cor === fg ? 0 : 255; png.data[i] = png.data[i + 1] = png.data[i + 2] = v; png.data[i + 3] = 255;
  }
  return 'data:image/png;base64,' + PNG.sync.write(png).toString('base64');
}
function todos(dir: string, acc: string[] = []): string[] {
  for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? todos(p, acc) : /\.(ts|tsx)$/.test(n) && acc.push(p); }
  return acc;
}

describe('QR próprio: decodifica exatamente para o endereço de escaneamento de antes', () => {
  const temas = { escuro: QR_TEMA_PADRAO, claro: { fg: '0f172a', bg: 'ffffff' }, teal: { fg: 'ffffff', bg: '14b8a6' }, cartaz: { fg: '0d1117', bg: 'ffffff' } };
  for (const [nome, t] of Object.entries(temas)) {
    for (const tamanho of [320, 480, 600]) {
      it(`tema ${nome}, ${tamanho}px`, async () => {
        const end = enderecoEscaneamento(APP, 'ABCD1234');
        expect(end).toBe('https://backfindr.com/scan/ABCD1234');   // o mesmo endereço que a tela e o cartaz já usavam
        const png = await qrPngDataUrl(end, { tamanho, ...t });
        // o tema «teal» (branco sobre teal) tem pouco contraste e o leitor de teste não o lê direto (já era a cor oferecida antes): confere as CORES e lê o desenho em preto e branco
        expect(decodifica(nome === 'teal' ? paraPretoEBranco(png, t.fg) : png)).toBe(end);
        const px = PNG.sync.read(Buffer.from(png.replace(/^data:image\/png;base64,/, ''), 'base64'));
        const cores = new Set<string>(); for (let i = 0; i < px.data.length; i += 4) cores.add([...px.data.slice(i, i + 3)].map((v) => v.toString(16).padStart(2, '0')).join(''));
        expect([...cores].sort()).toEqual([t.fg, t.bg].sort());   // só as duas cores pedidas, como antes
      });
    }
  }
  it('o QR do cartaz (160×2 px, margem padrão) também decodifica; endereço com barra final em APP_URL não duplica barra', async () => {
    expect(enderecoEscaneamento(`${APP}/`, 'X1')).toBe(`${APP}/scan/X1`);
    expect(decodifica(await qrPngDataUrl(`${APP}/scan/ZZ99`, { tamanho: 320, fg: '0d1117', bg: 'ffffff' }))).toBe(`${APP}/scan/ZZ99`);
  });
  it('falha de forma visível: texto vazio ou cor inválida geram erro (nunca imagem em branco)', async () => {
    await expect(qrPngDataUrl('', { tamanho: 100, fg: '000000', bg: 'ffffff' })).rejects.toThrow();
    await expect(qrPngDataUrl('x', { tamanho: 100, fg: 'zzzzzz', bg: 'ffffff' })).rejects.toThrow();
    await expect(qrPngDataUrl('x', { tamanho: 100, fg: '000000', bg: 'red;' })).rejects.toThrow();
  });
  it('nenhuma chamada a serviço de QR de terceiros em src (só o comentário que explica a troca)', () => {
    const achados = todos('src').filter((f) => /qrserver\.com\/v1|create-qr-code/.test(src(f)));
    expect(achados).toEqual([]);
    expect(src('src/lib/qr/gerarQr.ts')).not.toMatch(/https?:\/\/api\.qrserver/);
  });
  it('o cartaz usa o QR próprio e, se a geração falhar, o erro sobe (log + resposta 500 clara), sem cartaz sem QR em silêncio', () => {
    const p = src('src/app/api/v1/objects/[id]/poster/route.tsx');
    expect(p).toContain("qrPngDataUrl(pd.qrUrl");
    expect(p).toMatch(/throw new Error\('Não foi possível gerar o QR Code do cartaz\.'\)/);
    expect(p).not.toMatch(/toDataUrl\(qrApiUrl\)/);
  });
  it('a tela de detalhes usa o QR próprio na imagem, no download e na etiqueta impressa, com o mesmo endereço (scanUrl)', () => {
    const d = src('src/app/dashboard/objects/[id]/page.tsx');
    expect(d).toContain('const scanUrl = enderecoEscaneamento(APP_URL, code);');
    expect((d.match(/qrPngDataUrl\(scanUrl/g) ?? []).length).toBe(2);   // imagem da tela + impressão
    expect(d).not.toContain('qrserver');
  });
});

describe('tela de sucesso: QR, botão «Baixar QR Code» e texto verdadeiro do mapa', () => {
  const s = src('src/app/dashboard/objects/[id]/sucesso/page.tsx');
  it('mostra o QR e o botão antes dos botões de cartaz, para qualquer status (o bloco não depende do status)', () => {
    expect(s.indexOf('<QrCodeImagem')).toBeGreaterThan(0);
    expect(s.indexOf('<QrCodeImagem')).toBeLessThan(s.indexOf('Baixar cartaz'));
    expect(s.slice(s.lastIndexOf('{code && (', s.indexOf('<QrCodeImagem')), s.indexOf('<QrCodeImagem'))).not.toMatch(/status/);
    const c = src('src/components/QrCodeImagem.tsx');
    expect(c).toContain('Baixar QR Code'); expect(c).toContain('backfindr-qr-${code}.png'); expect(c).toContain('QR_TEMA_PADRAO'); expect(c).toContain('enderecoEscaneamento(APP_URL, code)');
  });
  it('o endereço do QR da tela de sucesso é o mesmo da tela de detalhes (mesmo código, mesmo tema)', async () => {
    expect(s).toContain("code={obj.unique_code || obj.qr_code || ''}");
    const end = enderecoEscaneamento(APP, 'K7P2Q9');
    expect(decodifica(await qrPngDataUrl(end, { tamanho: 480, ...QR_TEMA_PADRAO }))).toBe(end);
  });
  it('protected: sem promessa de mapa; lost/found/stolen: só «pode aparecer» com condição', () => {
    const p = textoVisibilidade('protected');
    expect(p.titulo).toBe('Seu registro fica protegido');
    expect(p.texto).toBe('Ele só aparece nas páginas públicas (mapa e lista) se você marcá-lo como perdido, achado ou roubado.');
    for (const st of ['lost', 'found', 'stolen']) expect(textoVisibilidade(st).texto).toMatch(/pode aparecer .* quando está público e tem local informado/);
    expect(s).not.toMatch(/Veja no mapa público|já está visível para toda a rede|visível para toda a rede/);
  });
  it('o código prova a regra do texto: mapa, lista pública e Feed só mostram lost, found e stolen', () => {
    for (const f of ['src/app/api/v1/objects/map/route.ts', 'src/app/api/v1/objects/public/route.ts', 'src/lib/feed/query.ts']) {
      expect(src(f)).toContain("status IN ('lost', 'found', 'stolen')");
      expect(src(f)).not.toMatch(/status IN \([^)]*protected/);
    }
    expect(src('src/app/api/v1/objects/map/route.ts')).toMatch(/is_public = true[\s\S]*latitude IS NOT NULL/);   // «público e com local informado»
  });
  it('o cartão de atividade não diz «Disponível no mapa público» para objeto protegido', () => {
    const a = src('src/components/object-detail/ActivityCenterCard.tsx');
    expect(a).toMatch(/object\.status === 'protected'[\s\S]{0,300}Registro protegido criado/);
  });
});

describe('origem do cadastro: regras puras', () => {
  it('refValido: mesma validação do analytics (letras/números curtos), em minúsculas; resto descartado', () => {
    expect(refValido('furtos-e-roubos')).toBe('furtos-e-roubos'); expect(refValido('Pinheiros_1')).toBe('pinheiros_1');
    for (const ruim of ['', null, undefined, 'a b', 'x'.repeat(25), '<script>', 'a/b', 'https://x.com', 'a@b.com']) expect(refValido(ruim as never)).toBeNull();
  });
  it('matcher: páginas dentro; manifest, service worker, robots, sitemaps e arquivos fora', () => {
    const re = new RegExp(`^${MATCHER_MIDDLEWARE}$`);
    for (const ok of ['/', '/flow/protect', '/furtos-e-roubos/pinheiros-sao-paulo', '/achados-perdidos/sao-paulo', '/objeto/ABC123', '/scan/ABC123', '/auth/register', '/@maria', '/sitemap-pagina']) expect(re.test(ok), ok).toBe(true);
    for (const fora of ['/manifest.json', '/sw.js', '/robots.txt', '/sitemap.xml', '/sitemap-0.xml', '/workbox-abc123.js', '/favicon.ico', '/icons/a.png', '/api/v1/x', '/_next/static/a.js', '/img_hero.png', '/.well-known/assetlinks.json', '/x.webmanifest', '/arquivo.json'])
      expect(re.test(fora), fora).toBe(false);
    expect(src('src/middleware.ts').match(/matcher: \[\s*'(.*)',\s*\]/)![1].replace(/\\\\/g, '\\')).toBe(MATCHER_MIDDLEWARE);   // o Next exige o texto literal no middleware: tem de ser idêntico ao testado aqui
  });
  it('navegação de página: documento ou troca de página do Next sim; prefetch, arquivos e fetch comum não', () => {
    const h = (o: Record<string, string>) => new Headers(o);
    expect(ehNavegacaoDePagina(h({ 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' }))).toBe(true);
    expect(ehNavegacaoDePagina(h({ rsc: '1' }))).toBe(true);
    expect(ehNavegacaoDePagina(h({ accept: 'text/html,application/xhtml+xml' }))).toBe(true);   // sem Sec-Fetch (navegador antigo)
    expect(ehNavegacaoDePagina(h({ rsc: '1', 'next-router-prefetch': '1' }))).toBe(false);
    expect(ehNavegacaoDePagina(h({ 'sec-fetch-dest': 'manifest' }))).toBe(false);
    expect(ehNavegacaoDePagina(h({ 'sec-fetch-dest': 'empty', 'sec-fetch-mode': 'cors' }))).toBe(false);
    expect(ehNavegacaoDePagina(h({ 'sec-fetch-dest': 'serviceworker' }))).toBe(false);
    expect(ehNavegacaoDePagina(h({}))).toBe(false);
  });
  it('acrescentarRef: só quando o cookie ainda não tem ref; cookie inválido é ignorado', () => {
    expect(JSON.parse(acrescentarRef('{"utm_source":"google","landing_page":"/x"}', 'a')!)).toEqual({ utm_source: 'google', landing_page: '/x', ref: 'a' });
    expect(acrescentarRef('{"ref":"b"}', 'a')).toBeNull(); expect(acrescentarRef('lixo', 'a')).toBeNull(); expect(acrescentarRef('[1]', 'a')).toBeNull();
  });
});

// ── middleware real, com pedidos reais do navegador ─────────────────────────────────────────────────────────
const NAV = { 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate' };
function pede(path: string, headers: Record<string, string> = {}, cookie?: string) {
  const r = new NextRequest(`${APP}${path}`, { headers: { ...headers, ...(cookie ? { cookie: `bf_acquisition=${encodeURIComponent(cookie)}` } : {}) } });
  const res = middleware(r);
  const c = res.cookies.get('bf_acquisition');
  return c ? JSON.parse(decodeURIComponent(c.value)) as Record<string, unknown> : null;
}
describe('middleware: a primeira visita só vem de página', () => {
  it('defeito de 20/12: visita direta sem referer não grava; o /manifest.json e o service worker (referer interno) NÃO gravam landing_page', () => {
    expect(pede('/furtos-e-roubos/pinheiros-sao-paulo', NAV)).toBeNull();
    expect(pede('/manifest.json', { referer: `${APP}/`, 'sec-fetch-dest': 'manifest' })).toBeNull();
    expect(pede('/sw.js', { referer: `${APP}/`, 'sec-fetch-dest': 'serviceworker' })).toBeNull();
    expect(pede('/robots.txt', { referer: `${APP}/` })).toBeNull();
  });
  it('troca de página pelo botão (RSC) com ref: grava a página de ORIGEM (só o caminho) e o ref; não grava o referrer interno nem URL completa', () => {
    const c = pede(CTA_DESTINO, { rsc: '1', referer: `${APP}/furtos-e-roubos/pinheiros-sao-paulo?utm_x=1#a` })!;
    expect(c).toMatchObject({ landing_page: '/furtos-e-roubos/pinheiros-sao-paulo', referrer: null, ref: 'furtos-e-roubos', utm_source: null });
    expect(JSON.stringify(c)).not.toMatch(/https?:|utm_x|#/);
  });
  it('o mesmo, abrindo o link em página nova (documento): vale igual', () => {
    expect(pede(CTA_DESTINO, { ...NAV, referer: `${APP}/furtos-e-roubos/pinheiros-sao-paulo` })).toMatchObject({ landing_page: '/furtos-e-roubos/pinheiros-sao-paulo', ref: 'furtos-e-roubos' });
  });
  it('pré-carregamento do link (prefetch) NÃO grava, mesmo com ref', () => {
    expect(pede(CTA_DESTINO, { rsc: '1', 'next-router-prefetch': '1', referer: `${APP}/furtos-e-roubos/pinheiros-sao-paulo` })).toBeNull();
  });
  it('ref inválido não é guardado; sem sinal nenhum continua sem cookie', () => {
    expect(pede('/flow/protect?ref=%3Cscript%3E', NAV)).toBeNull();
    expect(pede('/flow/protect?ref=' + 'x'.repeat(30), NAV)).toBeNull();
  });
  it('REGRESSÃO da atribuição: utm, referrer e landing_page continuam gravados como antes (/achados-perdidos, /objeto, /)', () => {
    expect(pede('/achados-perdidos/sao-paulo?utm_source=google&utm_medium=cpc&utm_campaign=c1&utm_content=a&utm_term=t', NAV))
      .toEqual({ utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'c1', utm_content: 'a', utm_term: 't', referrer: null, landing_page: '/achados-perdidos/sao-paulo' });
    expect(pede('/objeto/ABC123', { ...NAV, referer: 'https://l.instagram.com/' }))
      .toEqual({ utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null, referrer: 'https://l.instagram.com/', landing_page: '/objeto/ABC123' });
    expect(pede('/', { ...NAV, referer: 'https://www.google.com/' })).toMatchObject({ referrer: 'https://www.google.com/', landing_page: '/' });
    expect(pede('/', NAV)).toBeNull();
  });
  it('quem já tem cookie de outra origem NÃO muda a primeira visita; só ganha o ref, uma vez', () => {
    const antes = JSON.stringify({ utm_source: 'google', referrer: null, landing_page: '/achados-perdidos/x' });
    const c = pede(CTA_DESTINO, { rsc: '1', referer: `${APP}/furtos-e-roubos/pinheiros-sao-paulo` }, antes)!;
    expect(c).toEqual({ utm_source: 'google', referrer: null, landing_page: '/achados-perdidos/x', ref: 'furtos-e-roubos' });
    expect(pede(CTA_DESTINO, { rsc: '1' }, JSON.stringify({ landing_page: '/a', ref: 'primeiro' }))).toBeNull();   // já tem ref: cookie intacto
    expect(pede('/outra', NAV, antes)).toBeNull();
  });
});

// ── Caminho completo com banco descartável ─────────────────────────────────────────────────────────────────
const URL_DB = process.env.TEST_DATABASE_URL;
const SCHEMA = `bffunil_${Math.random().toString(36).slice(2, 8)}`;
const h = vi.hoisted(() => ({ client: null as null | { query: (s: string, p?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }> } }));
vi.mock('@/lib/db', () => ({ query: async (sql: string, params?: unknown[]) => (h.client ? h.client.query(sql, params) : { rows: [], rowCount: 0 }) }));
vi.mock('@/lib/email', () => ({ sendWelcomeEmail: async () => undefined }));
vi.mock('@/lib/sendThrottle', () => ({ consumeSendSlot: async () => true, clientIpFromHeaders: () => '127.0.0.1' }));
vi.spyOn(console, 'error').mockImplementation(() => {});

describe.skipIf(!URL_DB)('caminho completo: página piloto → botão → /flow/protect → cadastro → objeto → tela de sucesso (banco descartável)', () => {
  let c: pg.Client;
  beforeAll(async () => {
    c = new pg.Client({ connectionString: URL_DB }); await c.connect();
    await c.query(`CREATE SCHEMA ${SCHEMA}`); await c.query(`SET search_path TO ${SCHEMA}`);
    await c.query(`CREATE TABLE users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT, email TEXT UNIQUE, password TEXT, phone TEXT,
      utm_source VARCHAR(255), utm_medium VARCHAR(255), utm_campaign VARCHAR(255), utm_content VARCHAR(255), utm_term VARCHAR(255), referrer TEXT, landing_page TEXT,
      termos_versao TEXT, politica_versao TEXT, termos_aceitos_em TIMESTAMPTZ, created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ)`);
    await c.query(`CREATE TABLE objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID, title TEXT, status TEXT, qr_code TEXT)`);
    h.client = c as never;
  });
  afterAll(async () => { h.client = null; await c.query(`DROP SCHEMA ${SCHEMA} CASCADE`); await c.end(); vi.unstubAllEnvs(); });

  async function cadastra(email: string, cookie: Record<string, unknown> | null) {
    const { POST } = await import('@/app/api/v1/auth/register/route');
    const req = new NextRequest(`${APP}/api/v1/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie: `bf_acquisition=${encodeURIComponent(JSON.stringify(cookie))}` } : {}) }, body: JSON.stringify({ name: 'Teste Descartavel', email, password: 'senha-de-teste-123' }) });
    return POST(req);
  }

  it('o botão das páginas piloto aponta para /flow/protect com ref; o usuário fica com a origem da página piloto e o ref; o aceite dos Termos é gravado', async () => {
    expect(CTA_DESTINO).toBe('/flow/protect?item=celular&ref=furtos-e-roubos');
    vi.stubEnv('ORIGEM_REF_ATIVO', '1'); vi.stubEnv('ACEITE_REGISTRO_ATIVO', '1');
    // 1) visita direta à página piloto (sem referer): nada gravado; 2) clique no botão (troca de página): grava; 3) /manifest.json do navegador: ignorado
    expect(pede('/furtos-e-roubos/pinheiros-sao-paulo', NAV)).toBeNull();
    const cookie = pede(CTA_DESTINO, { rsc: '1', referer: `${APP}/furtos-e-roubos/pinheiros-sao-paulo` })!;
    expect(pede('/manifest.json', { referer: `${APP}/`, 'sec-fetch-dest': 'manifest' }, JSON.stringify(cookie))).toBeNull();
    expect((await cadastra('piloto@exemplo.invalid', cookie)).status).toBe(201);
    const u = (await c.query(`SELECT landing_page, referrer, utm_source, acquisition_ref, termos_versao, politica_versao, termos_aceitos_em FROM users WHERE email = 'piloto@exemplo.invalid'`).catch(() => null));
    expect(u).toBeNull();   // a coluna acquisition_ref ainda NÃO existe (migration 035 não aplicada): o cadastro não pode ter quebrado por isso (conferido abaixo)
    const base = (await c.query(`SELECT landing_page, referrer, termos_versao, politica_versao, termos_aceitos_em FROM users WHERE email = 'piloto@exemplo.invalid'`)).rows[0];
    expect(base).toMatchObject({ landing_page: '/furtos-e-roubos/pinheiros-sao-paulo', referrer: null });
    expect(base.termos_versao).toBeTruthy(); expect(base.termos_aceitos_em).toBeTruthy();
  });

  it('com a migration 035 aplicada e a chave ligada, o ref fica na coluna nova; sem a chave, nada é gravado; ref estranho no cookie é descartado', async () => {
    await c.query(src('src/db/migrations/035_users_acquisition_ref.sql').replace(/^--.*$/gm, ''));
    await c.query(src('src/db/migrations/035_users_acquisition_ref.sql').replace(/^--.*$/gm, ''));   // aplica duas vezes: idempotente
    const cookie = { landing_page: '/furtos-e-roubos/pinheiros-sao-paulo', referrer: null, ref: 'furtos-e-roubos' };
    vi.stubEnv('ORIGEM_REF_ATIVO', '1');
    expect((await cadastra('a@exemplo.invalid', cookie)).status).toBe(201);
    expect((await cadastra('b@exemplo.invalid', { ...cookie, ref: '<script>alert(1)</script>' })).status).toBe(201);
    vi.stubEnv('ORIGEM_REF_ATIVO', '');
    expect((await cadastra('c@exemplo.invalid', cookie)).status).toBe(201);
    const r = Object.fromEntries((await c.query(`SELECT email, acquisition_ref FROM users WHERE email LIKE '_@exemplo.invalid'`)).rows.map((x) => [x.email, x.acquisition_ref]));
    expect(r).toEqual({ 'a@exemplo.invalid': 'furtos-e-roubos', 'b@exemplo.invalid': null, 'c@exemplo.invalid': null });
    await c.query(`ALTER TABLE users DROP COLUMN acquisition_ref`);   // reversão da migration
  });

  it('a atribuição existente segue igual no cadastro (utm, referrer e landing_page do cookie antigo, sem ref)', async () => {
    vi.stubEnv('ORIGEM_REF_ATIVO', '1');
    expect((await cadastra('d@exemplo.invalid', { utm_source: 'google', utm_medium: 'cpc', referrer: 'https://www.google.com/', landing_page: '/achados-perdidos/sao-paulo' })).status).toBe(201);
    const u = (await c.query(`SELECT utm_source, utm_medium, referrer, landing_page FROM users WHERE email = 'd@exemplo.invalid'`)).rows[0];
    expect(u).toEqual({ utm_source: 'google', utm_medium: 'cpc', referrer: 'https://www.google.com/', landing_page: '/achados-perdidos/sao-paulo' });
  });

  it('objeto protegido do usuário: a tela de sucesso mostra QR + botão e o QR decodifica para o endereço do objeto', async () => {
    const uid = (await c.query(`SELECT id FROM users WHERE email = 'd@exemplo.invalid'`)).rows[0].id;
    const o = (await c.query(`INSERT INTO objects (user_id, title, status, qr_code) VALUES ($1, 'iPhone 13 Pro Max', 'protected', 'QRPILOTO1') RETURNING qr_code`, [uid])).rows[0];
    const end = enderecoEscaneamento(APP, o.qr_code as string);   // o mesmo cálculo do componente: `${APP_URL}/scan/${unique_code || qr_code}`
    expect(decodifica(await qrPngDataUrl(end, { tamanho: 480, ...QR_TEMA_PADRAO }))).toBe('https://backfindr.com/scan/QRPILOTO1');
    expect(src('src/app/dashboard/objects/[id]/sucesso/page.tsx')).toContain('<QrCodeImagem');
    expect(textoVisibilidade('protected').texto).not.toMatch(/visível|toda a rede/);
  });
});
