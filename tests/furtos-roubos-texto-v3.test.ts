// Versão 3 do texto (19/12/2026): duas versões, a do IMEI só com o aviso por IMEI ligado; troca automática pela chave; nada do que já estava aprovado muda.
import { afterEach, describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
(globalThis as unknown as { React: unknown }).React = React;
vi.mock('@/lib/feed/analytics', () => ({ furtosRoubosEvents: { ctaClique: () => undefined } }));

import Hub from '@/app/furtos-e-roubos/page';
import Pagina from '@/components/furtos-roubos/Pagina';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';
import { lugaresDe } from '@/lib/furtos-roubos/dados';
import { imeiNaPagina } from '@/components/furtos-roubos/imeiFlag';
import { COMO_FUNCIONA_ATUAL, COMO_FUNCIONA_IMEI, FUTURO_COM_ATUAL, FUTURO_COM_IMEI, GARANTIAS, comoFunciona, futuroCom } from '@/components/furtos-roubos/cta';

const SEGREDOS = { IMEI_CHAVE_CIFRAGEM: randomBytes(32).toString('base64'), IMEI_HASH_SECRET: randomBytes(24).toString('hex') };
const TUDO_LIGADO = { IMEI_MATCH_ATIVO: '1', MATCHING_ATIVO: '1', MENSAGENS_ATIVO: '1', ...SEGREDOS };
const CHAVES = ['IMEI_MATCH_ATIVO', 'MATCHING_ATIVO', 'MENSAGENS_ATIVO', 'IMEI_CHAVE_CIFRAGEM', 'IMEI_HASH_SECRET'];
const limpar = () => { for (const k of CHAVES) delete process.env[k]; };
const com = (env: Record<string, string>) => { limpar(); Object.assign(process.env, env); };
afterEach(limpar);

const c = conteudoDe('celular')!; const todos = lugaresDe('celular');
const renderiza = () => [renderToStaticMarkup(React.createElement(Hub)), ...todos.map((l) => renderToStaticMarkup(React.createElement(Pagina, { c, l })))];
const decode = (h: string) => h.replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
// Texto NOVO: tira as duas seções OFICIAIS que não mudam («O que fazer» cita o IMEI para bloquear o aparelho na operadora; «Como contamos» é o método), para os testes olharem só o que esta versão escreve.
const semOficiais = (h: string) => h.replace(/<section aria-labelledby="t-pratico">[\s\S]*?<\/section>/, '').replace(/<section aria-labelledby="t-metodo">[\s\S]*?<\/section>/, '');

describe('chave: a versão do IMEI só aparece com TUDO ligado e os dois segredos presentes', () => {
  it('matriz: qualquer peça faltando = versão atual', () => {
    expect(imeiNaPagina({})).toBe(false);
    expect(imeiNaPagina(TUDO_LIGADO)).toBe(true);
    for (const k of Object.keys(TUDO_LIGADO)) { const e: Record<string, string | undefined> = { ...TUDO_LIGADO }; delete e[k]; expect(imeiNaPagina(e), `sem ${k}`).toBe(false); }
    expect(imeiNaPagina({ ...TUDO_LIGADO, IMEI_MATCH_ATIVO: 'true' })).toBe(false); expect(imeiNaPagina({ ...TUDO_LIGADO, IMEI_HASH_SECRET: 'curto' })).toBe(false);
    expect(imeiNaPagina({ ...TUDO_LIGADO, IMEI_CHAVE_CIFRAGEM: 'nao-e-32-bytes' })).toBe(false);
  });
  it('mesma regra do PR do IMEI (imeiMatchAtivo + armazenamento), quando o código dele está presente', async () => {
    let cripto: Record<string, (e: Record<string, string | undefined>) => boolean> | null = null;
    try { cripto = (await import(/* @vite-ignore */ '@/lib/imei/cripto')) as never; } catch { /* PR do IMEI ainda não está nesta branch */ }
    if (!cripto) return;
    const envs: Record<string, string | undefined>[] = [{}, TUDO_LIGADO, { ...TUDO_LIGADO, MENSAGENS_ATIVO: undefined }, { ...TUDO_LIGADO, IMEI_HASH_SECRET: 'x' }, { ...TUDO_LIGADO, MATCHING_ATIVO: '0' }];
    for (const e of envs) expect(imeiNaPagina(e)).toBe(cripto.imeiMatchAtivo(e) && cripto.imeiArmazenamentoDisponivel(e));
  });
});

describe('versão ATUAL (chave desligada): só o que o produto faz hoje; nada de IMEI', () => {
  it('hub e 5 páginas: sem a palavra IMEI; QR Code + conta + dono decide; sem promessa de contato protegido; sem a frase vetada', () => {
    limpar(); const paginas = renderiza(); expect(paginas).toHaveLength(6);
    for (const h of paginas.map(decode).map(semOficiais)) {
      expect(h).toContain(FUTURO_COM_ATUAL); expect(h).not.toMatch(/IMEI/i);
      for (const p of COMO_FUNCIONA_ATUAL) { expect(h).toContain(p.titulo); if (p.texto) expect(h).toContain(p.texto); }
      expect(h).not.toMatch(/sem ver (o )?seu n[úu]mero|entra em contato|chat da plataforma|chat seguro|protegid|segur[oa]/i);
      expect(h).toContain('Cadastro gratuito · Sem cartão de crédito'); expect(h).toContain('Não há garantia de resposta');
    }
  });
});

describe('versão do IMEI (chave ligada): promete só o que o fluxo faz', () => {
  it('hub e 5 páginas: IMEI opcional, aviso por IMEI igual, dono decide, IMEI não aparece para ninguém; sem a frase vetada', () => {
    com(TUDO_LIGADO); const paginas = renderiza();
    for (const h of paginas.map(decode).map(semOficiais)) {
      expect(h).toContain(FUTURO_COM_IMEI);
      for (const p of COMO_FUNCIONA_IMEI) { expect(h).toContain(p.titulo); if (p.texto) expect(h).toContain(p.texto); }
      expect(h).toContain('(opcional; disque *#06# ou veja a caixa ou a nota fiscal)'); expect(h).toContain('Você decide se aceita a conversa.'); expect(h).toContain('Não há garantia de resposta');
      expect(h).not.toContain(FUTURO_COM_ATUAL);
      expect(h).not.toMatch(/sem ver (o )?seu n[úu]mero|entra em contato|chat da plataforma|chat seguro|protegid|segur[oa]|consult|busc[ae] (por|pelo) IMEI|rastre/i);
    }
  });
  it('troca automática: a MESMA renderização muda quando a chave muda (sem alterar código), nos dois sentidos', () => {
    limpar(); const antes = renderiza().map(semOficiais).join('');
    com(TUDO_LIGADO); const ligada = renderiza().map(semOficiais).join('');
    com({ ...TUDO_LIGADO, IMEI_MATCH_ATIVO: '0' }); const desligada = renderiza().map(semOficiais).join('');
    expect(antes).not.toMatch(/IMEI/i); expect(ligada).toMatch(/IMEI/); expect(desligada).toBe(antes);
    expect(futuroCom(false)).toBe(FUTURO_COM_ATUAL); expect(futuroCom(true)).toBe(FUTURO_COM_IMEI); expect(comoFunciona(true)).toBe(COMO_FUNCIONA_IMEI);
  });
});

describe('o que já estava aprovado segue igual nas duas versões', () => {
  it('3 botões por página, mesmo destino, evento com posição, «Como contamos», «o que fazer», sem números do Backfindr nem «poucos minutos»', () => {
    for (const env of [{}, TUDO_LIGADO]) {
      com(env as Record<string, string>);
      for (const h of renderiza()) {
        expect(h.match(/Cadastrar meu celular grátis<\/a>/g)).toHaveLength(3);
        expect(h).toContain('Como contamos'); expect(h.split('Cadastro gratuito · Sem cartão de crédito').length - 1).toBe(3);
        expect(h).not.toMatch(/poucos minutos|em segundos|r[aá]pido|12\.847|3\.291|94%/i);
      }
      expect(renderiza()[1]).toContain('O que fazer se furtarem ou roubarem o seu celular');
    }
    expect([...GARANTIAS]).toEqual(['Cadastro gratuito', 'Sem cartão de crédito']);
    const link = readFileSync('src/components/furtos-roubos/CtaLink.tsx', 'utf8'); expect(link).toContain('posicao');
    expect(readFileSync('src/lib/feed/analytics.ts', 'utf8')).toContain('posicao');
  });
  it('o IMEI nunca vira dado nas páginas: nenhum arquivo das páginas lê, grava ou envia IMEI (só texto)', () => {
    for (const f of ['src/components/furtos-roubos/Blocos.tsx', 'src/components/furtos-roubos/CtaLink.tsx', 'src/components/furtos-roubos/Pagina.tsx', 'src/app/furtos-e-roubos/page.tsx']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/object_imeis|imei_hash|imeis:|fetch\(|localStorage|posthog/i);
    }
  });
  it('«aparelho ou na capa»: as duas versões e os passos dizem onde colar; a forma antiga não sobrou', async () => {
    const { FUTURO_COM_ATUAL, FUTURO_COM_IMEI } = await import('@/components/furtos-roubos/cta') as any;
    for (const s of [FUTURO_COM_ATUAL, FUTURO_COM_IMEI]) { expect(s).toContain('no aparelho ou na capa.'); expect(s).not.toMatch(/no aparelho(?! ou na capa)/); }
    const fonte = readFileSync('src/components/furtos-roubos/cta.ts', 'utf8');
    expect(fonte).toContain('Gere o QR Code e cole no aparelho ou na capa.');
    expect(fonte).not.toMatch(/no aparelho(?! ou na capa)/);
  });
});
