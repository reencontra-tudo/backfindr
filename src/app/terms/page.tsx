import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { APP_URL } from '@/lib/constants';
import { SECOES_TERMOS } from '@/lib/legal/termos';
import { LINHA_VERSAO } from '@/lib/legal/versao';

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description: 'Leia os Termos de Uso do Backfindr: regras de utilização da plataforma, direitos e responsabilidades dos usuários.',
  alternates: { canonical: `${APP_URL}/terms` },
  openGraph: {
    title: 'Termos de Uso | Backfindr',
    description: 'Regras de utilização da plataforma Backfindr.',
    url: `${APP_URL}/terms`,
    type: 'website',
  },
  robots: { index: true, follow: false },
};

export default function TermsPage() {
  const sections = SECOES_TERMOS;

  return (
    <div className="min-h-screen bg-[#080b0f] text-white">
      <nav className="border-b border-white/[0.06] px-5 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-teal-500 flex items-center justify-center">
            <MapPin className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-white font-semibold text-[15px]">Backfindr</span>
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto px-5 py-12">
        <div className="mb-10">
          <p className="text-teal-500 text-xs uppercase tracking-widest mb-3">Legal</p>
          <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Termos de Uso</h1>
          <p className="text-white/30 text-sm" data-versao-legal>{LINHA_VERSAO}</p>
        </div>

        <div className="space-y-8">
          {sections.map(s => (
            <div key={s.titulo}>
              <h2 className="text-white font-semibold mb-2">{s.titulo}</h2>
              {s.paragrafos.map((t) => <p key={t} className="text-white/40 text-sm leading-relaxed mb-2">{t}</p>)}
              {s.itens && <ul className="list-disc pl-5 space-y-1.5 mb-2">{s.itens.map((t) => <li key={t} className="text-white/40 text-sm leading-relaxed">{t}</li>)}</ul>}
              {s.depois?.map((t) => <p key={t} className="text-white/40 text-sm leading-relaxed mb-2">{t}</p>)}
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-white/[0.06] flex items-center justify-between">
          <Link href="/privacy" className="text-teal-400 hover:text-teal-300 text-sm transition-colors">
            Política de Privacidade →
          </Link>
          <Link href="/" className="text-white/30 hover:text-white text-sm transition-colors">
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
