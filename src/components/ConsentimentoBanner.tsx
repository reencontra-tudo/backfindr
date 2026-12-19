'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { consentimentoAtivo, EVENTO_CONSENTIMENTO, gravarEscolha, lerEscolha, medicaoPermitida, type EscolhaConsentimento } from '@/lib/consentimento';

/** Hook: a medição não essencial está permitida agora? (reage à escolha feita no banner). Sem a variável de consentimento, sempre true. */
export function useMedicaoPermitida(): boolean {
  const ativo = consentimentoAtivo();
  const [permitida, setPermitida] = useState<boolean>(!ativo);
  useEffect(() => {
    if (!ativo) return;
    const atualiza = () => setPermitida(medicaoPermitida(true, lerEscolha()));
    atualiza();
    window.addEventListener(EVENTO_CONSENTIMENTO, atualiza);
    return () => window.removeEventListener(EVENTO_CONSENTIMENTO, atualiza);
  }, [ativo]);
  return permitida;
}

/** Aviso de cookies com «Aceitar» e «Recusar» do mesmo peso. Só existe com NEXT_PUBLIC_CONSENTIMENTO_ATIVO=1. */
export default function ConsentimentoBanner() {
  const ativo = consentimentoAtivo();
  const [escolha, setEscolha] = useState<EscolhaConsentimento | null | undefined>(undefined);
  const [aberto, setAberto] = useState(false);
  useEffect(() => { if (ativo) setEscolha(lerEscolha()); }, [ativo]);
  if (!ativo || escolha === undefined) return null;

  const escolher = (v: EscolhaConsentimento) => { gravarEscolha(v); setEscolha(v); setAberto(false); };

  if (escolha !== null && !aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} aria-label="Preferências de cookies"
        style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 60, fontSize: 12, padding: '6px 10px', borderRadius: 999, border: '1px solid rgba(255,255,255,.25)', background: 'rgba(10,20,40,.85)', color: '#cbd5e1', cursor: 'pointer' }}>
        Cookies
      </button>
    );
  }
  const btn = { flex: 1, minHeight: 44, padding: '10px 14px', borderRadius: 10, fontWeight: 700, cursor: 'pointer', border: '1px solid rgba(255,255,255,.35)', background: 'transparent', color: '#fff' } as const;
  return (
    <div role="dialog" aria-label="Aviso de cookies" aria-live="polite"
      style={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 70, maxWidth: 560, margin: '0 auto', padding: 16, borderRadius: 14, background: '#0b1b36', color: '#e5edf9', border: '1px solid rgba(255,255,255,.2)', boxShadow: '0 10px 30px rgba(0,0,0,.4)' }}>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
        Usamos cookies essenciais para o site funcionar. Com a sua permissão, também usamos ferramentas de medição (Google Analytics, Meta Pixel, Microsoft Clarity e PostHog) para entender como o site é usado. Veja a <Link href="/privacy" style={{ color: '#7dd3c0', textDecoration: 'underline' }}>Política de Privacidade</Link>.
      </p>
      <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
        <button type="button" style={btn} onClick={() => escolher('recusado')}>Recusar</button>
        <button type="button" style={btn} onClick={() => escolher('aceito')}>Aceitar</button>
      </div>
    </div>
  );
}
