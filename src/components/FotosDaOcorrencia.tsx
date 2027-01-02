'use client';

// Fotos na edição da ocorrência: ver, incluir (uma por requisição, com a mesma compressão do cadastro) e remover uma específica.
// Cada ação vale na hora; o botão «Salvar» da edição não participa. A lista mostrada é sempre a que o servidor devolveu.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Loader2, Trash2, AlertCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { objectsApi } from '@/lib/api';
import { compressImages } from '@/lib/compressImage';

interface Foto { id: string; url: string }

const detalhe = (e: unknown, padrao: string): string => {
  const r = (e as { response?: { status?: number; data?: { detail?: string } } })?.response;
  if (r?.status === 413) return 'A foto é grande demais para enviar. Escolha uma menor.';
  return r?.data?.detail && r.data.detail !== 'Not found' ? r.data.detail : padrao;
};

const paraDataUri = (arquivo: File) => new Promise<string>((resolve, reject) => {
  const leitor = new FileReader();
  leitor.onload = () => resolve(leitor.result as string);
  leitor.onerror = () => reject(new Error('leitura'));
  leitor.readAsDataURL(arquivo);
});

export default function FotosDaOcorrencia({ objectId }: { objectId: string }) {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [limite, setLimite] = useState(0);
  const [bloqueio, setBloqueio] = useState<string | null>(null);
  const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState('');
  const [paraRemover, setParaRemover] = useState<Foto | null>(null);
  const [removendo, setRemovendo] = useState(false);

  const carregar = useCallback(async (): Promise<boolean> => {
    try {
      const { data } = await objectsApi.listImages(objectId);
      setFotos(data.fotos); setLimite(data.limite); setBloqueio(data.bloqueio); setCarregado(true);
      return true;
    } catch {
      return false;
    }
  }, [objectId]);

  useEffect(() => {
    carregar().then((ok) => { if (!ok) setErro('Não foi possível carregar as fotos. Recarregue a página.'); });
  }, [carregar]);

  const falhou = (mensagem: string) => { setErro(mensagem); toast.error(mensagem); };

  const incluir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const escolhidas = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (escolhidas.length === 0) return;
    setErro('');
    const vagas = limite - fotos.length;
    const arquivos = escolhidas.slice(0, Math.max(vagas, 0));
    const sobraram = escolhidas.length - arquivos.length;
    let enviadas = 0;
    let falha = '';
    setEnviando('Otimizando fotos...');
    try {
      const comprimidas = await compressImages(arquivos);
      // Uma foto por requisição (limite de corpo da Vercel). Na primeira falha, para.
      for (const [i, arquivo] of Array.from(comprimidas.entries())) {
        setEnviando(`Enviando foto ${i + 1} de ${comprimidas.length}...`);
        await objectsApi.uploadImages(objectId, [await paraDataUri(arquivo)]);
        enviadas++;
      }
    } catch (err) {
      falha = detalhe(err, 'Não foi possível enviar a foto.');
    }
    const atualizou = await carregar();
    setEnviando('');
    if (falha) falhou(`${falha} ${enviadas} de ${arquivos.length} foto(s) enviada(s).`);
    else if (sobraram > 0) falhou(`Limite de ${limite} fotos: ${sobraram} foto(s) não foram enviadas.`);
    else toast.success(enviadas === 1 ? 'Foto incluída.' : `${enviadas} fotos incluídas.`);
    if (!atualizou) falhou('Não foi possível atualizar a lista de fotos. Recarregue a página para conferir.');
  };

  const remover = async () => {
    if (!paraRemover) return;
    setRemovendo(true);
    setErro('');
    try {
      await objectsApi.removeImage(objectId, paraRemover.id);
      toast.success('Foto removida.');
    } catch (err) {
      falhou(detalhe(err, 'Não foi possível remover a foto.'));
    }
    const atualizou = await carregar();
    if (!atualizou) falhou('Não foi possível atualizar a lista de fotos. Recarregue a página para conferir.');
    setRemovendo(false);
    setParaRemover(null);
  };

  const cheio = limite > 0 && fotos.length >= limite;

  return (
    <div className="glass rounded-2xl p-5 space-y-4" data-fotos>
      <div className="flex items-center gap-2">
        <Camera className="w-4 h-4 text-brand-400" />
        <h2 className="font-display font-semibold text-white text-sm">Fotos</h2>
        {carregado && <span className="text-xs text-slate-500 ml-auto">{fotos.length} de {limite}</span>}
      </div>

      {erro && (
        <div role="alert" className="flex items-start gap-3 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {erro}
        </div>
      )}
      {bloqueio && <p className="text-slate-400 text-xs">{bloqueio}</p>}

      {!carregado && !erro && <Loader2 className="w-5 h-5 text-brand-400 animate-spin" />}
      {carregado && fotos.length === 0 && <p className="text-slate-500 text-xs">Esta ocorrência ainda não tem fotos.</p>}

      {fotos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {fotos.map((foto, i) => (
            <li key={`${foto.id}-${i}`} className="relative aspect-square rounded-xl overflow-hidden border border-surface-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto.url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
              {!bloqueio && (
                <button
                  type="button"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => setParaRemover(foto)}
                  disabled={!!enviando || removendo}
                  className="absolute top-1 right-1 w-11 h-11 flex items-center justify-center rounded-lg bg-black/70 text-white disabled:opacity-40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {carregado && !bloqueio && (
        cheio ? (
          <p className="text-slate-400 text-xs">Limite de {limite} fotos atingido. Remova uma para incluir outra.</p>
        ) : (
          <>
            <label className={`flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-surface-border text-sm font-medium ${enviando ? 'text-brand-400 cursor-wait' : 'text-slate-300 cursor-pointer hover:border-brand-500/50'}`}>
              {enviando ? <><Loader2 className="w-4 h-4 animate-spin" /> {enviando}</> : <><Plus className="w-4 h-4" /> Incluir fotos</>}
              <input type="file" multiple accept="image/*" onChange={incluir} disabled={!!enviando || removendo} className="hidden" />
            </label>
            <p className="text-slate-500 text-xs">Até {limite} fotos. As fotos são salvas na hora, sem precisar tocar em «Salvar».</p>
          </>
        )
      )}

      {/* No <body>: dentro do cartão («glass» usa backdrop-filter) o `fixed` ficaria preso ao cartão e atrás do balão do assistente. */}
      {paraRemover && createPortal(
        <div role="dialog" aria-modal="true" aria-label="Confirmar remoção da foto" className="fixed inset-0 flex items-center justify-center bg-black/80 px-6" style={{ zIndex: 10000 }}>
          <div className="w-full max-w-xs bg-surface border border-surface-border rounded-2xl p-5 space-y-4">
            <h3 className="font-display font-semibold text-white text-base">Remover esta foto?</h3>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={paraRemover.url} alt="Foto que será removida" className="w-full max-h-48 object-contain rounded-xl" />
            <p className="text-slate-400 text-xs">Ela deixa de aparecer na ocorrência. O arquivo fica guardado por 90 dias.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setParaRemover(null)} disabled={removendo} className="py-3 rounded-xl border border-surface-border text-slate-300 text-sm font-medium">Cancelar</button>
              <button type="button" onClick={remover} disabled={removendo} className="py-3 rounded-xl bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
                {removendo && <Loader2 className="w-4 h-4 animate-spin" />} Remover
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
