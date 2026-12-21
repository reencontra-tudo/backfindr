'use client';
// Imagem do QR Code do objeto + botão «Baixar QR Code» (PNG). Gerado no navegador, sem serviço de terceiros.
// Mesmo endereço de escaneamento e mesma aparência (tema escuro) da tela de detalhes.
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { APP_URL } from '@/lib/constants';
import { enderecoEscaneamento, qrPngDataUrl, QR_TEMA_PADRAO } from '@/lib/qr/gerarQr';
import { trackQrUsage } from '@/lib/qr/trackQr';
import { depsDoNavegador, salvarQr } from '@/lib/qr/baixarQr';
import QrTelaCheia from '@/components/QrTelaCheia';

export default function QrCodeImagem({ code, title, objectId }: { code: string; title: string; objectId?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const [telaCheia, setTelaCheia] = useState(false);

  useEffect(() => {
    let vivo = true;
    setSrc(null); setErro(false);
    qrPngDataUrl(enderecoEscaneamento(APP_URL, code), { tamanho: 480, ...QR_TEMA_PADRAO })
      .then((u) => { if (vivo) setSrc(u); })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [code]);

  // Blob + createObjectURL, folha de compartilhamento ou tela cheia (ver src/lib/qr/baixarQr.ts). Roda dentro do toque.
  const baixar = async () => {
    if (!src) return;
    const r = await salvarQr(src, code, title, depsDoNavegador());
    if (r === 'tela') setTelaCheia(true);
    if (r !== 'cancelado') trackQrUsage(objectId, 'qr_downloaded', 'png');
  };

  return (
    <div className="flex flex-col items-center gap-3" data-testid="qr-sucesso">
      <div className="p-3 bg-[#0f172a] rounded-xl border border-white/10 w-[184px] h-[184px] flex items-center justify-center">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`QR Code - ${title}`} width={160} height={160} className="rounded-lg w-[160px] h-[160px]" />
        ) : erro ? (
          <p className="text-white/50 text-xs text-center px-2">Não foi possível gerar o QR Code agora. Abra a tela do objeto para tentar de novo.</p>
        ) : (
          <div className="w-6 h-6 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
        )}
      </div>
      <button
        onClick={baixar}
        disabled={!src}
        className="w-full flex items-center justify-center gap-2 bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/20 text-teal-300 text-sm font-medium py-2.5 rounded-lg transition-all disabled:opacity-40"
      >
        <Download className="w-4 h-4" />
        Baixar QR Code
      </button>
      {telaCheia && src && <QrTelaCheia src={src} titulo={title} onFechar={() => setTelaCheia(false)} />}
    </div>
  );
}
