import type { Metadata } from 'next';
import VehicleFlowClient from './client';

export const metadata: Metadata = {
  title: 'Veículo roubado ou perdido? — Backfindr',
  description: 'Registre seu carro, moto ou veículo agora. Se aparecer um registro parecido no Backfindr, você é avisado.',
  robots: 'noindex',
};

export default function VehicleFlowPage() {
  return <VehicleFlowClient />;
}
