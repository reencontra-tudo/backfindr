// Textos de aviso e alcance nos fluxos (20/12/2026): só o que o código entrega. Este teste impede a volta das expressões corrigidas.
// Fatos do código usados: o aviso de «registro parecido» vai ao DONO DO PERDIDO por e-mail e push (matching/run/route.ts), quando o par é
// criado pelo matching (só objetos cadastrados depois de MATCHING_DESDE, mesma categoria, dono e objeto não legados); o aviso do QR
// (objects/scan/[code]/notify/route.ts) tem condições (conta, intervalo de 15 min, dono real não legado).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const FLUXOS = ['protect', 'lost', 'found', 'bike', 'pet', 'wallet', 'keys', 'phone', 'vehicle'];
const arquivos = FLUXOS.flatMap((f) => [`src/app/flow/${f}/page.tsx`, `src/app/flow/${f}/client.tsx`]);
const SUCESSO = 'src/app/dashboard/objects/[id]/sucesso/page.tsx';
const ler = (f: string) => readFileSync(f, 'utf8');

const PROIBIDAS: [string, RegExp][] = [
  ['a rede + verbo de ação', /a rede (Backfindr )?(avisa|cruza|monitora|conecta|vigia|age|começa|fica de olho|continua monitorando|te avisa)/i],
  ['«vigia por você»', /vigia por você/i],
  ['«em qualquer canal»', /em qualquer canal/i],
  ['aviso «na hora» / «imediato»', /(avisado|avisa|notifica(ção|do)?|recebe (uma )?notificação)[^.]{0,30}(na hora|imediat)/i],
  ['«cruza automaticamente»', /cruza automaticamente/i],
  ['«notifica os dois»', /notifica os dois/i],
  ['«em tempo real»', /em tempo real/i],
  ['«A IA cruza»', /A IA cruza/],
  ['cobertura por cidade que a busca não tem', /em SP\b|em São Paulo/],
];

describe('fluxos protect, lost, found, bike, pet, wallet, keys, phone, vehicle: sem promessa de aviso ou alcance que o código não entrega', () => {
  for (const f of arquivos) {
    it(f, () => {
      const t = ler(f);
      for (const [nome, re] of PROIBIDAS) expect(re.test(t), `${f}: ${nome}`).toBe(false);
    });
  }
  it('o aviso de registro parecido é descrito com a forma real: e-mail e, se ativado, push (frase padrão aparece nos fluxos)', () => {
    for (const f of ['lost', 'bike', 'pet', 'wallet', 'keys', 'phone', 'vehicle']) expect(ler(`src/app/flow/${f}/client.tsx`)).toContain('por e-mail e, se tiver ativado, por push');
  });
  it('found: só quem perdeu é avisado (o código avisa o dono do perdido, não os dois)', () => {
    expect(ler('src/app/flow/found/client.tsx')).toContain('avisa quem perdeu');
    expect(ler('src/app/api/v1/matching/run/route.ts')).toContain('O push vai para o dono do objeto perdido');
  });
  it('protect: o aviso do QR não é prometido como automático; o número continua sem aparecer na tela de escaneamento', () => {
    expect(ler('src/app/flow/protect/page.tsx')).toContain('pode avisar você, sem ver seu número');
    expect(/phone|telefone|whatsapp/i.test(ler('src/app/api/v1/objects/scan/[code]/route.ts'))).toBe(false);
  });
});

describe('tela de sucesso: compartilhamento e aviso de notificações sem alcance prometido (as linhas de topo e do mapa ficam com o PR do funil)', () => {
  const t = ler(SUCESSO);
  it('sem «dobro de alcance», «centenas de pessoas», «aumenta as chances», «identifica o dono», «avisa automaticamente»', () => {
    for (const re of [/dobro de alcance/, /centenas de pessoas/, /aumenta(m)? (muito )?as chances/, /identifica o dono/, /me avisa automaticamente/, /Seja avisado na hora/]) expect(re.test(t), String(re)).toBe(false);
  });
  it('textos novos presentes', () => {
    expect(t).toContain('é só escanear para me avisar');
    expect(t).toContain('é só abrir o link');
    expect(t).toContain('Receba um aviso no celular se alguém escanear este objeto ou se houver um registro parecido.');
  });
});

describe('páginas públicas: home e achados-perdidos sem promessa de aviso ou alcance que o código não entrega', () => {
  const PUBLICAS = ['src/app/HomeClient.tsx', 'src/app/achados-perdidos/page.tsx', 'src/app/achados-perdidos/[cidade]/page.tsx'];
  const RUINS: [string, RegExp][] = [
    ['«aumenta(m) as chances»', /aumenta(m)? (muito )?as chances/i],
    ['«a rede começa a procurar»', /a rede começa a procurar/i],
    ['«Notificação na hora» / «avisado imediatamente»', /Notificação na hora|avisado imediatamente/i],
    ['«identificação imediata»', /identificação imediata/i],
    ['«contato com segurança»', /contato com segurança/i],
    ['«publicado na rede e visível para quem pode ajudar»', /publicado na rede e visível/i],
  ];
  for (const f of PUBLICAS) it(f, () => { const t = ler(f); for (const [n, re] of RUINS) expect(re.test(t), `${f}: ${n}`).toBe(false); });
  it('textos novos presentes', () => {
    expect(ler('src/app/achados-perdidos/[cidade]/page.tsx')).toContain('você pode ser avisado no Backfindr e, conforme as suas configurações, por push ou e-mail');
    expect(ler('src/app/HomeClient.tsx')).toContain('o Backfindr compara seu registro com os já publicados');
  });
});

describe('escopo do PR: nada de Boost, /pricing nem FAQ «QR Code permanente»', () => {
  let diff: string | null = null; let arquivos: string[] = [];
  try { diff = execSync('git diff origin/main -- . ":(exclude)docs" ":(exclude)tests" ":(exclude)DECISOES.md" ":(exclude)STATUS.md" ":(exclude)BACKFINDR.md"', { encoding: 'utf8', maxBuffer: 1 << 26 }); arquivos = execSync('git diff --name-only origin/main', { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { diff = null; }
  it.skipIf(diff === null)('o diff do código não tem linha com «boost»', () => {
    const linhas = (diff as string).split('\n').filter((l) => /^[+-](?![+-])/.test(l));
    expect(linhas.filter((l) => /boost/i.test(l))).toEqual([]);
  });
  it.skipIf(diff === null)('nenhum arquivo de /pricing, FAQ, Boost ou planos foi alterado', () => {
    expect(arquivos.filter((f) => /^src\/app\/(pricing|faq)\//.test(f) || /boost/i.test(f) || /^src\/app\/api\/v1\/plans\//.test(f))).toEqual([]);
  });
});

describe('descrições SEO de /perdi, /pet e /roubado: sem «em tempo real», «na sua região» nem «gera alertas»', () => {
  for (const f of ['perdi', 'pet', 'roubado']) {
    it(`/${f}`, () => {
      const t = ler(`src/app/${f}/page.tsx`);
      const desc = t.match(/^\s{2}description: '([^']*)'/m)![1];
      expect(desc).not.toMatch(/em tempo real|na sua região|gera alertas|a rede Backfindr/i);
      expect(desc).toContain('O Backfindr compara com os');
      expect(t).toContain(`canonical: \`\${APP_URL}/${f}\``);   // canonical e redirect intactos
      expect(t).toMatch(/redirect\('\/flow\//);
    });
  }
});
