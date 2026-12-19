'use client';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { furtosRoubosEvents } from '@/lib/feed/analytics';

/** Link do chamado final das páginas /furtos-e-roubos: igual a um <Link>, e mede o clique (sem dado pessoal). */
export default function CtaLink({ categoria, nivel, ...resto }: { categoria: string; nivel: 'estado' | 'municipio' | 'bairro' } & ComponentProps<typeof Link>) {
  return <Link {...resto} onClick={(e) => { furtosRoubosEvents.ctaClique(categoria, nivel); resto.onClick?.(e); }} />;
}
