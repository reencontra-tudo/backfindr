import type { Metadata } from 'next';
import PetFlowClient from './client';

export const metadata: Metadata = {
  title: 'Meu pet sumiu — Backfindr',
  description: 'Publique um alerta de pet desaparecido em segundos. O Backfindr compara com os relatos de animais encontrados e avisa se houver um parecido.',
  robots: 'noindex',
};

export default function PetFlowPage() {
  return <PetFlowClient />;
}
