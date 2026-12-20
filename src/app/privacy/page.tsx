import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { SECOES_POLITICA } from '@/lib/legal/politica';
import { LINHA_VERSAO } from '@/lib/legal/versao';

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description: 'Saiba como o Backfindr coleta, usa e protege seus dados pessoais. Transparência total sobre privacidade e segurança da informação.',
  alternates: { canonical: 'https://backfindr.com/privacy' },
  openGraph: {
    title: 'Política de Privacidade | Backfindr',
    description: 'Como coletamos, usamos e protegemos seus dados.',
    url: 'https://backfindr.com/privacy',
    type: 'website',
  },
  robots: { index: true, follow: false },
};

export default function PrivacyPage() {
  const sections = SECOES_POLITICA;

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
          <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Política de Privacidade</h1>
          <p className="text-white/30 text-sm" data-versao-legal>{LINHA_VERSAO}</p>
        </div>

        <div className="space-y-8">
          {sections.map(s => (
            <div key={s.titulo} id={s.ancora}>
              <h2 className="text-white font-semibold mb-2">{s.titulo}</h2>
              {s.paragrafos.map((t) => <p key={t} className="text-white/40 text-sm leading-relaxed mb-2">{t}</p>)}
              {s.itens && <ul className="list-disc pl-5 space-y-1.5 mb-2">{s.itens.map((t) => <li key={t} className="text-white/40 text-sm leading-relaxed">{t}</li>)}</ul>}
              {s.depois?.map((t) => <p key={t} className="text-white/40 text-sm leading-relaxed mb-2">{t}</p>)}
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-white/[0.06] flex items-center justify-between">
          <Link href="/terms" className="text-teal-400 hover:text-teal-300 text-sm transition-colors">
            Termos de Uso →
          </Link>
          <Link href="/" className="text-white/30 hover:text-white text-sm transition-colors">
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
