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
  it('cita as quatro ferramentas e a finalidade de medir', () => {
    for (const t of ['Google Analytics 4', 'Meta Pixel', 'Microsoft Clarity', 'gravação de sessão', 'mapa de calor', 'PostHog']) expect(secao8).toContain(t);
    expect(secao8).toMatch(/medir o uso/);
  });
  it('diz que não vendemos dados pessoais e que o navegador pode bloquear', () => {
    expect(secao8).toContain('Não vendemos dados pessoais.');
    expect(secao8).toMatch(/bloquear ou limitar/);
  });
  it('sem «ceder», sem anunciantes, sem promessa de banner ou de «só depois do aceite»', () => {
    expect(secao8).not.toMatch(/ceder|cess[aã]o|anunciante|banner|aceite|aceitar|consentimento/i);
  });
});
