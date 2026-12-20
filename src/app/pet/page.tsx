import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { APP_URL } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Pet desaparecido — Backfindr',
  description: 'Registre um alerta de pet desaparecido gratuitamente. O Backfindr compara com os relatos de animais encontrados e avisa se houver um parecido.',
  alternates: { canonical: `${APP_URL}/pet` },
  openGraph: {
    title: 'Pet desaparecido — Backfindr',
    description: 'Registre um alerta de pet desaparecido gratuitamente.',
    url: `${APP_URL}/pet`,
  },
};

export default function PetPage() {
  redirect('/flow/pet');
}
