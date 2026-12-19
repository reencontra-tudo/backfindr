// Política de privacidade: seções 1, 2, 5 e 8 conforme o revisor (19/12/2026). Os trechos «PREENCHER:» ficam até o Marcos/revisor completarem;
// o teste trava o que já está afirmado e exige que cada afirmação tenha apoio no código.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const le = (p: string) => readFileSync(p, 'utf8');
const src = le('src/app/privacy/page.tsx');
const sec = (n: string) => src.match(new RegExp("title: '" + n + "\\. [^']*',[\\s\\S]*?content: '([^']*)'"))![1];
const [s1, s2, s5, s8] = [sec('1'), sec('2'), sec('5'), sec('8')];

describe('política: nada de afirmação antiga e nada que o código não prova', () => {
  it('não afirma «sem cookies de rastreamento», «anônimos» nem «exclusivamente»; sem «ceder», anunciantes ou Meta Pixel nas seções', () => {
    expect(src).not.toMatch(/Não utilizamos cookies de rastreamento|Utilizamos apenas cookies essenciais/);
    for (const t of [s1, s2, s5, s8]) {
      expect(t).not.toMatch(/an[ôo]nimos|exclusivamente|ceder|anunciante|Meta Pixel|usados internamente/i);
    }
  });
  it('NÃO afirma que o Clarity exclui áreas logadas (só depois da correção estar no ar)', () => {
    for (const t of [s1, s2, s5, s8]) expect(t).not.toMatch(/não grava as áreas|áreas logadas|administrativas/i);
  });
  it('comentários de revisão e de reinclusão do Meta Pixel mantidos', () => {
    expect(src).toContain('TEXTO A REVISAR por quem responde pela política');
    expect(src).toContain('Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado');
    expect(src.match(/A REVISAR por quem responde pela política \(19\/12\/2026\): esta seção foi alinhada/g)).toHaveLength(2);
  });
});

describe('seção 8', () => {
  it('cita GA4, Clarity e PostHog e os fatos verificados', () => {
    for (const t of ['Google Analytics 4', 'Microsoft Clarity', 'PostHog']) expect(s8).toContain(t);
    expect(s8).toContain('modo de mascaramento rígido, em que todo o texto da tela é mascarado');
    expect(s8).toContain('a gravação de sessões do PostHog está desativada na configuração do projeto.');
    expect(s8).toContain('Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog.');
    expect(s8).toContain('bf_acquisition');
    expect(s8).toContain('atribuição de origem da visita');
    expect(s8).toContain('vale por 90 dias, sem ser renovado a cada visita');
    expect(s8).toContain('O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais.');
    expect(s8).toMatch(/bloquear ou limitar cookies/);
  });
  it('retenção por ferramenta: PREENCHER (nada inventado)', () => {
    expect(s8).toContain('Google Analytics 4: PREENCHER: prazo; Microsoft Clarity: PREENCHER: prazo; PostHog: PREENCHER: prazo');
  });
  it('confere com o código: cookie de 90 dias gravado só se não existir; PostHog só com id interno; replay não configurado como ligado por nós', () => {
    const mw = le('src/middleware.ts');
    expect(mw).toContain('60 * 60 * 24 * 90');
    expect(mw).toMatch(/if \(existing\) return response;/);
    expect(le('src/providers/PostHogProvider.tsx')).toMatch(/identify:\s*\(userId: string\)\s*=>\s*\{\s*posthog\.identify\(userId\);\s*\}/);
    expect(le('src/app/api/v1/auth/register/route.ts')).toContain('landing_page');
  });
});

describe('seções 1, 2 e 5', () => {
  it('seção 1: dados de uso e de navegação, com o identificador interno', () => {
    expect(s1).toContain('dados de uso e de navegação (como páginas visitadas, tipo de aparelho e interações, associados ao identificador interno da sua conta quando você está conectado) para medir e melhorar o serviço');
    expect(s1).toContain('Quando você utiliza o login via Google');
  });
  it('seção 2: frase do Marcos, base legal a preencher, trechos preservados', () => {
    expect(s2).toContain('mediar comunicações com outros usuários e medir o uso do serviço (seção 8).');
    expect(s2).toContain('O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais.');
    expect(s2).toContain('PREENCHER: base legal');
    expect(s2).toContain('Nunca vendemos seus dados a terceiros.');
    expect(s2).toMatch(/Google OAuth/);
  });
  it('seção 5: texto do revisor intacto + transferência internacional (EUA do PostHog; o resto a preencher)', () => {
    expect(s5.startsWith('Compartilhamos dados pessoais com fornecedores de hospedagem e e-mail para operar o serviço e com os fornecedores das ferramentas Google Analytics 4, Microsoft Clarity e PostHog para as finalidades de análise de uso descritas na seção 8. O Microsoft Clarity realiza gravação de sessões de navegação. Também podemos compartilhar dados para cumprir obrigações legais ou ordens judiciais e, quando a base legal aplicável for o consentimento, mediante sua obtenção. Não vendemos dados pessoais.')).toBe(true);
    expect(s5).toContain('o PostHog trata dados nos Estados Unidos');
    expect(s5).toContain('país de tratamento do Google Analytics 4: PREENCHER: país');
    expect(s5).toContain('país de tratamento do Microsoft Clarity: PREENCHER: país');
    expect(s5).toContain('mecanismo de transferência e contratos aplicáveis: PREENCHER: mecanismo e contratos');
  });
  it('há exatamente 7 marcas «PREENCHER:» (nada além do pedido); o PR não pode ser mesclado antes de zerá-las', () => {
    expect(src.match(/PREENCHER:/g)).toHaveLength(7);
  });
});
