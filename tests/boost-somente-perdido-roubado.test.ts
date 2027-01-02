// Boost só para objetos PERDIDOS e ROUBADOS, com trava no servidor (decisão do Marcos, 20/12/2026).
// Banco e Mercado Pago SIMULADOS: nenhuma cobrança, nenhuma preferência de pagamento real.
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { boostPermitidoParaStatus, MSG_BOOST_STATUS_INVALIDO, CODIGO_BOOST_STATUS_INVALIDO } from '@/lib/boostStatus';
import { VERSAO_AVISO_BOOST } from '@/lib/legal/avisoBoost';
import { MSG_BOOST_FORA_DO_BRASIL } from '@/lib/regiaoBoost';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const OBJETO = '22222222-2222-4222-8222-222222222222';
const st = vi.hoisted(() => ({ calls: [] as { sql: string; params: unknown[] }[], preferencias: [] as unknown[], objeto: {} as Record<string, unknown>, config: 'true', semObjeto: false }));

vi.mock('@/lib/db', () => ({
  query: vi.fn(async (sql: string, params: unknown[] = []) => {
    st.calls.push({ sql, params });
    if (sql.includes('INSERT INTO boost_aceites')) return { rows: [{ id: 'aceite-1' }] };
    if (sql.includes("key = 'payments_enabled'")) return { rows: [{ value: st.config }] };
    if (sql.includes('FROM payment_settings')) return { rows: [] };
    if (sql.includes('INSERT INTO boosts')) return { rows: [{ id: 'boost-1', type: params[2], status: 'active', starts_at: null, expires_at: null }] };
    if (sql.includes('FROM objects')) return { rows: st.semObjeto ? [] : [st.objeto] };
    return { rows: [] };
  }),
}));
vi.mock('@/lib/jwt', () => ({ verifyToken: () => ({ sub: USUARIO }), extractTokenFromHeader: () => 't' }));
vi.mock('mercadopago', () => ({
  MercadoPagoConfig: class { constructor(_: unknown) {} },
  Preference: class { async create(a: { body: unknown }) { st.preferencias.push(a.body); return { id: 'pref-1', init_point: 'https://x', sandbox_init_point: 'https://y' }; } },
}));
vi.spyOn(console, 'error').mockImplementation(() => {});

const post = (url: string, body: unknown) => new NextRequest(`http://localhost${url}`, { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: JSON.stringify(body) });
const objeto = (status: unknown, extra: object = {}) => ({ id: OBJETO, title: 'Celular', ...(status === undefined ? {} : { status }), latitude: null, longitude: null, location: null, ...extra });
const gravouBoost = () => st.calls.some((c) => c.sql.includes('INSERT INTO boosts') || c.sql.includes('UPDATE objects SET is_boosted'));
const gravouAceite = () => st.calls.some((c) => c.sql.includes('boost_aceites'));
const RECUSADOS: [string, unknown][] = [['protected', 'protected'], ['found', 'found'], ['deleted', 'deleted'], ['archived', 'archived'], ['returned', 'returned'], ['status desconhecido', 'qualquer'], ['vazio', ''], ['nulo', null], ['ausente', undefined]];

beforeEach(() => { st.calls = []; st.preferencias = []; st.config = 'true'; st.semObjeto = false; vi.stubEnv('MP_ACCESS_TOKEN', 'APP_USR-simulado'); });
afterEach(() => { vi.unstubAllEnvs(); });

describe('boostPermitidoParaStatus (função única)', () => {
  it('lost e stolen são permitidos', () => { expect(boostPermitidoParaStatus('lost')).toBe(true); expect(boostPermitidoParaStatus('stolen')).toBe(true); });
  it.each([...RECUSADOS, ['LOST (caixa)', 'LOST'], ['espaço', ' lost'], ['número', 1], ['objeto', { status: 'lost' }]] as [string, unknown][])('recusa: %s', (_n, v) => expect(boostPermitidoParaStatus(v)).toBe(false));
  it('a mensagem e o código são os combinados', () => {
    expect(MSG_BOOST_STATUS_INVALIDO).toBe('O Boost só está disponível para objetos perdidos ou roubados.');
    expect(CODIGO_BOOST_STATUS_INVALIDO).toBe('boost_status_invalido');
  });
});

