import type { Metadata } from 'next';
import WalletFlowClient from './client';

export const metadata: Metadata = {
  title: 'Perdeu a carteira? — Backfindr',
  description: 'Registre sua carteira perdida agora. Se houver um registro parecido de carteira achada, o Backfindr avisa você.',
  robots: 'noindex',
};

export default function WalletFlowPage() {
  return <WalletFlowClient />;
}
