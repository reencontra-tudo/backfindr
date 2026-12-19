'use client';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { furtosRoubosEvents } from '@/lib/feed/analytics';
import type { PosicaoCta } from './cta';

/** Botão de cadastro das páginas /furtos-e-roubos: igual a um <Link>, e mede o clique (sem dado pessoal), com a posição do botão na página. */
export default function CtaLink({ categoria, nivel, posicao, ...resto }: { categoria: string; nivel: 'estado' | 'municipio' | 'bairro'; posicao: PosicaoCta } & ComponentProps<typeof Link>) {
  return <Link {...resto} onClick={(e) => { furtosRoubosEvents.ctaClique(categoria, nivel, posicao); resto.onClick?.(e); }} />;
}