describe('POST /api/v1/boost', () => {
  it.each(RECUSADOS)('recusa objeto com status %s: 403, código estável, sem cobrança, sem linha em boosts, sem preferência', async (_n, status) => {
    st.objeto = objeto(status);
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const type of ['7d', '30d']) {
      for (const config of ['true', 'false']) {   // com pagamento e em modo teste (que gravaria o Boost sem cobrar)
        st.calls = []; st.preferencias = []; st.config = config;
        const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type }));
        expect(r.status).toBe(403);
        const j = await r.json();
        expect(j.codigo).toBe('boost_status_invalido'); expect(j.detail).toBe('O Boost só está disponível para objetos perdidos ou roubados.');
        expect(st.preferencias).toHaveLength(0); expect(gravouBoost()).toBe(false); expect(gravouAceite()).toBe(false);
      }
    }
  });
  it('protegido E achado recusados mesmo com o aceite correto no corpo (o aceite não grava nada)', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1');
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const status of ['protected', 'found']) {
      st.objeto = objeto(status); st.calls = [];
      const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d', aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } }));
      expect(r.status).toBe(403); expect(gravouAceite()).toBe(false); expect(st.preferencias).toHaveLength(0);
    }
  });
  it('lost e stolen continuam como antes: preferência de pagamento (200) e, em modo teste, o Boost gravado', async () => {
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const status of ['lost', 'stolen']) {
      st.objeto = objeto(status); st.calls = []; st.preferencias = []; st.config = 'true';
      const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '30d' }));
      expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1);
      st.calls = []; st.config = 'false';
      const t = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d' }));
      expect(t.status).toBe(200); expect((await t.json()).test_mode).toBe(true); expect(gravouBoost()).toBe(true);
    }
  });
  it('lost e stolen: o caminho do aceite (aceite_boost) segue igual', async () => {
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1');
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const status of ['lost', 'stolen']) {
      st.objeto = objeto(status); st.calls = []; st.preferencias = [];
      const sem = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d' }));
      expect(sem.status).toBe(400); expect((await sem.json()).codigo).toBe('aceite_boost_obrigatorio'); expect(st.preferencias).toHaveLength(0);
      const com = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d', aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } }));
      expect(com.status).toBe(200); expect(st.preferencias).toHaveLength(1); expect(gravouAceite()).toBe(true);
    }
  });
  it('Alerta de Área fora da venda: continua 400 (antes de olhar o objeto), para qualquer status', async () => {
    const { POST } = await import('@/app/api/v1/boost/route');
    for (const status of ['lost', 'protected']) {
      st.objeto = objeto(status); st.calls = [];
      const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: 'alert' }));
      expect(r.status).toBe(400); expect((await r.json()).detail).toMatch(/Alerta de Área não está à venda/); expect(st.preferencias).toHaveLength(0);
    }
  });
  it('ordem das checagens: fora do Brasil vem primeiro (mensagem de sempre), depois o status', async () => {
    const { POST } = await import('@/app/api/v1/boost/route');
    st.objeto = objeto('protected', { latitude: '40.71', longitude: '-74.00' });
    const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d' }));
    expect(r.status).toBe(403); expect((await r.json()).detail).toBe(MSG_BOOST_FORA_DO_BRASIL);
  });
  it('objeto de outro usuário ou inexistente: 404 como antes (a trava não muda a resposta)', async () => {
    st.semObjeto = true;
    const { POST } = await import('@/app/api/v1/boost/route');
    const r = await POST(post('/api/v1/boost', { object_id: OBJETO, type: '7d' }));
    expect(r.status).toBe(404);
  });
});

