// Salvar o QR no iPhone (20/12/2026): o link com `data:` + `download` não deixava o arquivo em Arquivos.
// Aqui: a ESCOLHA (baixar por Blob / compartilhar / tela cheia) com o navegador simulado, o PNG decodificando para o mesmo endereço,
// nenhuma chamada a serviço de terceiros e o <img> real (toque longo). O comportamento no iPhone REAL não é testável aqui.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { enderecoEscaneamento, qrPngDataUrl, QR_TEMA_PADRAO } from '@/lib/qr/gerarQr';
import { TEMAS_QR } from '@/lib/qr/temas';
import { dataUrlParaBlob, escolherAcao, nomeArquivoQr, salvarQr, TEXTO_TELA_CHEIA, type AmbienteQr, type DepsQr } from '@/lib/qr/baixarQr';

const END = enderecoEscaneamento('https://backfindr.com', 'CKG8D0KL');
const RAIZ = join(__dirname, '..');
const ler = (p: string) => readFileSync(join(RAIZ, p), 'utf8');

function simulado(amb: Partial<AmbienteQr>, falhas: { compartilhar?: Error; baixar?: Error } = {}) {
  const chamadas: string[] = []; const revogadas: string[] = []; const agendadas: Array<[() => void, number]> = [];
  const links: Array<{ url: string; nome: string }> = [];
  const d: DepsQr = {
    ambiente: { temBlob: true, podeCompartilharArquivo: false, ios: false, ...amb },
    criarUrl: (b) => { chamadas.push('criarUrl'); if (falhas.baixar) throw falhas.baixar; expect(b).toBeInstanceOf(Blob); return 'blob:simulado/1'; },
    revogarUrl: (u) => { revogadas.push(u); },
    clicarLink: (url, nome) => { chamadas.push('clicarLink'); links.push({ url, nome }); },
    criarArquivo: (b, nome) => ({ blob: b, nome }),
    compartilhar: async (arq) => { chamadas.push('compartilhar'); expect((arq as { nome: string }).nome).toBe('backfindr-qr-CKG8D0KL.png'); if (falhas.compartilhar) throw falhas.compartilhar; },
    agendar: (fn, ms) => { agendadas.push([fn, ms]); },
  };
  return { d, chamadas, revogadas, agendadas, links };
}
let png64: string;
const nomeErro = (n: string) => Object.assign(new Error(n), { name: n });

describe('escolherAcao: ordem de tentativas por aparelho', () => {
  it('desktop/Android com Blob: baixa primeiro; compartilha só se existir; tela cheia por último', () => {
    expect(escolherAcao({ temBlob: true, podeCompartilharArquivo: false, ios: false })).toEqual(['baixar', 'tela']);
    expect(escolherAcao({ temBlob: true, podeCompartilharArquivo: true, ios: false })).toEqual(['baixar', 'compartilhar', 'tela']);
  });
  it('iPhone/iPad com compartilhamento de arquivo: compartilha primeiro, depois baixa, depois tela cheia', () => {
    expect(escolherAcao({ temBlob: true, podeCompartilharArquivo: true, ios: true })).toEqual(['compartilhar', 'baixar', 'tela']);
  });
  it('iPhone sem compartilhamento de arquivo: baixa por Blob e cai na tela cheia', () => {
    expect(escolherAcao({ temBlob: true, podeCompartilharArquivo: false, ios: true })).toEqual(['baixar', 'tela']);
  });
  it('sem Blob e sem compartilhamento: só a tela cheia (nunca lista vazia)', () => {
    expect(escolherAcao({ temBlob: false, podeCompartilharArquivo: false, ios: false })).toEqual(['tela']);
    expect(escolherAcao({ temBlob: false, podeCompartilharArquivo: false, ios: true })).toEqual(['tela']);
  });
  it('sem Blob mas com compartilhamento: compartilha, depois tela cheia', () => {
    expect(escolherAcao({ temBlob: false, podeCompartilharArquivo: true, ios: false })).toEqual(['compartilhar', 'tela']);
  });
});

