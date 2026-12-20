// Política de privacidade completa (19/12/2026): seções 1 a 11, sem pendência marcada, com cada afirmação apoiada no código.
// As dúvidas que dependem do jurídico NÃO aparecem na página: ficam em comentários do código e em docs/privacidade-confirmar-com-juridico.md.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const le = (p: string) => readFileSync(p, 'utf8');
const src = le('src/app/privacy/page.tsx');
const sec = (n: string) => src.match(new RegExp("title: '" + n + "\\. [^']*',[\\s\\S]*?content: '([^']*)'"))![1];
const S: Record<string, string> = Object.fromEntries(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'].map((n) => [n, sec(n)]));

describe('política: nada pendente, nada antigo, nada que o código não prova', () => {
  it('nenhuma marca de preenchimento, nem na página, nem no documento de legítimo interesse', () => {
    expect(src).not.toMatch(/PREENCHER|A PREENCHER|TODO|XXX/);
    expect(le('docs/privacidade-legitimo-interesse.md')).not.toMatch(/PREENCHER/);
    expect(le('docs/privacidade-confirmar-com-juridico.md')).not.toMatch(/PREENCHER/);
  });
  it('as 11 seções existem, na ordem, e o aviso «Confirmar com o jurídico» NÃO aparece no texto público', () => {
    expect(src.match(/title: '\d+\. /g)!.map((x) => x.replace(/\D/g, ''))).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);
    for (const t of Object.values(S)) expect(t).not.toMatch(/jurídico|confirmar com|a confirmar|proposta/i);
  });
  it('não afirma «sem cookies de rastreamento», «anônimos», «exclusivamente», «ceder», anunciantes nem Meta Pixel', () => {
    expect(src).not.toMatch(/Não utilizamos cookies de rastreamento|Utilizamos apenas cookies essenciais/);
    for (const t of Object.values(S)) expect(t).not.toMatch(/an[ôo]nimos|exclusivamente|ceder|anunciante|Meta Pixel|usados internamente/i);
  });
  it('NÃO afirma que o Clarity exclui áreas logadas (só depois da correção estar no ar)', () => {
    for (const t of Object.values(S)) expect(t).not.toMatch(/não grava as áreas|áreas logadas|administrativas/i);
  });
  it('comentários de revisão e de reinclusão do Meta Pixel mantidos', () => {
    expect(src).toContain('TEXTO A REVISAR por quem responde pela política');
    expect(src).toContain('Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado');
    expect(src.match(/A REVISAR por quem responde pela política \(19\/12\/2026\): esta seção foi alinhada/g)).toHaveLength(2);
  });
});

describe('seção 3 (comunicações): verdadeira e compatível com Q-32', () => {
  it('não promete contato protegido nem «chat seguro»; não usa a frase vetada «chat da plataforma»; avisa que o texto digitado é visível e que não há garantia', () => {
    expect(S['3']).not.toMatch(/chat seguro|n[ãa]o s[ãa]o expostos|mediada|protegid|segur[oa]|chat da plataforma/i);
    expect(S['3']).toContain('área de mensagens do Backfindr');
    expect(S['3']).toContain('não mostra o e-mail nem o telefone do outro participante');
    expect(S['3']).toContain('não garante a identidade de quem avisa nem que haverá resposta');
    expect(S['3']).toContain('seção 10');
  });
  it('confere com o código: nenhuma rota de conversas devolve e-mail nem telefone; o texto de sistema manda não enviar contato', () => {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const lista = (d: string): string[] => readdirSync(d).flatMap((n: string) => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? lista(p) : p.endsWith('.ts') ? [p] : []; });
    for (const f of lista('src/app/api/v1/conversas')) expect(le(f), f).not.toMatch(/\bemail\b|\bphone\b|telefone/i);
    expect(le('src/lib/conversas.ts')).toContain('Não envie telefone, e-mail nem endereço.');
  });
  it('os Termos (seção 5) também não prometem contato protegido', () => {
    const termos = le('src/app/terms/page.tsx');
    expect(termos).not.toMatch(/proteger sua privacidade|nunca são expostos publicamente|chat seguro/);
    expect(termos).toContain('A conversa entre quem achou e o dono acontece na área de mensagens do Backfindr');
  });
});

describe('seção 8 (cookies e medição)', () => {
  it('cita GA4, Clarity e PostHog e os fatos verificados', () => {
    for (const t of ['Google Analytics 4', 'Microsoft Clarity', 'PostHog']) expect(S['8']).toContain(t);
    expect(S['8']).toContain('modo de mascaramento rígido, em que todo o texto da tela é mascarado');
    expect(S['8']).toContain('a gravação de sessões do PostHog está desativada na configuração do projeto.');
    expect(S['8']).toContain('Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog.');
    expect(S['8']).toContain('bf_acquisition');
    expect(S['8']).toContain('vale por 90 dias, sem ser renovado a cada visita');
    expect(S['8']).toContain('Não vendemos dados pessoais.');
    expect(S['8']).toMatch(/bloquear ou limitar cookies/);
  });
  it('retenção da medição, por ferramenta, com «até» nos máximos e sem prazo único para todas', () => {
    expect(S['8']).toContain('o Google Analytics 4 guarda dados de evento e de usuário por 14 meses');
    expect(S['8']).toContain('o PostHog guarda eventos por até 12 meses e não grava sessões');
    expect(S['8']).toContain('o Microsoft Clarity guarda as gravações por 30 dias, os dados agregados (cliques e mapas de calor) por até 13 meses e as sessões marcadas ou favoritadas por até 9 meses');
    expect(S['8']).not.toMatch(/no máximo 14 meses|mesmo limite|adotamos/);
    expect(src).not.toMatch(/CONFIGURAR NAS FERRAMENTAS/);
  });
  it('só a seção 8 cita prazo de ferramenta de medição; os Termos não citam', () => {
    for (const n of ['1', '2', '3', '4', '5', '6', '7', '9', '10', '11']) expect(S[n], n).not.toMatch(/Analytics.{0,80}\d+ meses|Clarity.{0,80}\d+ (meses|dias)/);
    expect(le('src/app/terms/page.tsx')).not.toMatch(/Analytics|Clarity|PostHog|reten[cç][ãa]o da medi/i);
  });
  it('confere com o código: cookie de 90 dias gravado só se não existir; PostHog só com id interno; replay não ligado por nós', () => {
    const mw = le('src/middleware.ts');
    expect(mw).toContain('60 * 60 * 24 * 90');
    expect(mw).toMatch(/if \(existing\) return response;/);
    expect(le('src/providers/PostHogProvider.tsx')).toMatch(/identify:\s*\(userId: string\)\s*=>\s*\{\s*posthog\.identify\(userId\);\s*\}/);
    expect(le('src/app/api/v1/auth/register/route.ts')).toContain('landing_page');
  });
});

describe('seções 1, 2, 5 e 6', () => {
  it('seção 1 cita dados de uso, mensagens e o IMEI opcional, com remissão às seções 9 e 10', () => {
    expect(S['1']).toContain('dados de uso e de navegação (como páginas visitadas, tipo de aparelho e interações, associados ao identificador interno da sua conta quando você está conectado) para medir e melhorar o serviço');
    expect(S['1']).toContain('Quando você utiliza o login via Google');
    expect(S['1']).toContain('(seção 10)'); expect(S['1']).toContain('(seção 9)');
  });
  it('seção 2 traz as duas bases legais e preserva os trechos antigos', () => {
    expect(S['2']).toContain('mediar comunicações com outros usuários e medir o uso do serviço (seção 8).');
    expect(S['2']).toContain('Base legal da medição de uso: legítimo interesse');
    expect(S['2']).toContain('Base legal do IMEI: o seu consentimento');
    expect(S['2']).toContain('Nunca vendemos seus dados a terceiros.'); expect(S['2']).toMatch(/Google OAuth/);
  });
  it('seção 5: texto do revisor intacto + transferência internacional completa (EUA do PostHog; demais fornecedores)', () => {
    expect(S['5'].startsWith('Compartilhamos dados pessoais com fornecedores de hospedagem e e-mail para operar o serviço e com os fornecedores das ferramentas Google Analytics 4, Microsoft Clarity e PostHog para as finalidades de análise de uso descritas na seção 8. O Microsoft Clarity realiza gravação de sessões de navegação.')).toBe(true);
    expect(S['5']).toContain('o PostHog trata dados nos Estados Unidos');
    expect(S['5']).toContain('art. 33 da LGPD');
  });
  it('seção 6: acesso, correção, exportação, exclusão, retirada do consentimento e oposição; canal único', () => {
    for (const t of ['acessar seus dados', 'corrigir informações incorretas', 'exportar seus dados', 'exclusão da sua conta', 'retirar o consentimento', 'se opor ao tratamento']) expect(S['6']).toContain(t);
    expect(S['6']).toContain('privacidade@backfindr.com');
  });
});

describe('seção 9 (IMEI) confere com o PR do IMEI e não promete o que o código não faz', () => {
  it('finalidade, quem vê, base legal, retenção e exclusão', () => {
    for (const t of ['É opcional', 'chave interna', 'somente você', 'não aparece em páginas públicas', 'nem seu nome, telefone ou e-mail', 'consentimento', 'removendo o IMEI do cadastro', 'cifrado', 'enquanto o cadastro do objeto existir', 'exclui o objeto ou pede a exclusão da conta']) expect(S['9'], t).toContain(t);
  });
  it('não cita prazo que nenhuma rotina aplica', () => { expect(S['9']).not.toMatch(/\d+ meses|\d+ anos/); });
  it('o IMEI nunca é dito «público», «buscável» nem «consultável»', () => { expect(S['9']).not.toMatch(/consult[aá]vel|busc[aá]vel|pesquis[aá]vel|p[úu]blico, /i); });
});

describe('seção 10 (conversas): prazos iguais aos da migration e da rotina de retenção', () => {
  it('12 meses após encerrar; até 3 anos só com denúncia ou disputa; pedido de exclusão', () => {
    expect(S['10']).toContain('mantido por 12 meses e então apagado');
    expect(S['10']).toContain('denunciada ou entrar em disputa');
    expect(S['10']).toContain('por até 3 anos');
    expect(S['10']).toContain('Você pode pedir a exclusão do conteúdo das suas conversas');
  });
  it('confere com o código: MESES_GUARDA_APOS_ENCERRAR = 12 e ANOS_GUARDA_DENUNCIA = 3', () => {
    expect(le('src/lib/conversas.ts')).toMatch(/MESES_GUARDA_APOS_ENCERRAR = 12;/);
    expect(le('src/lib/retencaoConversas.ts')).toMatch(/ANOS_GUARDA_DENUNCIA = 3;/);
  });
  it('conta excluída: autor e partes viram NULL (migration 025), como a política diz', () => {
    const m = le('src/db/migrations/025_conversas.sql');
    expect(m).toMatch(/achador_id\s+UUID REFERENCES users\(id\) ON DELETE SET NULL/); expect(m).toMatch(/autor_id\s+UUID REFERENCES users\(id\) ON DELETE SET NULL/);
  });
});

describe('seção 11 e cadastro', () => {
  it('contato do encarregado preservado', () => { expect(S['11']).toContain('privacidade@backfindr.com'); expect(S['11']).toContain('15 dias úteis'); });
});
