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
    expect(secao8).toContain('A gravação de sessões do PostHog está desativada na configuração do projeto.');
    expect(secao8).toContain('é configurado para não iniciar nas áreas logadas do Backfindr (por exemplo, administração, painel do usuário e checkout)');
    // sem afirmar gravação ou captura: a exclusão ainda não foi confirmada no painel do Clarity
    expect(secao8).not.toMatch(/Clarity não grava|não captura/);
  });
  it('seção 5: texto do revisor travado palavra por palavra', () => {
    const secao5 = src.match(/title: '5\. Compartilhamento de Dados',[\s\S]*?content: '([^']*)'/)![1];
    expect(secao5).toBe('Compartilhamos dados pessoais com fornecedores de hospedagem e e-mail para operar o serviço e com os fornecedores das ferramentas Google Analytics 4, Microsoft Clarity e PostHog para as finalidades de análise de uso descritas na seção 8. O Microsoft Clarity realiza gravação de sessões de navegação. Também podemos compartilhar dados para cumprir obrigações legais ou ordens judiciais e, quando a base legal aplicável for o consentimento, mediante sua obtenção. Não vendemos dados pessoais.');
    for (const t of ['Google Analytics 4', 'Microsoft Clarity', 'PostHog', 'gravação de sessões', 'Não vendemos dados pessoais.']) expect(secao5).toContain(t);
    expect(secao5).not.toMatch(/ceder|anunciante|Meta Pixel/i);
  });
  it('diz que não vendemos dados pessoais e que o navegador pode bloquear', () => {
    expect(secao8).toContain('Não vendemos dados pessoais.');
    expect(secao8).toMatch(/bloquear ou limitar/);
  });
  it('sem «ceder», sem anunciantes, sem promessa de banner ou de «só depois do aceite»', () => {
    expect(secao8).not.toMatch(/ceder|cess[aã]o|anunciante|banner|aceite|aceitar|consentimento/i);
  });

  it('seções 1 e 2 alinhadas às seções 5 e 8: trechos novos travados, sem «anônimos» nem «exclusivamente»', () => {
    const sec = (n: string) => src.match(new RegExp("title: '" + n + "\\. [^']*',[\\s\\S]*?content: '([^']*)'"))![1];
    const s1 = sec('1'); const s2 = sec('2');
    expect(s1).toContain('dados de uso e de navegação (como páginas visitadas, tipo de aparelho e interações) para medir e melhorar o serviço');
    expect(s2).toContain('Seus dados são usados para: autenticar sua conta, operar o sistema de QR Codes e matching, enviar notificações sobre seus objetos, mediar comunicações com outros usuários e medir o uso do serviço (seção 8).');
    expect(s2).toContain('Nunca vendemos seus dados a terceiros.');
    expect(s2).toMatch(/Google OAuth/);
    for (const t of [s1, s2]) expect(t).not.toMatch(/an[ôo]nimos|exclusivamente/i);
    expect(src.match(/A REVISAR por quem responde pela política \(19\/12\/2026\): esta seção foi alinhada/g)).toHaveLength(2);
  });
});
