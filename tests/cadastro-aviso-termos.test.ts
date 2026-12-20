// Cadastro: aceite dos Termos separado da informação sobre a Política (revisor, 19/12/2026).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { aceiteRegistroAtivo, registrarAceiteCadastro } from '@/lib/legal/registroAceite';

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

describe('registro de aceite (preparado, DESLIGADO por padrão)', () => {
  it('só liga com ACEITE_REGISTRO_ATIVO=1 e, desligado, não toca no banco', async () => {
    expect(aceiteRegistroAtivo({})).toBe(false); expect(aceiteRegistroAtivo({ ACEITE_REGISTRO_ATIVO: 'true' })).toBe(false); expect(aceiteRegistroAtivo({ ACEITE_REGISTRO_ATIVO: '1' })).toBe(true);
    expect(await registrarAceiteCadastro('00000000-0000-0000-0000-000000000000', {})).toBe(false);   // sem a chave: retorna antes de qualquer consulta
  });
  it('o cadastro chama o registro depois de criar o usuário, e a migration 033 é só aditiva e não está aplicada por código', () => {
    const reg = readFileSync('src/app/api/v1/auth/register/route.ts', 'utf8'); expect(reg.indexOf('registrarAceiteCadastro(user.id)')).toBeGreaterThan(reg.indexOf('INSERT INTO users'));
    const m = readFileSync('src/db/migrations/033_registro_aceite.sql', 'utf8').replace(/^--.*$/gm, '');
    expect(m).not.toMatch(/DROP|DELETE|UPDATE|TRUNCATE/i); expect(m).toMatch(/ADD COLUMN IF NOT EXISTS termos_versao/);
  });
});
