// Raiz das páginas /furtos-e-roubos. PILOTO ESCONDIDO: `noindex` em todas as páginas (aqui) e no cabeçalho X-Robots-Tag (next.config.js, só para esta raiz).
// Fontes servidas pelo próprio site (next/font baixa no build e serve de /_next/static; o visitante não faz pedido ao Google Fonts).
import type { Metadata } from 'next';
import { Archivo, IBM_Plex_Mono } from 'next/font/google';
import s from '@/components/furtos-roubos/furtos.module.css';

const archivo = Archivo({ subsets: ['latin'], weight: ['500', '700', '800', '900'], variable: '--font-fr', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-fr-mono', display: 'swap' });

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`${s.raiz} ${archivo.variable} ${plexMono.variable}`}>{children}</div>;
}
