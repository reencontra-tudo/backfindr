// Consentimento (Entrega B): desligado = comportamento de hoje; ligado = nada de medição sem «aceito». Ambiente node: o armazenamento é simulado.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHAVE_CONSENTIMENTO, gravarEscolha, lerEscolha, medicaoPermitida } from '@/lib/consentimento';

const memoria = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('regra de decisão', () => {
  it('consentimento DESLIGADO: medição sempre permitida (como hoje), qualquer que seja a escolha', () => {
    for (const e of [null, 'aceito', 'recusado'] as const) expect(medicaoPermitida(false, e)).toBe(true);
  });
  it('consentimento LIGADO: só com «aceito»', () => {
    expect(medicaoPermitida(true, null)).toBe(false);
    expect(medicaoPermitida(true, 'recusado')).toBe(false);
    expect(medicaoPermitida(true, 'aceito')).toBe(true);
  });
});

describe('armazenamento da escolha', () => {
  it('sem escolha → null; grava e lê; valor estranho vira null', () => {
    const a = memoria();
    expect(lerEscolha(a)).toBeNull();
    gravarEscolha('aceito', a);
    expect(lerEscolha(a)).toBe('aceito');
    gravarEscolha('recusado', a);
    expect(lerEscolha(a)).toBe('recusado');
    a.setItem(CHAVE_CONSENTIMENTO, 'talvez');
    expect(lerEscolha(a)).toBeNull();
  });
  it('armazenamento que falha não quebra', () => {
    const ruim = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(lerEscolha(ruim)).toBeNull();
    expect(() => gravarEscolha('aceito', ruim)).not.toThrow();
  });
});

describe('guarda: toda ferramenta não essencial passa pela decisão', () => {
  const le = (p: string) => readFileSync(p, 'utf8');
  it('GA4/Meta Pixel, Clarity e PostHog consultam o consentimento', () => {
    expect(le('src/components/TrackingScripts.tsx')).toMatch(/useMedicaoPermitida/);
    expect(le('src/components/TrackingScripts.tsx')).toMatch(/!allowed \|\| !medicaoPermitida/);
    expect(le('src/components/ClarityLoader.tsx')).toMatch(/if \(!medicaoPermitida\)/);
    const ph = le('src/providers/PostHogProvider.tsx');
    expect(ph).toMatch(/if \(!consentimentoAtivo\(\) \|\| lerEscolha\(\) === 'aceito'\) iniciarPostHog\(\);/);
    expect(ph.match(/posthogSdk\.init\(/g)).toHaveLength(1);
    expect(ph.match(/posthogSdk\.capture\(/g)).toHaveLength(1); // o SDK só é chamado dentro do envoltório `posthog`
    expect(le('src/app/layout.tsx')).toMatch(/<ConsentimentoBanner \/>/);
  });
  it('sem a variável o padrão é desligado (nada muda em produção ao fazer merge)', () => {
    expect(le('src/lib/consentimento.ts')).toMatch(/NEXT_PUBLIC_CONSENTIMENTO_ATIVO === '1'/);
  });
  it('o evento do chamado não leva dado pessoal: só categoria, nível, posição do botão e origem', () => {
    const a = le('src/lib/feed/analytics.ts');
    const m = a.match(/furtosRoubosEvents = \{[\s\S]*?\n\};/)![0];
    expect(m).toContain("{ categoria, nivel, posicao, origem: feedOrigin() }");
    expect(m).not.toMatch(/email|nome|telefone|user|titulo/i);
  });
});
