'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft, QrCode, MapPin, Calendar, Tag,
  Share2, Trash2, Edit2, Download, CheckCircle2,
  AlertTriangle, Clock, Package, ExternalLink, Copy, Gift, Zap, Star, Info, Loader2
} from 'lucide-react';
import RecoveredCelebration from '@/components/RecoveredCelebration';
import LocationMap from '@/components/LocationMap';
import BoostRenewalSuggestion from '@/components/BoostRenewalSuggestion';
import BoostAviso, { useBoostConfig, valorDiaDoPlano, trintaMaisBaratoNaTela, ROTULO_MAIS_BARATO } from '@/components/ui/BoostAviso';
import { TEXTO_EFEITO_BOOST, descObjetoAlerta } from '@/lib/boostCopy';
import { VERSAO_AVISO_BOOST, planoDoTipoGravado } from '@/lib/legal/avisoBoost';
import { ocorrenciaForaDoBrasil, MSG_BOOST_FORA_DO_BRASIL } from '@/lib/regiaoBoost';
import ActivityCenterCard from '@/components/object-detail/ActivityCenterCard';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { objectsApi, conversasApi, parseApiError } from '@/lib/api';
import { ImageLightbox, useLightbox } from '@/components/ImageLightbox';
import { RegisteredObject, ObjectStatus } from '@/types';
import Cookies from 'js-cookie';
import { trackQrUsage } from '@/lib/qr/trackQr';
import { enderecoEscaneamento, qrPngDataUrl } from '@/lib/qr/gerarQr';
import { depsDoNavegador, salvarQr } from '@/lib/qr/baixarQr';
import QrTelaCheia from '@/components/QrTelaCheia';
import { boostPermitidoParaStatus } from '@/lib/boostStatus';
import { TEMAS_QR } from '@/lib/qr/temas';
import ObjectThumb from '@/components/ObjectThumb';
import { APP_URL } from '@/lib/constants';
import { camposParaExibir } from '@/lib/camposEspecificos';

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_EMOJI: Record<string, string> = {
  phone: '📱', wallet: '👛', keys: '🔑', bag: '🎒', pet: '🐾',
  bike: '🚲', vehicle: '🚗', document: '📄', jewelry: '💍', electronics: '💻',
  clothing: '👕', other: '📦',
};

