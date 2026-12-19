'use client';
import { useState } from 'react';
import s from './furtos.module.css';

/** Botão «Copiar texto». Sem medição e sem dado pessoal. O texto também está no HTML (o botão só ajuda a copiar). */
export default function CopiarTexto({ texto }: { texto: string }) {
  const [msg, setMsg] = useState('');
  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setMsg('Texto copiado.'); }
    catch { setMsg('Não deu para copiar sozinho: selecione o texto e copie.'); }
  }
  return (
    <>
      <button type="button" className={`${s.btn} ${s.btnP}`} onClick={copiar}>Copiar texto</button>
      <span className={s.copiado} role="status">{msg}</span>
    </>
  );
}
