// Leitura dos QR das telas nos 4 temas × 3 tamanhos (20/12/2026): razão de contraste, leitura direta, reduzida e com ruído leve.
// Leitor de teste: jsQR (biblioteca de decodificação; não é um celular, ver docs/funil-qr-origem.md).
import { describe, expect, it } from 'vitest';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { enderecoEscaneamento, qrPngDataUrl, QR_TEMA_PADRAO } from '@/lib/qr/gerarQr';
import { TEMAS_QR } from '@/lib/qr/temas';

const END = enderecoEscaneamento('https://backfindr.com', 'ABCD1234');
const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export function luminancia(hex: string) { const n = parseInt(hex, 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); }
export function razaoContraste(a: string, b: string) { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const LIMITE = 4.5;   // limite adotado: razão de contraste mínima entre módulo e fundo (critério de acessibilidade WCAG, usado aqui como referência; QR não tem norma de cor única)

const png = (d: string) => PNG.sync.read(Buffer.from(d.replace(/^data:image\/png;base64,/, ''), 'base64'));
function reduz(p: PNG, fator: number): PNG {   // média por blocos (redução por câmera/compressão), depois volta ao tamanho original por vizinho mais próximo não: mantém o tamanho reduzido
  const w = Math.max(21, Math.round(p.width * fator)), h = w, o = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor((x * p.width) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * p.width) / w)), y0 = Math.floor((y * p.height) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * p.height) / h));
    const s = [0, 0, 0]; let n = 0;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = (j * p.width + i) * 4; s[0] += p.data[k]; s[1] += p.data[k + 1]; s[2] += p.data[k + 2]; n++; }
    const k = (y * w + x) * 4; o.data[k] = s[0] / n; o.data[k + 1] = s[1] / n; o.data[k + 2] = s[2] / n; o.data[k + 3] = 255;
  }
  return o;
}
function ruido(p: PNG, amp: number, semente: number): PNG {   // ruído uniforme ±amp (de 255) por canal, sequência fixa (repetível)
  let s = semente; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  const o = new PNG({ width: p.width, height: p.height });
  for (let i = 0; i < p.data.length; i += 4) { for (let c = 0; c < 3; c++) o.data[i + c] = Math.max(0, Math.min(255, p.data[i + c] + (rnd() * 2 - 1) * amp)); o.data[i + 3] = 255; }
  return o;
}
const le = (p: PNG, inv: 'dontInvert' | 'attemptBoth') => jsQR(new Uint8ClampedArray(p.data), p.width, p.height, { inversionAttempts: inv })?.data ?? null;

const TAMANHOS = [320, 480, 600];
const CENARIOS: [string, (p: PNG) => PNG][] = [
  ['direto', (p) => p], ['redução 50%', (p) => reduz(p, 0.5)], ['redução 35%', (p) => reduz(p, 0.35)],
  ['ruído ±24', (p) => ruido(p, 24, 7)], ['redução 50% + ruído ±24', (p) => ruido(reduz(p, 0.5), 24, 11)],
];

describe('QR nas telas: contraste e leitura nos 4 temas × 3 tamanhos', () => {
  it('o tema padrão das telas é o «escuro», agora com módulos escuros sobre fundo claro', () => { expect(TEMAS_QR.escuro).toEqual({ ...QR_TEMA_PADRAO }); expect(QR_TEMA_PADRAO).toEqual({ fg: '0f172a', bg: 'f0fdfa' }); });

  const resumo: string[] = [];
  for (const [nome, t] of Object.entries(TEMAS_QR)) {
    it(`tema ${nome}: razão de contraste ${razaoContraste(t.fg, t.bg).toFixed(2)}:1`, async () => {
      const r = razaoContraste(t.fg, t.bg);
      resumo.push(`${nome}: fg ${t.fg} bg ${t.bg} contraste ${r.toFixed(2)}:1 ${r >= LIMITE ? 'OK' : 'ABAIXO'} | módulos ${luminancia(t.fg) > luminancia(t.bg) ? 'CLAROS sobre fundo escuro (invertido)' : 'escuros sobre fundo claro'}`);
      for (const tam of TAMANHOS) for (const [cn, f] of CENARIOS) {
        const p = f(png(await qrPngDataUrl(END, { tamanho: tam, ...t })));
        const normal = le(p, 'dontInvert') === END, qualquer = le(p, 'attemptBoth') === END;
        resumo.push(`   ${nome} ${tam}px ${cn}: leitor sem inversão ${normal ? 'LÊ' : 'NÃO lê'} | com inversão ${qualquer ? 'LÊ' : 'NÃO lê'}`);
      }
    });
  }
  it('nenhum tema das telas fica abaixo do limite de contraste; o teal não é mais branco sobre teal', () => {
    for (const t of Object.values(TEMAS_QR)) expect(razaoContraste(t.fg, t.bg)).toBeGreaterThanOrEqual(LIMITE);
    expect(TEMAS_QR.teal).toEqual({ fg: '134e4a', bg: 'ffffff' });
    expect(luminancia(TEMAS_QR.teal.fg)).toBeLessThan(luminancia(TEMAS_QR.teal.bg));   // módulos escuros sobre fundo claro
  });
  it('TODOS os temas leem SEM inversão automática do leitor, em 3 tamanhos × (direto, redução 50%, redução 35%, redução 50% + ruído)', async () => {
    for (const [nome, t] of Object.entries(TEMAS_QR)) for (const tam of TAMANHOS) for (const [cn, f] of CENARIOS.filter(([n]) => n !== 'ruído ±24')) {
      expect(le(f(png(await qrPngDataUrl(END, { tamanho: tam, ...t }))), 'dontInvert'), `${nome} ${tam}px ${cn}`).toBe(END);
    }
  });
  it('todos os temas têm módulos ESCUROS sobre fundo CLARO (nada de desenho invertido)', () => {
    for (const [nome, t] of Object.entries(TEMAS_QR)) expect(luminancia(t.fg), nome).toBeLessThan(luminancia(t.bg));
  });
  it('imprime o resumo', () => { console.log('\n' + resumo.join('\n')); });
});