const CATEGORY_LABEL: Record<string, string> = {
  phone: 'Celular', wallet: 'Carteira', keys: 'Chaves', bag: 'Bolsa / Mochila',
  pet: 'Pet / Animal', bike: 'Bicicleta', vehicle: 'Veículo', document: 'Documento',
  jewelry: 'Joia / Relógio', electronics: 'Eletrônico', clothing: 'Roupa', other: 'Outro',
};

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  lost:      { label: 'Perdido',    icon: <AlertTriangle className="w-4 h-4" />, color: 'text-red-400',    bg: 'bg-red-500/10 border-red-500/20' },
  found:     { label: 'Achado',     icon: <Package className="w-4 h-4" />,       color: 'text-brand-400',  bg: 'bg-brand-500/10 border-brand-500/20' },
  returned:  { label: 'Recuperado', icon: <CheckCircle2 className="w-4 h-4" />,  color: 'text-green-400',  bg: 'bg-green-500/10 border-green-500/20' },
  stolen:    { label: 'Roubado',    icon: <Clock className="w-4 h-4" />,         color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' },
  protected: { label: 'Protegido',  icon: <CheckCircle2 className="w-4 h-4" />,  color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/20' },
  // 'archived' setado só pela moderação (denúncia/ocultação) — adicionado
  // em 25/08/2026 pra não cair no fallback STATUS_CONFIG.lost e mostrar um
  // objeto oculto como se ainda estivesse "Perdido" pro dono.
  archived:  { label: 'Arquivado',  icon: <Info className="w-4 h-4" />,          color: 'text-white/40',   bg: 'bg-white/5 border-white/10' },
};


// ─── QR Code component ────────────────────────────────────────────────────────

function QRCodeDisplay({ code, title, status, objectId }: { code: string; title: string; status: string; objectId?: string }) {
  const isLost = status === 'lost' || status === 'stolen';
  const isProtected = status === 'protected';
  const scanUrl = enderecoEscaneamento(APP_URL, code);
  const [theme, setTheme] = useState<'dark'|'light'|'teal'>('dark');
  const [size, setSize] = useState<'85x55'|'50x50'|'a4'>('85x55');
  const [showPrintOptions, setShowPrintOptions] = useState(false);

  const themes = {
    dark:  { label: 'Escuro', ...TEMAS_QR.escuro, border: '#14b8a6', cardBg: '#0f172a', cardText: '#ffffff', cardSub: '#94a3b8', cardBrand: '#14b8a6' },
    light: { label: 'Claro',  ...TEMAS_QR.claro, border: '#0f172a', cardBg: '#ffffff', cardText: '#0f172a', cardSub: '#475569', cardBrand: '#0f172a' },
    teal:  { label: 'Teal',   ...TEMAS_QR.teal, border: '#0d9488', cardBg: '#14b8a6', cardText: '#ffffff', cardSub: '#ccfbf1', cardBrand: '#ffffff' },
  };
  const sizes = {
    '85x55': { label: 'Cartao (85x55mm)', desc: 'Padrao cartao de visita' },
    '50x50': { label: 'Adesivo (50x50mm)', desc: 'Ideal para colar no objeto' },
    'a4':    { label: 'Folha A4 (4 etiquetas)', desc: 'Imprima 4 de uma vez' },
  };
  const t = themes[theme];
  // QR gerado aqui, sem serviço de terceiros; o endereço é o mesmo de sempre (scanUrl) e as cores seguem o tema escolhido.
  const [qrImageUrl, setQrImageUrl] = useState<string>('');
  useEffect(() => {
    let vivo = true;
    qrPngDataUrl(scanUrl, { tamanho: 480, fg: t.fg, bg: t.bg }).then((u) => { if (vivo) setQrImageUrl(u); }).catch(() => { if (vivo) setQrImageUrl(''); });
    return () => { vivo = false; };
  }, [scanUrl, t.fg, t.bg]);

  const copyLink = () => { navigator.clipboard.writeText(scanUrl); toast.success('Link copiado!'); };
  const [qrTelaCheia, setQrTelaCheia] = useState(false);
  // Blob + createObjectURL, folha de compartilhamento ou tela cheia (src/lib/qr/baixarQr.ts). Roda dentro do toque.
  const downloadQR = async () => {
    if (!qrImageUrl) { toast.error('O QR Code ainda não ficou pronto. Tente de novo em instantes.'); return; }
    const r = await salvarQr(qrImageUrl, code, title, depsDoNavegador());
    if (r === 'tela') setQrTelaCheia(true);
    if (r !== 'cancelado') trackQrUsage(objectId, 'qr_downloaded', 'png');
  };
  const shareWhatsApp = () => {
    const msg = isProtected
      ? `Colei um QR Code do Backfindr no meu ${title}. Se você encontrar, escaneie para me avisar: ${scanUrl}`
      : isLost
        ? `Perdi meu objeto e preciso de ajuda! Se voce viu ou encontrou, acesse: ${scanUrl}`
        : `Encontrei um objeto perdido. Se for seu, acesse: ${scanUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };
  const shareTwitter = () => {
    const msg = isProtected
      ? `Protegi meu ${title} com QR Code do @Backfindr. Se alguem encontrar, basta escanear: ${scanUrl}`
      : isLost
        ? `Perdi meu objeto! Se alguem encontrou, acesse ${scanUrl} #Backfindr #AchouPerdeu`
        : `Encontrei um objeto perdido! Dono, acesse ${scanUrl} #Backfindr`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}`, '_blank');
  };
  const shareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(scanUrl)}`, '_blank');
  };

  const buildPrintHTML = (qrUrl: string) => {
    const baseStyles = `@page{size:85mm 55mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Helvetica Neue',Arial,sans-serif;width:85mm;height:55mm;display:flex;align-items:center;justify-content:center;background:${t.cardBg}}.card{width:83mm;height:53mm;border:1.5px solid ${t.border};border-radius:4mm;display:flex;align-items:center;gap:3mm;padding:3mm 4mm;overflow:hidden}.qr img{width:40mm;height:40mm;display:block}.info{flex:1;overflow:hidden}.brand{font-size:7pt;font-weight:700;color:${t.cardBrand};letter-spacing:.05em;text-transform:uppercase}.title{font-size:9pt;font-weight:700;color:${t.cardText};margin-top:1mm;line-height:1.2;word-break:break-word}.code{font-size:6.5pt;font-family:monospace;color:${t.cardSub};margin-top:2mm;letter-spacing:.08em}.cta{font-size:6pt;color:${t.cardSub};margin-top:1.5mm;line-height:1.3}.url{font-size:6pt;color:${t.cardBrand};font-weight:600;word-break:break-all}`;
    if (size === 'a4') {
      const cardHtml = `<div class="card" style="background:${t.cardBg};border-color:${t.border}"><div class="qr"><img src="${qrUrl}" alt="QR"/></div><div class="info"><div class="brand">Backfindr</div><div class="title">${title}</div><div class="code">${code}</div><div class="cta">Encontrou? Escaneie o QR Code ou acesse:</div><div class="url">${scanUrl}</div></div></div>`;
      return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>@page{size:A4;margin:10mm}*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Helvetica Neue',Arial,sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:8mm}.card{border:1.5px solid;border-radius:4mm;display:flex;align-items:center;gap:3mm;padding:3mm 4mm;overflow:hidden;height:55mm}.qr img{width:40mm;height:40mm;display:block}.info{flex:1;overflow:hidden}.brand{font-size:7pt;font-weight:700;letter-spacing:.05em;text-transform:uppercase}.title{font-size:9pt;font-weight:700;margin-top:1mm;line-height:1.2;word-break:break-word}.code{font-size:6.5pt;font-family:monospace;margin-top:2mm;letter-spacing:.08em}.cta{font-size:6pt;margin-top:1.5mm;line-height:1.3}.url{font-size:6pt;font-weight:600;word-break:break-all}</style></head><body>${cardHtml}${cardHtml}${cardHtml}${cardHtml}</body></html>`;
    }
    if (size === '50x50') {
      return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>@page{size:50mm 50mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Helvetica Neue',Arial,sans-serif;width:50mm;height:50mm;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${t.cardBg};padding:2mm}img{width:30mm;height:30mm;display:block;margin-bottom:1.5mm}.brand{font-size:6pt;font-weight:700;color:${t.cardBrand};letter-spacing:.05em;text-transform:uppercase}.code{font-size:6pt;font-family:monospace;color:${t.cardSub};letter-spacing:.08em}.url{font-size:5pt;color:${t.cardBrand};font-weight:600;word-break:break-all;text-align:center}</style></head><body><img src="${qrUrl}" alt="QR"/><div class="brand">Backfindr</div><div class="code">${code}</div><div class="url">${scanUrl}</div></body></html>`;
    }
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"/><style>${baseStyles}</style></head><body><div class="card"><div class="qr"><img src="${qrUrl}" alt="QR"/></div><div class="info"><div class="brand">Backfindr</div><div class="title">${title}</div><div class="code">${code}</div><div class="cta">Encontrou? Escaneie o QR Code ou acesse:</div><div class="url">${scanUrl}</div></div></div></body></html>`;
  };

  const printLabel = async () => {
    // A janela abre NO toque, antes de qualquer espera: o Safari bloqueia window.open depois de um await. Falha nunca fica em silêncio.
    const printWindow = window.open('', '_blank', 'width=600,height=700');
    if (!printWindow) { toast.error('O navegador bloqueou a janela de impressão. Permita pop-ups para este site ou use «Baixar QR Code».'); return; }
    let qrImpressao: string;
    try { qrImpressao = await qrPngDataUrl(scanUrl, { tamanho: 600, fg: t.fg, bg: t.bg }); }
    catch { printWindow.close(); toast.error('Não foi possível gerar o QR Code para impressão.'); return; }
    printWindow.document.open();
    printWindow.document.write(buildPrintHTML(qrImpressao));
    printWindow.document.close();
    printWindow.onload = () => { printWindow.focus(); printWindow.print(); };
    trackQrUsage(objectId, 'qr_printed', `label_${size}`);
  };

  return (
    <div className="space-y-4">
      {qrTelaCheia && qrImageUrl && <QrTelaCheia src={qrImageUrl} titulo={title} onFechar={() => setQrTelaCheia(false)} />}
      {/* QR centralizado */}
      <div className="flex flex-col items-center gap-3">
        <div className="p-3 bg-surface rounded-xl border border-surface-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrImageUrl || undefined} alt={`QR Code - ${title}`} width={180} height={180} className="rounded-lg w-[160px] h-[160px] sm:w-[180px] sm:h-[180px]" />
        </div>

        {/* Código com botão copiar */}
        <div className="w-full bg-surface rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 border border-surface-border min-w-0">
          <span className="font-mono text-brand-400 text-sm tracking-widest truncate">{code}</span>
          <button onClick={copyLink} className="text-slate-500 hover:text-white transition-colors flex-shrink-0">
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-slate-500 text-xs text-center leading-relaxed">
          {isLost
            ? 'Compartilhe este link ou QR Code com pessoas que possam ter visto o objeto.'
            : 'Cole este QR Code no objeto fisico. Quem escanear iniciara o processo de devolucao.'}
        </p>
      </div>

      {/* Baixar + Copiar link */}
      <div className="flex gap-2 w-full">
        <button onClick={downloadQR} className="flex-1 flex items-center justify-center gap-1.5 glass hover:bg-surface text-slate-300 hover:text-white text-xs font-medium py-2.5 rounded-lg transition-all min-w-0">
          <Download className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">Baixar PNG</span>
        </button>
        <button onClick={copyLink} className="flex-1 flex items-center justify-center gap-1.5 glass hover:bg-surface text-slate-300 hover:text-white text-xs font-medium py-2.5 rounded-lg transition-all min-w-0">
          <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="truncate">Copiar link</span>
        </button>
      </div>

      {/* Compartilhar nas redes */}
      <div className="w-full">
        <p className="text-slate-500 text-xs mb-2 text-center">Compartilhar nas redes</p>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={shareWhatsApp} className="flex flex-col items-center justify-center gap-1 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/20 text-[#25D366] text-xs font-medium py-2.5 rounded-lg transition-all">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current flex-shrink-0"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            <span className="text-[10px]">WhatsApp</span>
          </button>
          <button onClick={shareTwitter} className="flex flex-col items-center justify-center gap-1 bg-black/20 hover:bg-black/40 border border-white/10 text-white/70 hover:text-white text-xs font-medium py-2.5 rounded-lg transition-all">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current flex-shrink-0"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            <span className="text-[10px]">Twitter/X</span>
          </button>
          <button onClick={shareFacebook} className="flex flex-col items-center justify-center gap-1 bg-[#1877F2]/10 hover:bg-[#1877F2]/20 border border-[#1877F2]/20 text-[#1877F2] text-xs font-medium py-2.5 rounded-lg transition-all">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current flex-shrink-0"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            <span className="text-[10px]">Facebook</span>
          </button>
        </div>
      </div>

      {/* Imprimir etiqueta */}
      <div className="w-full">
        <button
          onClick={() => setShowPrintOptions(!showPrintOptions)}
          className="w-full flex items-center justify-center gap-1.5 bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/20 text-brand-400 hover:text-brand-300 text-xs font-medium py-2.5 rounded-lg transition-all"
        >
          <Download className="w-3.5 h-3.5" />
          Imprimir etiqueta
        </button>
        {showPrintOptions && (
          <div className="mt-3 p-4 bg-surface rounded-xl border border-surface-border flex flex-col gap-3">
            <div>
              <p className="text-slate-400 text-xs mb-2 font-medium">Tema da etiqueta</p>
              <div className="flex gap-2">
                {(['dark', 'light', 'teal'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setTheme(k)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium border transition-all ${theme === k ? 'border-brand-400 text-brand-400 bg-brand-500/10' : 'border-white/10 text-slate-400 hover:text-white'}`}
                  >
                    {themes[k].label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-2 font-medium">Tamanho</p>
              <div className="flex flex-col gap-1.5">
                {(['85x55', '50x50', 'a4'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setSize(k)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition-all ${size === k ? 'border-brand-400 text-brand-400 bg-brand-500/10' : 'border-white/10 text-slate-400 hover:text-white'}`}
                  >
                    <span className="font-medium">{sizes[k].label}</span>
                    <span className="text-slate-500">{sizes[k].desc}</span>
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={printLabel}
              className="w-full flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold py-2.5 rounded-lg transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              Imprimir agora
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.lost;
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium ${cfg.color} ${cfg.bg}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

// ─── Banner de "found" ──────────────────────────────────────────────────────
// Item 2 do fechamento do ciclo "Encontrei" (22/08/2026). Antes disso, um
// objeto marcado found ficava só com um chip igual aos outros 4 status, sem
// destaque nenhum — exatamente o "sem pra onde ir" que o Marcos confirmou.
//
// Redesenhado em 25/08/2026 (item 3b do backlog — mitigação de segurança):
// antes, um /notify anônimo (sem NENHUMA autenticação, qualquer um que
// escaneie o QR Code) mudava `status` pra 'found' na hora — status é um
// campo com peso real em todo o resto do app (mapa, matching, filtros).
// Agora /notify só marca `found_pending_confirmation = true`, sem tocar em
// `status` — o sinal fica isolado num campo que só serve pra decidir se
// esse banner aparece, então uma sinalização falsa/mal-intencionada nunca
// contamina o status real do objeto. Isso também elimina a necessidade do
// truque de buscar `previous_status` no evento `owner_notified` só pra
// poder reverter — não tem mais nada pra reverter, só descartar a
// sinalização (`dismissPending`).
// Avisos de quem achou que esperam a decisão do dono (só com a área de mensagens ligada). O objeto NÃO muda por causa deles.
function AvisosAguardando({ objectId }: { objectId: string }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    conversasApi.config().then(({ data }) => (data?.ativo === true ? conversasApi.list('aguardando_voce', objectId) : null))
      .then((r) => { if (r) setIds((r.data?.conversas ?? []).map((c: { id: string }) => c.id)); }).catch(() => {});
  }, [objectId]);
  if (ids.length === 0) return null;
  return (
    <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 sm:p-5" data-avisos-aguardando>
      <p className="text-amber-300 font-display font-semibold text-sm">{ids.length === 1 ? 'Alguém avisou que pode ter encontrado este objeto' : `${ids.length} pessoas avisaram que podem ter encontrado este objeto`}</p>
      <p className="text-white/45 text-xs mt-0.5">Veja o aviso e decida se quer conversar.</p>
      <Link href={ids.length === 1 ? `/dashboard/mensagens/${ids[0]}` : '/dashboard/mensagens'} className="mt-3 inline-flex min-h-[44px] items-center justify-center px-4 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-200 text-sm font-medium">Ver aviso</Link>
    </div>
  );
}

function FoundBanner({
  object,
  onUpdated,
  onConfirmedReturn,
}: {
  object: RegisteredObject;
  onUpdated: (obj: RegisteredObject) => void;
  onConfirmedReturn: () => void;
}) {
  const [loadingAction, setLoadingAction] = useState<'confirm' | 'dismiss' | null>(null);
  const [mensagensAtivas, setMensagensAtivas] = useState(false);
  useEffect(() => { conversasApi.config().then(({ data }) => setMensagensAtivas(data?.ativo === true)).catch(() => {}); }, []);

  const confirmReturn = async () => {
    setLoadingAction('confirm');
    try {
      await objectsApi.update(object.id, { status: 'returned', found_pending_confirmation: false });
      onUpdated({ ...object, status: 'returned' as ObjectStatus, found_pending_confirmation: false });
      onConfirmedReturn();
    } catch (err) {
      toast.error(parseApiError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const dismissPending = async () => {
    setLoadingAction('dismiss');
    try {
      await objectsApi.update(object.id, { found_pending_confirmation: false });
      onUpdated({ ...object, found_pending_confirmation: false });
      toast.success('Sinalização descartada — status do objeto não foi alterado.');
    } catch (err) {
      toast.error(parseApiError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const timeAgo = formatDistanceToNow(
    new Date(object.found_pending_since || object.updated_at),
    { addSuffix: true, locale: ptBR }
  );

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 sm:p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center flex-shrink-0">
          <Package className="w-4 h-4 text-amber-400" />
        </div>
        <div>
          <p className="text-amber-300 font-display font-semibold text-sm">Há uma sinalização de que este objeto foi encontrado</p>
          <p className="text-white/45 text-xs mt-0.5">{timeAgo}{mensagensAtivas ? ' · ' : ''}{mensagensAtivas && <Link href="/dashboard/mensagens" className="underline">Ver em Mensagens</Link>}</p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          onClick={confirmReturn}
          disabled={loadingAction !== null}
          className="flex-1 flex items-center justify-center gap-2 bg-green-500 hover:bg-green-400 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-xl transition-all"
        >
          {loadingAction === 'confirm' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          Confirmar devolução
        </button>
        <button
          onClick={dismissPending}
          disabled={loadingAction !== null}
          className="flex-1 sm:flex-none flex items-center justify-center gap-2 border border-amber-500/25 text-amber-300 hover:bg-amber-500/10 disabled:opacity-60 text-sm font-medium py-2.5 px-4 rounded-xl transition-all"
        >
          {loadingAction === 'dismiss' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Ainda não recebi
        </button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ObjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [showRecoveredModal, setShowRecoveredModal] = useState(false);
  const [obj, setObj] = useState<RegisteredObject | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [boostLoading, setBoostLoading] = useState<string | null>(null);
  const boostCfg = useBoostConfig();
  const aceiteAtivo = boostCfg.aceite; const setAceiteAtivo = boostCfg.setAceite;
  const [escolhaBoost, setEscolhaBoost] = useState<'7d' | '30d' | 'alert' | null>(null);
  const [aceitouBoost, setAceitouBoost] = useState(false);
  const [posterLoading, setPosterLoading] = useState<'square' | 'vertical' | 'a4' | null>(null);
  const [activeBoost, setActiveBoost] = useState<{ id: string; type: string; expires_at: string } | null>(null);
  const { open: openLightbox, close: closeLightbox, lightbox } = useLightbox();

  // Buscar boost ativo do objeto
  useEffect(() => {
    if (!id) return;
    const token = Cookies.get('access_token');
    if (!token) return;
    fetch(`/api/v1/boost?object_id=${id}`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => { if (data.active_boost) setActiveBoost(data.active_boost); })
      .catch(() => {});
  }, [id]);

  // Com o aviso ligado, escolher o plano só abre o aviso + caixa; o pagamento sai pelo botão «Pagar» (handleBoost). Desligado: igual a antes.
  const iniciarBoost = (type: '7d' | '30d' | 'alert') => {
    if (aceiteAtivo) { setEscolhaBoost(type); setAceitouBoost(false); return; }
    handleBoost(type);
  };

  const handleBoost = async (type: '7d' | '30d' | 'alert') => {
    if (aceiteAtivo && !aceitouBoost) { toast.error('Marque a caixa de aceite do Boost para continuar.'); return; }
    const token = Cookies.get('access_token');
    if (!token) { window.location.href = '/auth/login'; return; }
    setBoostLoading(type);
    try {
      const res = await fetch('/api/v1/boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ object_id: id, type, ...(aceiteAtivo && aceitouBoost ? { aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } } : {}) }),
      });
      const data = await res.json();
      if (data.boost) {
        setActiveBoost(data.boost);
        toast.success(data.test_mode ? '🚀 Boost ativado (modo teste)!' : '🚀 Boost ativado!');
      } else if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else if (data.detail || data.error) {
        if (data.codigo === 'aceite_boost_obrigatorio') setAceiteAtivo(true);
        toast.error(data.detail || data.error || 'Erro ao ativar boost.');
      } else {
        toast.error('Erro ao ativar boost. Tente novamente.');
      }
    } catch {
      toast.error('Erro ao ativar boost. Tente novamente.');
    } finally {
      setBoostLoading(null);
    }
  };

  useEffect(() => {
    objectsApi.get(id)
      .then(({ data }) => setObj(data))
      .catch((err) => {
        toast.error(parseApiError(err));
        router.push('/dashboard/objects');
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleDelete = async () => {
    if (!confirm('Tem certeza que deseja excluir este objeto? Esta ação não pode ser desfeita.')) return;
    setDeleting(true);
    try {
      await objectsApi.delete(id);
      toast.success('Objeto excluído.');
      router.push('/dashboard/objects');
    } catch (err) {
      toast.error(parseApiError(err));
      setDeleting(false);
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/scan/${obj?.unique_code}`;
    if (navigator.share) {
      navigator.share({ title: obj?.title, url });
    } else {
      navigator.clipboard.writeText(url);
      toast.success('Link copiado!');
    }
  };

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-4 sm:p-8 w-full max-w-5xl mx-auto">
        <div className="h-8 w-40 bg-surface-border rounded-xl animate-pulse mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-surface-card rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!obj) return null;

  const isPet = obj.category === 'pet';
  const hasPhoto = obj.photos?.length > 0;
  const mainPhoto = hasPhoto ? obj.photos[0] : null;

  const getBoostCopy = () => {
    if (obj.category === 'pet' || obj.category === 'animal') {
      return {
        title: 'Ampliar busca pelo pet',
        desc: 'Seu pet pode estar circulando pela região. O Boost faz o registro aparecer primeiro na página inicial, no feed, nas listas e no mapa.',
      };
    }
    if (obj.category === 'vehicle') {
      return {
        title: 'Aumentar alerta do veículo',
        desc: 'Veículos roubados precisam de divulgação rápida. O Boost faz o registro aparecer primeiro na página inicial, no feed, nas listas e no mapa.',
      };
    }
    if (obj.status === 'stolen') {
      return {
        title: 'Aumentar alerta de roubo',
        desc: 'Quanto mais pessoas souberem, maiores são as chances de alguém reconhecer ou informar algo útil.',
      };
    }
    return {
      title: 'Aumentar alcance da ocorrência',
      desc: 'Destaque sua ocorrência para que mais pessoas vejam no mapa e no feed.',
    };
  };

  return (
    <>
      {lightbox && <ImageLightbox images={lightbox.images} initialIndex={lightbox.index} onClose={closeLightbox} />}

      <div className="w-full max-w-5xl mx-auto overflow-x-hidden">

        {/* ── ZONA 1: HERO ─────────────────────────────────────────────────── */}
        <div className="relative">

          {/* Foto principal — full-width com aspect-ratio 16/9 */}
          {mainPhoto ? (
            <div className="relative w-full aspect-video overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mainPhoto}
                alt={obj.title}
                className="w-full h-full object-cover"
              />
              {/* Gradiente inferior para legibilidade do título */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              {/* Badge de status — canto superior esquerdo */}
              <div className="absolute top-3 left-3">
                <StatusBadge status={obj.status} />
              </div>

              {/* Ações — canto superior direito */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  onClick={handleShare}
                  className="w-8 h-8 bg-black/40 backdrop-blur-sm rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-black/60 transition-all"
                  title="Compartilhar"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
                <Link
                  href={`/dashboard/objects/${id}/edit`}
                  className="w-8 h-8 bg-black/40 backdrop-blur-sm rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-black/60 transition-all"
                  title="Editar"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Link>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="w-8 h-8 bg-black/40 backdrop-blur-sm rounded-lg flex items-center justify-center text-white/80 hover:text-red-400 disabled:opacity-40 hover:bg-black/60 transition-all"
                  title="Excluir"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Título e categoria sobre a foto */}
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Link
                    href="/dashboard/objects"
                    className="w-7 h-7 bg-black/40 backdrop-blur-sm rounded-lg flex items-center justify-center text-white/70 hover:text-white transition-colors flex-shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                  <ObjectThumb category={obj.category} size="sm" className="w-8 h-8 rounded-lg" />
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight break-words drop-shadow-lg">
                    {obj.title}
                  </h1>
                </div>
                <p className="text-white/60 text-xs ml-9">{CATEGORY_LABEL[obj.category] ?? obj.category}</p>
              </div>
            </div>
          ) : (
            /* Sem foto: header compacto */
            <div className="flex items-start justify-between px-4 pt-4 pb-3 gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <Link
                  href="/dashboard/objects"
                  className="w-9 h-9 glass rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-colors flex-shrink-0 mt-0.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <ObjectThumb category={obj.category} size="sm" className="w-9 h-9 rounded-lg" />
                    <h1 className="font-display text-lg sm:text-xl font-bold text-white leading-tight break-words">{obj.title}</h1>
                  </div>
                  <StatusBadge status={obj.status} />
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button onClick={handleShare} className="w-9 h-9 glass rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-colors" title="Compartilhar">
                  <Share2 className="w-4 h-4" />
                </button>
                <Link href={`/dashboard/objects/${id}/edit`} className="w-9 h-9 glass rounded-lg flex items-center justify-center text-slate-400 hover:text-white transition-colors" title="Editar">
                  <Edit2 className="w-4 h-4" />
                </Link>
                <button onClick={handleDelete} disabled={deleting} className="w-9 h-9 glass rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 disabled:opacity-40 transition-colors" title="Excluir">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Thumbnails de fotos adicionais */}
          {obj.photos?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto px-4 py-3 scrollbar-hide bg-surface/50">
              {obj.photos.map((url, i) => (
                <button
                  key={i}
                  onClick={() => openLightbox(obj.photos, i)}
                  className={`relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${i === 0 ? 'border-brand-400' : 'border-transparent hover:border-brand-400/50'}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── ZONA 2 + 3: CORPO ────────────────────────────────────────────── */}
        <div className="p-4 sm:p-6 lg:p-8">

          {/* ── Banner de destaque quando alguém sinalizou "encontrei" (item 2 do
              fechamento do ciclo, 22/08/2026). Gatilho trocado de `status ===
              'found'` pra `found_pending_confirmation` em 25/08/2026 — /notify
              não muda mais `status` sozinho (ver comentário em FoundBanner). ── */}
          <AvisosAguardando objectId={obj.id} />
          {obj.found_pending_confirmation && (
            <div className="mb-5">
              <FoundBanner object={obj} onUpdated={(updated) => setObj(updated)} onConfirmedReturn={() => setShowRecoveredModal(true)} />
            </div>
          )}

          {/* ── Centro de Atividade — visível antes do grid.
              'found' incluído (22/08/2026): os eventos qr_scanned/owner_notified
              conectados no /notify precisam de onde aparecer — antes disso o
              card inteiro ficava escondido justo quando havia atividade nova.
              found_pending_confirmation incluído em 25/08/2026 pelo mesmo
              motivo, já que /notify não muda mais `status` pra 'found'. ── */}
          {(obj.status === 'lost' || obj.status === 'stolen' || obj.status === 'found' || obj.found_pending_confirmation) && (
            <div className="mb-5">
              <ActivityCenterCard object={obj} matchCount={0} scanCount={0} shareCount={0} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

            {/* ── Coluna esquerda — conteúdo ── */}
            <div className="lg:col-span-2 space-y-4">

              {/* Descrição */}
              <div className="glass rounded-2xl p-4 sm:p-5">
                <h2 className="font-display font-semibold text-white text-sm mb-3">Descrição</h2>
                <p className="text-slate-300 text-sm leading-relaxed break-words">{obj.description}</p>

                {/* Informações básicas — unificadas no mesmo card */}
                <div className="mt-4 pt-4 border-t border-surface-border space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <Tag className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    <span className="text-slate-400 flex-shrink-0">Categoria</span>
                    <span className="text-slate-200 ml-auto text-right">{CATEGORY_LABEL[obj.category] ?? obj.category}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    <span className="text-slate-400 flex-shrink-0">Registrado em</span>
                    <span className="text-slate-200 ml-auto text-right">
                      {format(new Date(obj.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    </span>
                  </div>
                  {obj.location?.address && (
                    <div className="flex items-start gap-3 text-sm">
                      <MapPin className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                      <span className="text-slate-400 flex-shrink-0">Local</span>
                      <span className="text-slate-200 ml-auto text-right break-words max-w-[55%]">{obj.location.address}</span>
                    </div>
                  )}
                  {/* Campos específicos da categoria (visão do TITULAR: todos, com rótulo em português; os sensíveis levam o aviso «só você vê»). */}
                  {(() => {
                    const campos = camposParaExibir(obj.category, obj.campos_especificos ?? null, { publico: false });
                    if (campos.length === 0) return null;
                    return (
                      <div className="pt-3 mt-1 border-t border-surface-border space-y-3" data-campos-titular>
                        {campos.map((c) => (
                          <div key={c.chave} className="flex items-start gap-3 text-sm">
                            <Info className="w-4 h-4 text-brand-400 flex-shrink-0 mt-0.5" />
                            <span className="text-slate-400 flex-shrink-0">{c.rotulo}</span>
                            <span className="text-slate-200 ml-auto text-right font-medium break-words max-w-[55%]">
                              {c.valor}
                              {c.sensivel && <span className="block text-[11px] font-normal text-slate-500">🔒 só você vê</span>}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Pet details */}
              {isPet && (obj.pet_species || obj.pet_breed || obj.pet_color || obj.pet_microchip) && (
                <div className="glass rounded-2xl p-4 sm:p-5">
                  <h2 className="font-display font-semibold text-white text-sm mb-4 flex items-center gap-2">
                    🐾 Informações do Pet
                  </h2>
                  <div className="grid grid-cols-2 gap-4">
                    {obj.pet_species && (
                      <div>
                        <p className="text-slate-500 text-xs mb-0.5">Espécie</p>
                        <p className="text-slate-200 text-sm capitalize">{obj.pet_species}</p>
                      </div>
                    )}
                    {obj.pet_breed && (
                      <div>
                        <p className="text-slate-500 text-xs mb-0.5">Raça</p>
                        <p className="text-slate-200 text-sm">{obj.pet_breed}</p>
                      </div>
                    )}
                    {obj.pet_color && (
                      <div>
                        <p className="text-slate-500 text-xs mb-0.5">Cor</p>
                        <p className="text-slate-200 text-sm">{obj.pet_color}</p>
                      </div>
                    )}
                    {obj.pet_microchip && (
                      <div>
                        <p className="text-slate-500 text-xs mb-0.5">Microchip</p>
                        <p className="text-slate-200 text-sm font-mono break-all">{obj.pet_microchip}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Recompensa */}
              {obj.reward_amount && obj.reward_amount > 0 && (
                <div className="glass rounded-2xl p-4 sm:p-5 border border-yellow-500/20 bg-yellow-500/5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center flex-shrink-0">
                      <Gift className="w-5 h-5 text-yellow-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-yellow-400 font-semibold text-sm">Recompensa oferecida</p>
                      <p className="text-white font-bold text-xl">
                        R$ {obj.reward_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                      {obj.reward_description && (
                        <p className="text-slate-400 text-xs mt-1 break-words">{obj.reward_description}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Mapa */}
              {obj.location?.lat && obj.location?.lng && (
                <div className="glass rounded-2xl overflow-hidden">
                  <LocationMap
                    lat={obj.location.lat}
                    lng={obj.location.lng}
                    title={obj.title}
                    address={obj.location.address}
                  />
                </div>
              )}
            </div>

            {/* ── Coluna direita — ações ── */}
            <div className="space-y-4">

              {/* ── ZONA 2: AÇÕES URGENTES ── */}

              {/* Baixar Pôster */}
              <div className="glass rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Download className="w-4 h-4 text-blue-400" />
                  <h3 className="font-display font-semibold text-white text-sm">Baixar Pôster</h3>
                </div>
                <p className="text-slate-500 text-xs mb-4 leading-relaxed">
                  Imprima e compartilhe o pôster do seu objeto em locais públicos.
                </p>
                <div className="flex flex-col gap-2">

                  {/* Quadrado e Vertical: download direto */}
                  {(['square', 'vertical'] as const).map((fmt) => {
                    const LABELS = {
                      square:   'Quadrado (1080×1080)',
                      vertical: 'Vertical (1080×1920)',
                    };
                    return (
                      <button
                        key={fmt}
                        disabled={posterLoading !== null}
                        onClick={async () => {
                          setPosterLoading(fmt);
                          try {
                            const url = objectsApi.getPosterUrl(id, fmt);
                            const res = await fetch(url);
                            if (!res.ok) throw new Error();
                            const blob = await res.blob();
                            const blobUrl = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = blobUrl;
                            link.download = `cartaz-${obj.unique_code}-${fmt}.png`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
                            toast.success(`Pôster ${LABELS[fmt]} baixado!`);
                          } catch {
                            toast.error('Erro ao gerar pôster. Tente novamente.');
                          } finally {
                            setPosterLoading(null);
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-400 hover:text-blue-300 text-xs font-medium py-2.5 rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {posterLoading === fmt
                          ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Gerando pôster…</>
                          : <><Download className="w-3.5 h-3.5" /> {LABELS[fmt]}</>}
                      </button>
                    );
                  })}

                  {/* A4 Retrato: 3 ações */}
                  <div className="pt-1">
                    <p className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-2">A4 Retrato — Impressão</p>
                    <div className="grid grid-cols-3 gap-2">

                      {/* 1. Baixar PNG */}
                      <button
                        disabled={posterLoading !== null}
                        onClick={async () => {
                          setPosterLoading('a4');
                          try {
                            const url = objectsApi.getPosterUrl(id, 'a4');
                            const res = await fetch(url);
                            if (!res.ok) throw new Error();
                            const blob = await res.blob();
                            const blobUrl = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = blobUrl;
                            link.download = `cartaz-${obj.unique_code}-a4.png`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
                            toast.success('Pôster A4 baixado!');
                            trackQrUsage(id, 'qr_downloaded', 'poster_a4_png');
                          } catch {
                            toast.error('Erro ao gerar pôster. Tente novamente.');
                          } finally {
                            setPosterLoading(null);
                          }
                        }}
                        className="flex flex-col items-center justify-center gap-1.5 py-3 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-400 hover:text-blue-300 text-xs font-medium rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {posterLoading === 'a4'
                          ? <><Loader2 className="w-4 h-4 animate-spin" /><span className="text-[10px]">Gerando…</span></>
                          : <><Download className="w-4 h-4" /><span className="text-[10px]">Baixar PNG</span></>}
                      </button>

                      {/* 2. Enviar pelo WhatsApp */}
                      <button
                        disabled={posterLoading !== null}
                        onClick={() => {
                          const posterUrl = objectsApi.getPosterUrl(id, 'a4');
                          const msg = `Aqui está o cartaz A4 para imprimir:\n${posterUrl}\n\nEscaneie o QR Code para ver mais detalhes sobre o objeto.`;
                          window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
                        }}
                        className="flex flex-col items-center justify-center gap-1.5 py-3 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/20 text-[#25D366] hover:text-[#1aab52] text-xs font-medium rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current flex-shrink-0">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        <span className="text-[10px]">WhatsApp</span>
                      </button>

                      {/* 3. Abrir para imprimir (desktop) */}
                      <button
                        disabled={posterLoading !== null}
                        onClick={() => {
                          const posterUrl = objectsApi.getPosterUrl(id, 'a4');
                          const win = window.open('', '_blank');
                          if (!win) { toast.error('Permita popups para usar esta função.'); return; }
                          win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Imprimir Cartaz</title><style>*{margin:0;padding:0;box-sizing:border-box}body{background:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh}img{max-width:100%;height:auto;display:block}@media print{body{margin:0}img{width:100%;height:auto}}</style></head><body><img src="${posterUrl}" onload="window.print()" /></body></html>`);
                          win.document.close();
                          trackQrUsage(id, 'qr_printed', 'poster_a4');
                        }}
                        className="flex flex-col items-center justify-center gap-1.5 py-3 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.10] text-slate-400 hover:text-white text-xs font-medium rounded-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span className="text-[10px]">Imprimir</span>
                      </button>

                    </div>
                  </div>

                </div>
              </div>

              {/* QR Code */}
              <div className="glass rounded-2xl p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-4">
                  <QrCode className="w-4 h-4 text-brand-400" />
                  <h3 className="font-display font-semibold text-white text-sm">QR Code</h3>
                </div>
                <QRCodeDisplay code={obj.unique_code} title={obj.title} status={obj.status} objectId={obj.id} />
              </div>

              {/* ── ZONA 3: SECUNDÁRIOS ── */}

              {/* CTA especial para objetos PROTEGIDOS — "algo aconteceu?" */}
              {obj.status === 'protected' && (
                <div className="glass rounded-2xl p-4 sm:p-5 border border-amber-500/20 bg-amber-500/5">
                  <div className="flex items-start gap-3 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-white text-sm mb-0.5">Algo aconteceu com este objeto?</h3>
                      <p className="text-slate-400 text-xs leading-relaxed">
                        Publique como ocorrência para acionar a rede e o matching de IA.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {([
                      { s: 'lost'   as const, label: 'Perdi este objeto',    icon: <AlertTriangle className="w-4 h-4" />, color: 'border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20' },
                      { s: 'stolen' as const, label: 'Fui roubado',          icon: <Clock className="w-4 h-4" />,         color: 'border-orange-500/40 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20' },
                    ]).map(({ s, label, icon, color }) => (
                      <button
                        key={s}
                        onClick={async () => {
                          try {
                            await objectsApi.update(id, { status: s });
                            setObj((prev) => prev ? { ...prev, status: s } : prev);
                            toast.success(`Publicado como "${s === 'lost' ? 'Perdido' : 'Roubado'}" — a rede foi acionada!`);
                            // Disparar matching em background
                            const token = Cookies.get('access_token');
                            if (token) {
                              fetch(`${process.env.NEXT_PUBLIC_APP_URL ?? ''}/api/v1/matching/run`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                body: JSON.stringify({ object_id: id }),
                              }).catch(() => {});
                            }
                          } catch (err) {
                            toast.error(parseApiError(err));
                          }
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${color}`}
                      >
                        {icon}
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Atualizar status — chips para todos os outros casos */}
              <div className="glass rounded-2xl p-4 sm:p-5">
                <h3 className="font-display font-semibold text-white text-sm mb-3">
                  {obj.status === 'protected' ? 'Outras opções de status' : 'Atualizar status'}
                </h3>
                <div className="flex flex-col gap-2">
                  {(['lost', 'found', 'stolen', 'returned', 'protected'] as const).map((s) => {
                    const cfg = STATUS_CONFIG[s];
                    const active = obj.status === s;
                    return (
                      <button
                        key={s}
                        disabled={active}
                        onClick={async () => {
                          try {
                            await objectsApi.update(id, { status: s });
                            setObj((prev) => prev ? { ...prev, status: s } : prev);
                            if (s === 'returned') {
                              setShowRecoveredModal(true);
                            } else {
                              toast.success(`Status atualizado para ${cfg.label}`);
                              // Se saiu de protected para lost/stolen, dispara matching
                              if ((s === 'lost' || s === 'stolen') && obj.status === 'protected') {
                                const token = Cookies.get('access_token');
                                if (token) {
                                  fetch(`${process.env.NEXT_PUBLIC_APP_URL ?? ''}/api/v1/matching/run`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                    body: JSON.stringify({ object_id: id }),
                                  }).catch(() => {});
                                }
                              }
                            }
                          } catch (err) {
                            toast.error(parseApiError(err));
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-all ${
                          active
                            ? `${cfg.color} ${cfg.bg} border cursor-default font-medium`
                            : 'text-slate-400 hover:text-white hover:bg-surface border border-transparent'
                        }`}
                      >
                        {cfg.icon}
                        {cfg.label}
                        {active && <CheckCircle2 className="w-3.5 h-3.5 ml-auto" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fora do Brasil não há oferta de Boost (um Boost já ativo continua informado) */}
              {boostPermitidoParaStatus(obj.status) && ocorrenciaForaDoBrasil(obj) && (
                <div id="boost" className="glass rounded-2xl p-4 sm:p-5 border border-white/10">
                  <p className="text-slate-300 text-sm">{MSG_BOOST_FORA_DO_BRASIL}</p>
                  {activeBoost && (
                    <p className="text-slate-500 text-xs mt-2">Boost ativo até {new Date(activeBoost.expires_at).toLocaleDateString('pt-BR')}.</p>
                  )}
                </div>
              )}

              {/* Boost — apenas para perdidos/roubados */}
              {boostPermitidoParaStatus(obj.status) && !ocorrenciaForaDoBrasil(obj) && (
                <div id="boost" className="relative overflow-hidden glass rounded-2xl p-4 sm:p-5 border border-amber-500/20 bg-amber-500/5 group">
                  <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity pointer-events-none">
                    <Zap className="w-20 h-20 text-amber-500" />
                  </div>

                  <div className="relative">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="p-1.5 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex-shrink-0">
                        <Zap className="w-3.5 h-3.5 text-white" />
                      </div>
                      <h3 className="font-display font-bold text-white text-sm">
                    {getBoostCopy().title}
                  </h3>
                    </div>
                    <p className="text-slate-400 text-xs mb-4 leading-relaxed">
                      Destaque seu objeto no mapa e no feed para que mais pessoas o vejam.
                    </p>

                    {activeBoost && (
                      <div className="mb-4 px-3 py-2.5 bg-green-500/10 border border-green-500/20 rounded-xl flex items-center gap-3">
                        <div className="relative flex h-2.5 w-2.5 flex-shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                        </div>
                        <div>
                          <p className="text-green-400 text-xs font-bold">Boost Ativo</p>
                          <p className="text-slate-500 text-[10px]">
                            Expira em {new Date(activeBoost.expires_at).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="mb-3 rounded-xl border border-amber-500/20 bg-black/20 p-3">
                      <p className="text-amber-300 text-xs font-semibold mb-1">
                        Quanto antes mais pessoas souberem, melhor.
                      </p>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        O Backfindr não promete recuperação, mas pode ampliar a exposição da sua ocorrência para aumentar as oportunidades de alguém reconhecer, localizar ou informar.
                      </p>
                    </div>
                    <div className="space-y-2">
                      {([
                        { type: '7d'    as const, label: '⚡ Alcance Essencial', price: 'R$ 9,90',  desc: TEXTO_EFEITO_BOOST(7) },
                        // Alerta de Área fora da venda (BOOST_ALERTA_AREA_VENDA_ATIVO): texto e preço seguem guardados (src/lib/boostCopy.ts).
                        ...(boostCfg.alertaVenda ? [{ type: 'alert' as const, label: '🔔 Alerta Regional', price: 'R$ 14,90', desc: boostCfg.alertaProximidade ? descObjetoAlerta({ BOOST_ALERTA_PROXIMIDADE_ATIVO: '1' }) : descObjetoAlerta({}) }] : []),
                        { type: '30d'   as const, label: '⭐ Busca Intensiva',   price: 'R$ 24,90', desc: TEXTO_EFEITO_BOOST(30) },
                      ]).map(b => (
                        <button
                          key={b.type}
                          onClick={() => iniciarBoost(b.type)}
                          disabled={boostLoading === b.type || !!activeBoost}
                          className="w-full flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-slate-800 to-slate-900 border border-slate-700 hover:border-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          <div className="text-left min-w-0">
                            <p className="text-white font-semibold text-xs">{b.label}</p>
                            <p className="text-slate-500 text-[10px]">{b.desc}</p>
                            {valorDiaDoPlano(boostCfg.precos, b.type) && (
                              <p className="text-amber-300/80 text-[10px]" data-testid={`boost-valor-dia-${b.type}`}>
                                {valorDiaDoPlano(boostCfg.precos, b.type)}{b.type === '30d' && trintaMaisBaratoNaTela(boostCfg.precos) ? ` · ${ROTULO_MAIS_BARATO}` : ''}
                              </p>
                            )}
                          </div>
                          <span className="text-amber-400 font-bold text-xs flex-shrink-0 ml-2">
                            {boostLoading === b.type ? (
                              <div className="w-3.5 h-3.5 border border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                            ) : b.price}
                          </span>
                        </button>
                      ))}
                    </div>
                    {aceiteAtivo && escolhaBoost && (
                      <div className="mt-3 space-y-2">
                        <BoostAviso plano={escolhaBoost} aceito={aceitouBoost} onChange={setAceitouBoost} />
                        <button
                          onClick={() => handleBoost(escolhaBoost)}
                          disabled={!aceitouBoost || boostLoading === escolhaBoost}
                          className="w-full p-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                          data-testid="boost-pagar"
                        >
                          {boostLoading === escolhaBoost ? 'Abrindo o pagamento...' : 'Ir para o pagamento'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Banner de renovação de boost ── */}
        {activeBoost && !ocorrenciaForaDoBrasil(obj) && (
          <BoostRenewalSuggestion
            objectId={id}
            activeBoost={activeBoost}
            onRenew={() => { const plano = planoDoTipoGravado(activeBoost.type, boostCfg.alertaVenda); if (plano) iniciarBoost(plano); else toast.error('Não foi possível renovar este Boost. Escolha um plano acima.'); }}
          />
        )}

        {/* ── Modal de Celebração — Objeto Recuperado ── */}
        {showRecoveredModal && obj && (
          <RecoveredCelebration
            objectTitle={obj.title}
            objectEmoji={CATEGORY_EMOJI[obj.category] ?? '📦'}
            objectCode={obj.unique_code}
            mode="modal"
            onClose={() => setShowRecoveredModal(false)}
          />
        )}
      </div>
    </>
  );
}