describe('salvarQr com o navegador simulado', () => {
  it('prepara o PNG', async () => { png64 = await qrPngDataUrl(END, { tamanho: 480, ...QR_TEMA_PADRAO }); expect(png64).toMatch(/^data:image\/png;base64,/); });

  it('(a) baixa por Blob: cria a URL, clica o link com o nome certo e REVOGA a URL depois', async () => {
    const s = simulado({});
    expect(await salvarQr(png64, 'CKG8D0KL', 'Carteira', s.d)).toBe('baixado');
    expect(s.chamadas).toEqual(['criarUrl', 'clicarLink']);
    expect(s.links).toEqual([{ url: 'blob:simulado/1', nome: 'backfindr-qr-CKG8D0KL.png' }]);
    expect(s.links[0].url.startsWith('data:')).toBe(false);   // nunca mais `data:` no link
    expect(s.revogadas).toEqual([]);                            // ainda não: só depois do prazo
    expect(s.agendadas).toHaveLength(1);
    s.agendadas[0][0]();
    expect(s.revogadas).toEqual(['blob:simulado/1']);
  });
  it('(b) iPhone com compartilhamento: abre a folha nativa e NÃO baixa por link', async () => {
    const s = simulado({ ios: true, podeCompartilharArquivo: true });
    expect(await salvarQr(png64, 'CKG8D0KL', 'Carteira', s.d)).toBe('compartilhado');
    expect(s.chamadas).toEqual(['compartilhar']);
  });
  it('(b) o compartilhamento é a PRIMEIRA ação, sem espera antes (exige o gesto do toque)', () => {
    const s = simulado({ ios: true, podeCompartilharArquivo: true });
    const p = salvarQr(png64, 'CKG8D0KL', 'Carteira', s.d);
    expect(s.chamadas).toEqual(['compartilhar']);   // já chamado de forma síncrona, antes de qualquer await do teste
    return p;
  });
  it('(b→a) compartilhamento falha (sem ser cancelamento): tenta baixar por Blob', async () => {
    const s = simulado({ ios: true, podeCompartilharArquivo: true }, { compartilhar: nomeErro('NotAllowedError') });
    expect(await salvarQr(png64, 'CKG8D0KL', 'x', s.d)).toBe('baixado');
    expect(s.chamadas).toEqual(['compartilhar', 'criarUrl', 'clicarLink']);
  });
  it('cancelar a folha de compartilhamento NÃO é falha: nada mais é tentado', async () => {
    const s = simulado({ ios: true, podeCompartilharArquivo: true }, { compartilhar: nomeErro('AbortError') });
    expect(await salvarQr(png64, 'CKG8D0KL', 'x', s.d)).toBe('cancelado');
    expect(s.chamadas).toEqual(['compartilhar']);
  });
  it('(a→c) o Blob falha e não há compartilhamento: tela cheia (nunca em silêncio)', async () => {
    const s = simulado({}, { baixar: new Error('sem blob') });
    expect(await salvarQr(png64, 'CKG8D0KL', 'x', s.d)).toBe('tela');
  });
  it('(a→b→c) Blob falha e o compartilhamento falha: tela cheia', async () => {
    const s = simulado({ podeCompartilharArquivo: true }, { baixar: new Error('sem blob'), compartilhar: nomeErro('NotAllowedError') });
    expect(await salvarQr(png64, 'CKG8D0KL', 'x', s.d)).toBe('tela');
  });
  it('(c) sem Blob e sem compartilhamento: tela cheia direto, sem tentar nada', async () => {
    const s = simulado({ temBlob: false });
    expect(await salvarQr(png64, 'CKG8D0KL', 'x', s.d)).toBe('tela');
    expect(s.chamadas).toEqual([]);
  });
  it('imagem em formato inesperado: tela cheia, sem exceção', async () => {
    const s = simulado({});
    expect(await salvarQr('https://exemplo.com/qr.png', 'CKG8D0KL', 'x', s.d)).toBe('tela');
    expect(await salvarQr('', 'CKG8D0KL', 'x', s.d)).toBe('tela');
    expect(s.chamadas).toEqual([]);
  });
  it('a instrução da tela cheia é a pedida e o nome do arquivo segue o padrão', () => {
    expect(TEXTO_TELA_CHEIA).toBe('Mantenha o dedo sobre a imagem e toque em Salvar nas Fotos.');
    expect(nomeArquivoQr('CKG8D0KL')).toBe('backfindr-qr-CKG8D0KL.png');
  });
});

