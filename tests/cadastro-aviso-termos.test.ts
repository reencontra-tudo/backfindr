// Cadastro: aceite dos Termos separado da informação sobre a Política (revisor, 19/12/2026).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('aviso do cadastro', () => {
  const src = readFileSync('src/app/auth/register/page.tsx', 'utf8');
  const texto = src.match(/Ao criar sua conta[\s\S]*?<\/p>/)![0]
    .replace(/<Link[^>]*>([^<]*)<\/Link>/g, '$1').replace(/\{' '\}/g, ' ').replace(/<\/?p[^>]*>/g, '').replace(/\s+/g, ' ').replace(/ \./g, '.').trim();
  it('texto exato, com aceite só dos Termos', () => {
    expect(texto).toBe('Ao criar sua conta, você aceita os Termos de Uso. Consulte a Política de Privacidade para entender como tratamos seus dados pessoais e como exercer seus direitos.');
    expect(src).not.toContain('você concorda com os');
  });
  it('links visíveis para /terms e /privacy junto ao botão', () => {
    expect(src).toMatch(/href="\/terms"[^>]*>Termos de Uso<\/Link>/);
    expect(src).toMatch(/href="\/privacy"[^>]*>Política de Privacidade<\/Link>/);
    expect(src.indexOf('Ao criar sua conta')).toBeGreaterThan(src.indexOf('{buttonLabel}'));
  });
});
