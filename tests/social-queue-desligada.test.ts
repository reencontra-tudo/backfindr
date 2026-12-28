// SOCIAL-01 (28/12/2026): fila de postagem social desligada por uma constante fixa. Sem banco: o acesso ao banco é um espião.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

const ler = (f: string) => readFileSync(path.join(__dirname, '..', f), 'utf8');

const OBJ = { id: 'obj-1', title: 'Chaves', status: 'lost', category: 'keys', qr_code: 'ABCD1234' };

/** Carrega socialPost.ts com a constante e o banco simulados. `settings` = respostas de social_settings; `pendentes` = linhas da fila. */
async function carregar(ativa: boolean, settings: Record<string, string> = {}, pendentes: unknown[] = []) {
  vi.resetModules();
  const query = vi.fn(async (sql: string, params?: unknown[]) => {
    if (/FROM social_settings/.test(sql)) {
      const v = settings[String(params?.[0])];
      return { rows: v === undefined ? [] : [{ value: v }] };
    }
    if (/FROM social_posts sp/.test(sql)) return { rows: pendentes };
    return { rows: [] };
  });
  vi.doMock('@/lib/db', () => ({ query }));
  vi.doMock('@/lib/socialQueueConfig', () => ({ SOCIAL_QUEUE_ATIVA: ativa }));
  const mod = await import('@/lib/socialPost');
  return { ...mod, query };
}

afterEach(() => { vi.doUnmock('@/lib/db'); vi.doUnmock('@/lib/socialQueueConfig'); vi.restoreAllMocks(); });

describe('SOCIAL-01: fila social DESLIGADA (o que vai para produção)', () => {
  it('a constante entregue é false, fixa e sem dependência (nada de banco nem variável de ambiente)', () => {
    const t = ler('src/lib/socialQueueConfig.ts');
    expect(t).toMatch(/export const SOCIAL_QUEUE_ATIVA: boolean = false;/);
    expect(t).not.toMatch(/^\s*import\s/m);
    expect(t).not.toMatch(/process\.env\.[A-Z_]+/);   // só o comentário cita «variável de ambiente»; nenhum uso de process.env
  });

  it('enqueueSocialPosts retorna sem nenhuma consulta ao banco (nem com configurações «true»)', async () => {
    const { enqueueSocialPosts, query } = await carregar(false, { auto_post_enabled: 'true', telegram_enabled: 'true', whatsapp_enabled: 'true' });
    await expect(enqueueSocialPosts(OBJ)).resolves.toBeUndefined();
    expect(query).not.toHaveBeenCalled();
  });

  it('processSocialQueue devolve { processed: 0, errors: 0 } sem nenhuma consulta ao banco', async () => {
    const { processSocialQueue, query } = await carregar(false, {}, [{ id: 'p1', retry_count: 0 }]);
    await expect(processSocialQueue()).resolves.toEqual({ processed: 0, errors: 0 });
    expect(query).not.toHaveBeenCalled();
  });

  it('o menu do admin e o painel de marketing só mostram o link /admin/social-posts quando a constante está ligada', () => {
    for (const f of ['src/app/admin/layout.tsx', 'src/app/admin/marketing/page.tsx']) {
      const t = ler(f);
      expect(t, f).toContain("import { SOCIAL_QUEUE_ATIVA } from '@/lib/socialQueueConfig'");
      const i = t.indexOf("'/admin/social-posts'");
      expect(i, f).toBeGreaterThan(-1);
      expect(t.slice(Math.max(0, i - 260), i), f).toContain('SOCIAL_QUEUE_ATIVA ? [');   // o item está dentro do condicional
      expect(t.match(/\/admin\/social-posts/g)!.length, f).toBe(1);                       // e não há outro link solto
    }
  });

  it('nenhum outro arquivo de interface (src/app, src/components) aponta para /admin/social-posts', () => {
    const { execSync } = require('child_process');
    const achados = execSync(`grep -rln "admin/social-posts" src --include=*.tsx --include=*.ts || true`, { cwd: path.join(__dirname, '..') }).toString().trim().split('\n').filter(Boolean).sort();
    expect(achados).toEqual(['src/app/admin/layout.tsx', 'src/app/admin/marketing/page.tsx']);
  });

  it('o código NÃO foi apagado: página, rotas, migração e funções continuam no repositório', () => {
    for (const f of ['src/app/admin/social-posts/page.tsx', 'src/app/api/v1/admin/social/posts/route.ts', 'src/app/api/v1/admin/social/settings/route.ts',
      'src/app/api/v1/admin/social/migrate/route.ts', 'src/app/api/v1/cron/social-posts/route.ts']) expect(existsSync(path.join(__dirname, '..', f)), f).toBe(true);
    const t = ler('src/lib/socialPost.ts');
    for (const s of ['export async function enqueueSocialPosts', 'export async function processSocialQueue', 'export function buildPostText', 'INSERT INTO social_posts', 'FROM social_posts sp']) expect(t).toContain(s);
  });
});

describe('SOCIAL-01: fila LIGADA (simulada no teste) = comportamento de antes', () => {
  it('enqueueSocialPosts consulta as configurações e enfileira um post por canal ativo', async () => {
    const { enqueueSocialPosts, query } = await carregar(true, { auto_post_enabled: 'true', telegram_enabled: 'true', whatsapp_enabled: 'true' });
    await enqueueSocialPosts(OBJ);
    const inserts = query.mock.calls.filter(([sql]) => /INSERT INTO social_posts/.test(String(sql)));
    expect(inserts.map((c) => (c[1] as unknown[])[1])).toEqual(['telegram', 'whatsapp_link']);
    expect((inserts[0][1] as unknown[])[0]).toBe('obj-1');
  });

  it('com auto_post_enabled diferente de «true», consulta o banco mas não enfileira; objeto protegido nem consulta', async () => {
    let r = await carregar(true, { auto_post_enabled: 'false', telegram_enabled: 'true' });
    await r.enqueueSocialPosts(OBJ);
    expect(r.query).toHaveBeenCalled();
    expect(r.query.mock.calls.some(([sql]) => /INSERT INTO social_posts/.test(String(sql)))).toBe(false);
    r = await carregar(true, { auto_post_enabled: 'true', telegram_enabled: 'true' });
    await r.enqueueSocialPosts({ ...OBJ, status: 'protected' });
    expect(r.query).not.toHaveBeenCalled();
  });

  it('processSocialQueue consulta a fila pendente e, sem pendências, devolve zeros', async () => {
    const { processSocialQueue, query } = await carregar(true, {}, []);
    await expect(processSocialQueue()).resolves.toEqual({ processed: 0, errors: 0 });
    expect(query.mock.calls.some(([sql]) => /FROM social_posts sp/.test(String(sql)))).toBe(true);
  });
});