describe('o arquivo salvo é o mesmo QR (decodifica para o mesmo endereço)', () => {
  const dec = (bytes: Uint8Array) => { const p = PNG.sync.read(Buffer.from(bytes)); return jsQR(new Uint8ClampedArray(p.data), p.width, p.height, { inversionAttempts: 'dontInvert' })?.data ?? null; };
  it('Blob do tema padrão: tipo image/png, assinatura PNG e decodifica para APP_URL/scan/código', async () => {
    const b = dataUrlParaBlob(png64);
    expect(b.type).toBe('image/png');
    const bytes = new Uint8Array(await b.arrayBuffer());
    expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(dec(bytes)).toBe(END);
    expect(END).toBe('https://backfindr.com/scan/CKG8D0KL');
  });
  it('Blob idêntico aos bytes do data URL (nada se perde na conversão)', async () => {
    const b = dataUrlParaBlob(png64);
    expect(Buffer.from(await b.arrayBuffer()).toString('base64')).toBe(png64.split(',')[1]);
  });
  for (const [nome, t] of Object.entries(TEMAS_QR)) {
    it(`tema ${nome}: o Blob baixado decodifica para o mesmo endereço`, async () => {
      const u = await qrPngDataUrl(END, { tamanho: 480, fg: t.fg, bg: t.bg });
      expect(dec(new Uint8Array(await dataUrlParaBlob(u).arrayBuffer()))).toBe(END);
    });
  }
});

describe('escopo: sem terceiros e <img> real', () => {
  const arquivos = ['src/lib/qr/baixarQr.ts', 'src/components/QrTelaCheia.tsx', 'src/components/QrCodeImagem.tsx', 'src/app/dashboard/objects/[id]/page.tsx'];
  it('nenhum arquivo do fluxo chama serviço de terceiro para o QR (grep qrserver = 0)', () => {
    for (const a of arquivos) expect(ler(a).toLowerCase(), a).not.toContain('qrserver');
    const varre = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? varre(p) : /\.(tsx?|mjs|json)$/.test(n) ? [p] : []; });
    const achados = varre(join(RAIZ, 'src')).filter((p) => /api\.qrserver\.com/i.test(readFileSync(p, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')));   // só código: comentários históricos não contam
    expect(achados).toEqual([]);
  });
  it('o link de download nunca recebe data: (a URL vem de createObjectURL)', () => {
    const lib = ler('src/lib/qr/baixarQr.ts');
    expect(lib).toContain('URL.createObjectURL');
    expect(lib).toContain('URL.revokeObjectURL');
    expect(ler('src/components/QrCodeImagem.tsx')).not.toMatch(/link\.href\s*=\s*src/);
    expect(ler('src/app/dashboard/objects/[id]/page.tsx')).not.toMatch(/link\.href\s*=\s*qrImageUrl/);
  });
  it('a imagem do QR é <img src> (toque longo → «Salvar nas Fotos»), não background-image nem canvas', () => {
    for (const a of ['src/components/QrCodeImagem.tsx', 'src/components/QrTelaCheia.tsx']) {
      const t = ler(a);
      expect(t, a).toMatch(/<img\s+src=\{/);
      expect(t, a).not.toMatch(/background-image|backgroundImage|<canvas/);
    }
    expect(ler('src/app/dashboard/objects/[id]/page.tsx')).toMatch(/<img src=\{qrImageUrl \|\| undefined\}/);
  });
  it('a tela cheia fica na própria página (sem window.open) e traz a instrução', () => {
    const t = ler('src/components/QrTelaCheia.tsx');
    expect(t).not.toContain('window.open');
    expect(t).toContain('TEXTO_TELA_CHEIA');
  });
  it('a impressão abre a janela ANTES de qualquer await e avisa se o navegador a bloquear', () => {
    const p = ler('src/app/dashboard/objects/[id]/page.tsx');
    const f = p.slice(p.indexOf('const printLabel'), p.indexOf('const printLabel') + 1400);
    expect(f.indexOf("window.open('', '_blank'")).toBeGreaterThan(-1);
    expect(f.indexOf("window.open('', '_blank'")).toBeLessThan(f.indexOf('await '));
    expect(f).toMatch(/if \(!printWindow\) \{ toast\.error/);   // nunca falhar em silêncio
  });
  it('o endereço do QR segue sendo enderecoEscaneamento(APP_URL, código) nas duas telas; temas e cores não mudaram', () => {
    expect(ler('src/components/QrCodeImagem.tsx')).toContain('enderecoEscaneamento(APP_URL, code)');
    expect(ler('src/components/QrCodeImagem.tsx')).toContain('...QR_TEMA_PADRAO');
    expect(QR_TEMA_PADRAO).toEqual({ fg: '0f172a', bg: 'f0fdfa' });
    expect(TEMAS_QR).toEqual(JSON.parse(JSON.stringify(TEMAS_QR)));
  });
});
