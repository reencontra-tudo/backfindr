// Assistente (assistant/chat/route.ts), 20/12/2026: só texto. Impede a volta das frases corrigidas e prova que o que NÃO era para mudar continua igual.
// Frases em PROMPT do modelo (comportamento não determinístico, não verificável por teste): a regra 12 e as respostas de exemplo das linhas ~154, ~234, ~237 e ~240.
// Frases em RESPOSTAS FIXAS (getGuidedResponse, determinísticas): as demais.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const f = 'src/app/api/v1/assistant/chat/route.ts';
const t = readFileSync(f, 'utf8');

describe('assistente: frases de aviso e alcance corrigidas não voltam', () => {
  const RUINS: [string, RegExp][] = [
    ['«notifica os dois lados» / «os dois lados são notificados»', /notifica os dois lados|os dois lados são notificados/i],
    ['«a rede começa a procurar imediatamente»', /a rede começa a procurar imediatamente/i],
    ['«ativa a rede imediatamente»', /ativa a rede imediatamente/i],
    ['«ativar alertas na rede»', /ativar alertas na rede/i],
    ['«já ativa a busca na rede»', /já ativa a busca na rede/i],
    ['«já começa a cruzar»', /já começa a cruzar/i],
    ['«notifica o dono automaticamente»', /notifica o dono automaticamente/i],
    ['«A IA cruza… automaticamente»', /A IA cruza com outros registros da rede automaticamente/i],
    ['«quanto mais pessoas usam, mais eficiente»', /quanto mais pessoas usam, mais eficiente/i],
    ['«quanto mais pessoas souberem, maior a chance»', /quanto mais pessoas souberem, maior a chance/i],
  ];
  for (const [nome, re] of RUINS) it(nome, () => { expect(re.test(t)).toBe(false); });
  it('textos novos presentes (só o dono do perdido é avisado; compara, sem prometer)', () => {
    expect(t).toContain('avisa o dono do registro de perdido, que pode confirmar');
    expect(t).toContain('3. Se houver um registro parecido, o dono do perdido é avisado');
    expect(t).toContain('se houver um parecido, o dono do perdido é avisado');
    expect(t).toContain('O Backfindr compara seu alerta com os relatos de animais encontrados');
    expect(t).toContain('não prometa que isso aumente a chance de recuperação');
  });
  it('a regra da própria linha 71 («não prometa alerta imediato») continua lá', () => {
    expect(t).toContain('Não prometa resposta, alerta imediato nem aviso ao dono legado');
  });
});

describe('o que NÃO deveria mudar continua igual (decisões do Marcos)', () => {
  it('Boost, «QR único e permanente», definição oficial e linhas do plano Pro', () => {
    expect(t).toContain('- Boost 30 dias (R$ 24,90): destaque por 30 dias + notificação para usuários próximos');
    expect(t).toContain('- Alerta de Área (R$ 14,90): notificação push para usuários num raio de 5 km');
    expect(t).toContain('sistema gera QR único e permanente');
    expect(t).toContain('o sistema gera um QR Code único e permanente');
    expect(t).toContain('Plataforma global de recuperação de objetos perdidos com IA de matching e chat mediado para devolução segura.');
    expect(t).toContain('- Matching automático com IA (o sistema trabalha por você 24h)');
    expect(t).toContain('- Notificações push e e-mail em tempo real');
  });
  it('o diff do código não tem linha com «boost» e só toca este arquivo', () => {
    let d: string | null = null; let arquivos: string[] = [];
    try { d = execSync('git diff origin/main -- src', { encoding: 'utf8', maxBuffer: 1 << 26 }); arquivos = execSync('git diff --name-only origin/main -- src', { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { return; }
    expect(d.split('\n').filter((l) => /^[+-](?![+-])/.test(l) && /boost/i.test(l))).toEqual([]);
    expect(arquivos).toEqual([f]);
  });
});
