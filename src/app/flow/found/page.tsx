import type { Metadata } from 'next';
import FoundFlowClient from './client';

export const metadata: Metadata = {
  title: 'Encontrou algo? — Backfindr',
  description: 'Publique o achado em menos de 30 segundos. Se o dono tiver um registro parecido no Backfindr, ele é avisado e pode entrar em contato.',
  robots: 'noindex',
};

export default function FoundFlowPage() {
  return <FoundFlowClient />;
}