describe('POST /api/v1/checkout/mercadopago (type=boost)', () => {
  const corpo = (extra: object = {}) => ({ type: 'boost', boost_type: 'boost_30', object_id: OBJETO, ...extra });
  it.each(RECUSADOS)('recusa objeto com status %s: 403, código estável, NÃO cria preferência', async (_n, status) => {
    st.objeto = objeto(status); st.calls = []; st.preferencias = [];
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    const r = await POST(post('/api/v1/checkout/mercadopago', corpo()));
    expect(r.status).toBe(403);
    const j = await r.json();
    expect(j.codigo).toBe('boost_status_invalido'); expect(j.error).toBe('O Boost só está disponível para objetos perdidos ou roubados.');
    expect(st.preferencias).toHaveLength(0); expect(gravouAceite()).toBe(false);
  });
  it('lost e stolen: o checkout segue (200) e o caminho do aceite é o mesmo', async () => {
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    for (const status of ['lost', 'stolen']) {
      st.objeto = objeto(status); st.preferencias = []; st.calls = [];
      const r = await POST(post('/api/v1/checkout/mercadopago', corpo()));
      expect(r.status).toBe(200); expect(st.preferencias).toHaveLength(1);
    }
    vi.stubEnv('BOOST_ACEITE_ATIVO', '1');
    st.objeto = objeto('lost'); st.preferencias = []; st.calls = [];
    const sem = await POST(post('/api/v1/checkout/mercadopago', corpo()));
    expect(sem.status).toBe(400); expect((await sem.json()).codigo).toBe('aceite_boost_obrigatorio'); expect(st.preferencias).toHaveLength(0);
    const com = await POST(post('/api/v1/checkout/mercadopago', corpo({ aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } })));
    expect(com.status).toBe(200); expect(st.preferencias).toHaveLength(1); expect(gravouAceite()).toBe(true);
  });
  it('Alerta de Área fora da venda: segue 400 no checkout', async () => {
    const { POST } = await import('@/app/api/v1/checkout/mercadopago/route');
    st.objeto = objeto('lost');
    const r = await POST(post('/api/v1/checkout/mercadopago', corpo({ boost_type: 'alert_area' })));
    expect(r.status).toBe(400); expect(st.preferencias).toHaveLength(0);
  });
});

describe('o que NÃO muda: webhook de pagamento, Boosts existentes e escopo do PR', () => {
  const ler = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
  it('o webhook não usa a trava nem consulta o status do objeto (Boost já pago é ativado como sempre)', () => {
    const w = ler('src/app/api/v1/webhooks/mercadopago/route.ts');
    expect(w).not.toContain('boostStatus'); expect(w).not.toContain('boostPermitidoParaStatus');
    const ramo = w.slice(w.indexOf('if (paymentType === "boost")'), w.indexOf('return { status: "unknown_type" }'));
    expect(ramo).toContain('SELECT user_id FROM objects WHERE id = $1');   // só o dono é conferido
    expect(ramo).not.toMatch(/objects[^`"']*status|status[^`"']*FROM objects/);
  });
  it('a expiração de Boosts não usa a trava', () => {
    expect(ler('src/lib/boostExpiracao.ts')).not.toContain('boostPermitidoParaStatus');
  });
  it('as telas usam a função única; nenhuma condição solta lost/stolen sobra nas ofertas de Boost', () => {
    for (const a of ['src/app/dashboard/objects/[id]/page.tsx', 'src/app/dashboard/objects/[id]/sucesso/page.tsx']) {
      const t = ler(a);
      expect(t, a).toContain('boostPermitidoParaStatus(obj.status)');
      expect(t, a).not.toMatch(/\(obj\.status === 'lost' \|\| obj\.status === 'stolen'\) && (!?)ocorrenciaForaDoBrasil/);
    }
    expect(ler('src/components/object-detail/ActivityCenterCard.tsx')).toContain('boostPermitidoParaStatus(object.status)');
    expect(ler('src/lib/boostOcorrencias.ts')).toContain('boostPermitidoParaStatus(o.status)');
  });
  it('as telas já mostram a mensagem do servidor em toast (detail ou error), sem quebrar', () => {
    expect(ler('src/app/dashboard/objects/[id]/page.tsx')).toContain("toast.error(data.detail || data.error || 'Erro ao ativar boost.')");
    expect(ler('src/app/dashboard/billing/page.tsx')).toContain("toast.error(data.detail || data.error || 'Erro ao ativar boost')");
  });
  it('o PR não toca em textos de preço, planos, FAQ, assistente, package.json nem locks', () => {
    let nomes: string[] = [];
    try { nomes = execSync('git diff --name-only origin/main', { cwd: join(__dirname, '..') }).toString().split('\n').filter(Boolean); } catch { return; }
    for (const n of nomes) {
      expect(n, n).not.toMatch(/^(package\.json|package-lock\.json|pnpm-lock\.yaml)$/);
      expect(n, n).not.toMatch(/pricing|faq|assistant|boostCopy|avisoBoost|boostPrecos|legal\//i);
    }
  });
});
