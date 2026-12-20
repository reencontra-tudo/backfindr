// Textos de aviso e alcance nos fluxos (21/12/2026): só o que o código entrega. Este teste impede a volta das expressões corrigidas.
// Fatos do código usados: o aviso de «registro parecido» vai ao DONO DO PERDIDO por e-mail e push (matching/run/route.ts), quando o par é
// criado pelo matching (só objetos cadastrados depois de MATCHING_DESDE, mesma categoria, dono e objeto não legados); o aviso do QR
// (objects/scan/[code]/notify/route.ts) tem condições (conta, intervalo de 15 min, dono real não legado).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const FLUXOS = ['protect', 'lost', 'found', 'bike', 'pet', 'wallet', 'phone', 'vehicle'];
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

describe('fluxos protect, lost, found, bike, pet, wallet, phone, vehicle: sem promessa de aviso ou alcance que o código não entrega', () => {
  for (const f of arquivos) {
    it(f, () => {
      const t = ler(f);
      for (const [nome, re] of PROIBIDAS) expect(re.test(t), `${f}: ${nome}`).toBe(false);
    });
  }
  it('o aviso de registro parecido é descrito com a forma real: e-mail e, se ativado, push (frase padrão aparece nos fluxos)', () => {
    for (const f of ['lost', 'bike', 'pet', 'wallet', 'phone', 'vehicle']) expect(ler(`src/app/flow/${f}/client.tsx`)).toContain('por e-mail e, se tiver ativado, por push');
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
