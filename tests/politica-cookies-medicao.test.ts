// A política não pode voltar a dizer que não há cookies de rastreamento enquanto GA4, Meta Pixel, Clarity e PostHog carregam (19/12/2026).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/app/privacy/page.tsx', 'utf8');
const secao8 = src.match(/title: '8\. Cookies',[\s\S]*?content: '([^']*)'/)![1];

describe('política de privacidade, seção 8', () => {
  it('não afirma mais «sem cookies de rastreamento»', () => {
    expect(src).not.toMatch(/Não utilizamos cookies de rastreamento/);
    expect(src).not.toMatch(/Utilizamos apenas cookies essenciais/);
  });
  it('cita as três ferramentas que carregam e a finalidade de medir', () => {
    for (const t of ['Google Analytics 4', 'Microsoft Clarity', 'gravação de sessão', 'mapa de calor', 'PostHog']) expect(secao8).toContain(t);
    expect(secao8).toMatch(/medir o uso/);
  });
  it('não cita o Meta Pixel (não carrega em produção) e deixa o aviso para reincluir', () => {
    expect(secao8).not.toMatch(/Meta Pixel/);
    expect(src).toContain('Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado');
  });
  it('mascaramento descrito confere com o código; áreas sem gravação do Clarity conferem com clarity.ts', () => {
    const ph = readFileSync('src/providers/PostHogProvider.tsx', 'utf8');
    expect(ph).toMatch(/mask_all_text:\s+true/);
    expect(ph).toMatch(/maskAllInputs: true/);
    expect(readFileSync('src/components/ClarityMask.tsx', 'utf8')).toContain('data-clarity-mask="True"');
    const cl = readFileSync('src/lib/clarity.ts', 'utf8');
    for (const r of ['/admin', '/dashboard', '/auth', '/checkout']) expect(cl).toContain(`'${r}'`);
    expect(secao8).toMatch(/PostHog mascara textos e campos de formulário/);
    expect(secao8).toMatch(/Clarity não grava as áreas logadas, administrativas, de login e de pagamento/);
  });
  it('seção 5: ressalva sobre as ferramentas de medição, sem «ceder»', () => {
    const secao5 = src.match(/title: '5\. Compartilhamento de Dados',[\s\S]*?content: '([^']*)'/)![1];
    expect(secao5).toContain('As ferramentas de medição de terceiros descritas na seção 8 recebem dados de navegação para essa finalidade. Não vendemos dados pessoais.');
    expect(secao5).not.toMatch(/ceder|anunciante/i);
  });
  it('diz que não vendemos dados pessoais e que o navegador pode bloquear', () => {
    expect(secao8).toContain('Não vendemos dados pessoais.');
    expect(secao8).toMatch(/bloquear ou limitar/);
  });
  it('sem «ceder», sem anunciantes, sem promessa de banner ou de «só depois do aceite»', () => {
    expect(secao8).not.toMatch(/ceder|cess[aã]o|anunciante|banner|aceite|aceitar|consentimento/i);
  });
});
