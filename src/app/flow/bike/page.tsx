import type { Metadata } from 'next';
import BikeFlowClient from './client';

export const metadata: Metadata = {
  title: 'Bike roubada ou perdida? — Backfindr',
  description: 'Registre sua bicicleta em 30 segundos. Se aparecer um registro parecido no Backfindr, você é avisado.',
  robots: 'noindex',
};

export default function BikeFlowPage() {
  return <BikeFlowClient />;
}
