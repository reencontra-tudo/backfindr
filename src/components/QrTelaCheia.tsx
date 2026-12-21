'use client';
// Último recurso para salvar o QR: a imagem aberta em tela cheia NA PRÓPRIA PÁGINA (não em outra aba).
// É um <img src> de verdade, para o toque longo do iPhone oferecer «Salvar nas Fotos».
import { X } from 'lucide-react';
import { TEXTO_TELA_CHEIA } from '@/lib/qr/baixarQr';

export default function QrTelaCheia({ src, titulo, onFechar }: { src: string; titulo: string; onFechar: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="QR Code para salvar" data-testid="qr-tela-cheia"
      className="fixed inset-0 z-[100] bg-black/90 flex flex-col items-center justify-center gap-4 p-6">
      <button type="button" onClick={onFechar} aria-label="Fechar" className="absolute top-4 right-4 text-white/80 hover:text-white p-2">
        <X className="w-6 h-6" />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`QR Code - ${titulo}`} className="w-[min(80vw,420px)] h-auto rounded-xl bg-white" />
      <p className="text-white text-sm text-center max-w-xs">{TEXTO_TELA_CHEIA}</p>
    </div>
  );
}
