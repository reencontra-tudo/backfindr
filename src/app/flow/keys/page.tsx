import type { Metadata } from 'next';
import KeysFlowClient from './client';

export const metadata: Metadata = {
  title: 'Perdeu as chaves? — Backfindr',
  description: 'Registre suas chaves perdidas agora. Se houver um registro parecido de chaves achadas, o Backfindr avisa você.',
  robots: 'noindex',
};

export default function KeysFlowPage() {
  return <KeysFlowClient />;
}
