// Versão de texto de 19/12/2026 (aguarda aprovação do Cido): sem números do Backfindr, 3 botões no hub, linha de garantia só com o que está provado.
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
(globalThis as unknown as { React: unknown }).React = React;
vi.mock('@/lib/feed/analytics', () => ({ furtosRoubosEvents: { ctaClique: () => undefined } }));

import Hub from '@/app/furtos-e-roubos/page';
import Pagina from '@/components/furtos-roubos/Pagina';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';
import { lugaresDe, formataNumero, mediaPorDia } from '@/lib/furtos-roubos/dados';
import { CTA_DESTINO, GARANTIAS } from '@/components/furtos-roubos/cta';

const LINHA = GARANTIAS.join(' · ');
const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>Cadastrar meu celular grátis<\/a>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const c = conteudoDe('celular')!;
const todos = lugaresDe('celular');
const paginas = todos.map((l) => ({ nome: l.nome, html: renderToStaticMarkup(React.createElement(Pagina, { c, l })) }));
const hub = renderToStaticMarkup(React.createElement(Hub));

describe('textos das páginas piloto (19/12/2026)', () => {
  it('hub: abertura com número e meses do agregado, pergunta, 3 botões com o mesmo destino e a linha de garantia depois de cada um', () => {
    const estado = todos.find((l) => l.nivel === 'estado')!;
    expect(hub).toContain(`${formataNumero(estado.total)} celulares furtados e roubados no estado de São Paulo em ${estado.meses} meses`);
    expect(hub).toContain('Se o seu fosse o próximo, quem encontrasse saberia como te devolver?');
    expect(hrefs(hub)).toEqual([CTA_DESTINO, CTA_DESTINO, CTA_DESTINO]);
    expect(CTA_DESTINO).toBe('/flow/protect?item=celular&ref=furtos-e-roubos');
    expect(hub.split(`Cadastrar meu celular grátis</a><p class="`).length - 1).toBe(3);
    expect(hub.split(LINHA).length - 1).toBe(3);
    for (const h of ['Os dois futuros', 'A diferença é o cadastro feito antes', 'Sem cadastro', 'Com cadastro preventivo', 'Como funciona', 'Veja os dados do seu lugar', 'Cada lugar tem a sua página, com cartão para compartilhar e texto pronto para colar.', 'Não espere acontecer para descobrir que ninguém sabe como te devolver', 'Fonte dos números: base pública da SSP-SP', 'Como contamos']) expect(hub).toContain(h);
    for (const x of todos) expect(hub).toContain(`href="/furtos-e-roubos/celular${x.nivel === 'estado' ? '' : x.nivel === 'municipio' ? `/${x.slug}` : `/${x.municipio_slug}/${x.slug}`}"`);
  });

  it('as 5 páginas de lugar: abertura, números com «cerca de», 3 botões nas posições, linha de garantia e textos aprovados intactos', () => {
    expect(paginas).toHaveLength(5);
    for (const l of todos) {
      const html = paginas.find((p) => p.nome === l.nome)!.html;
      expect(html).toMatch(new RegExp(`${formataNumero(l.total).replace('.', '\\.')} celulares furtados e roubados (no estado de São Paulo|em ${l.nome.replace(/[()]/g, '\\$&')}) em 10 meses`));
      expect(html).toContain('Janeiro a outubro de 2026 · boletins de ocorrência · dado público da SSP-SP');
      expect(html).toContain(`${l.nome} em números`);
      expect(html).toContain('cerca de');
      expect(html).toContain(`Furtos: ${formataNumero(l.furto)} · Roubos: ${formataNumero(l.roubo)}.`);
      expect(html).toContain('um mesmo boletim pode registrar furto e roubo, então a soma dos dois pode passar do total');
      expect(mediaPorDia(l)).toBeGreaterThanOrEqual(1); // «por dia» arredondado nunca vira zero
      expect(hrefs(html)).toEqual([CTA_DESTINO, CTA_DESTINO, CTA_DESTINO]);
      expect(html.split(LINHA).length - 1).toBe(3);
      expect(html).toContain('Manda para quem mora');
      expect(html).toContain('id="t-lugares"'); // «Outros lugares» (no estado e no município o título também cita os filhos)
      expect(html).toContain('O que fazer se furtarem ou roubarem o seu celular');
      expect(html).toContain('Como contamos');
      expect(html.indexOf('id="t-lugares"')).toBeLessThan(html.indexOf('O que fazer se furtarem'));
      expect(html.lastIndexOf(LINHA)).toBeGreaterThan(html.indexOf('Como contamos')); // o 3º botão fecha a página
    }
    // textos aprovados não mudam
    for (const p of c.passosPraticos) expect(paginas[0].html).toContain(p.titulo.replace(/&/g, '&amp;'));
    expect(c.comoContamos).toHaveLength(5);
  });

  it('a linha de garantia só tem frases provadas; «Leva poucos minutos» não entra (tempo não medido)', () => {
    expect([...GARANTIAS]).toEqual(['Cadastro gratuito', 'Sem cartão de crédito']); // 3ª frase saiu na versão 3 (Q-32: nenhum texto promete contato protegido)
    expect([hub, ...paginas.map((p) => p.html)].join(' ')).not.toMatch(/poucos minutos|em segundos|r[aá]pido/i);
  });

  it('nenhum número do Backfindr, nenhuma urgência falsa e nenhuma promessa de recuperação', () => {
    const tudo = [hub, ...paginas.map((p) => p.html)].join(' ') + readFileSync('src/components/furtos-roubos/cta.ts', 'utf8') + readFileSync('src/components/furtos-roubos/Blocos.tsx', 'utf8');
    for (const proibido of ['12.847', '3.291', '94%', 'objetos registrados', 'recuperações confirmadas', 'recuperacoes confirmadas']) expect(tudo).not.toContain(proibido);
    expect(tudo).not.toMatch(/\d+\s?%\s*(de risco|dos casos)|corra|últimas? vagas|só hoje|milhares de|já devolveu/i);
    expect(tudo).not.toMatch(/vamos recuperar|recuperaremos|vai recuperar|garantimos|recupere seu|encontre seu celular|devolvemos/i);
  });

  it('o hub e as páginas não prometem busca ampliada no cadastro grátis (boost só aparece depois, em «perdido/roubado»)', () => {
    const tudo = [hub, ...paginas.map((p) => p.html)].join(' ');
    expect(tudo).not.toMatch(/impuls|boost|ampli|mais pessoas|busca (ampliada|inteligente)/i);
  });
});
