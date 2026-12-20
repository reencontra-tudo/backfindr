import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import React from 'react';
(globalThis as unknown as { React: unknown }).React = React; // o JSX do projeto usa o runtime clássico nos testes

const ctaClique = vi.fn();
vi.mock('@/lib/feed/analytics', () => ({ furtosRoubosEvents: { ctaClique: (...a: unknown[]) => ctaClique(...a) } }));

import CtaLink from '@/components/furtos-roubos/CtaLink';
import { CTA_DESTINO } from '@/components/furtos-roubos/cta';

describe('botão «Cadastrar meu celular» usa o CtaLink', () => {
  beforeEach(() => ctaClique.mockClear());

  it('a página usa CtaLink com categoria e nível, e o mesmo destino', () => {
    const src = readFileSync('src/components/furtos-roubos/Blocos.tsx', 'utf8');
    expect(src).toMatch(/<CtaLink className=\{.*?\} href=\{CTA_DESTINO\} categoria=\{c\.slug\} nivel=\{l\.nivel\} posicao=\{posicao\}>\{CTA_BOTAO\}<\/CtaLink>/);
    for (const f of ['Blocos.tsx', 'Pagina.tsx']) expect(readFileSync(`src/components/furtos-roubos/${f}`, 'utf8')).not.toMatch(/<Link[^>]*href=\{CTA_DESTINO\}/);
    expect(CTA_DESTINO).toBe('/flow/protect?item=celular&ref=furtos-e-roubos');
  });

  it('mantém o href e dispara ctaClique(categoria, nivel, posicao) no clique, sem exigir consentimento ligado', () => {
    const el = CtaLink({ categoria: 'celular', nivel: 'bairro', posicao: 'futuros', href: CTA_DESTINO, children: 'x' }) as unknown as { props: { href: string; onClick: (e: unknown) => void } };
    expect(el.props.href).toBe(CTA_DESTINO);
    el.props.onClick({});
    expect(ctaClique).toHaveBeenCalledWith('celular', 'bairro', 'futuros');
  });
});
