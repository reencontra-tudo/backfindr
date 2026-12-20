'use client';
import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Cookies from 'js-cookie';
import { MSG_BOOST_FORA_DO_BRASIL } from '@/lib/regiaoBoost';
import BoostAviso, { useBoostConfig, valorDiaDoPlano, trintaMaisBaratoNaTela, ROTULO_MAIS_BARATO } from '@/components/ui/BoostAviso';
import { descBilling30d, descBillingAlerta, TEXTO_EFEITO_BOOST } from '@/lib/boostCopy';
import { VERSAO_AVISO_BOOST, type PlanoBoost } from '@/lib/legal/avisoBoost';
import { carregarOcorrenciasParaBoost, type OcorrenciaDoBoost } from '@/lib/boostOcorrencias';
import {
  Zap, ArrowRight, Loader2, CreditCard,
  Calendar, AlertTriangle, Building2, Gift, Clock, Shield,
  ExternalLink, RefreshCw, Package, X
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/hooks/useAuth';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { modoCrescimento } from '@/lib/modoCrescimento';

// ─── Types ────────────────────────────────────────────────────────────────────
interface BillingData {
  plan: string;
  plan_expires_at: string | null;
  provider: 'mercadopago' | 'stripe' | null;
  subscription_id: string | null;
  is_cancelled: boolean;
  subscription_history: Array<{
    provider: string;
    plan_id: string;
    status: string;
    current_period_start: string;
    current_period_end: string;
    created_at: string;
  }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const PLAN_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; price: string }> = {
  free:     { label: 'Gratuito',  icon: <Gift className="w-5 h-5" />,      color: 'text-white/60',   price: 'R$ 0/mês' },
  pro:      { label: 'Pro',       icon: <Zap className="w-5 h-5" />,       color: 'text-teal-400',   price: 'R$ 29,00/mês' },
  business: { label: 'Business',  icon: <Building2 className="w-5 h-5" />, color: 'text-yellow-400', price: 'R$ 149,90/mês' },
};

const PROVIDER_LABEL: Record<string, string> = {
  mercadopago: 'Mercado Pago',
  stripe:      'Stripe',
};

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  active:    { label: 'Ativo',     color: 'text-green-400' },
  cancelled: { label: 'Cancelado', color: 'text-red-400' },
  expired:   { label: 'Expirado',  color: 'text-white/40' },
  pending:   { label: 'Pendente',  color: 'text-yellow-400' },
};

type PacoteBoost = { type: string; label: string; price: string; desc: string };

// Alerta de Área fora da venda (BOOST_ALERTA_AREA_VENDA_ATIVO): só entra na lista com a chave ligada; texto e preço seguem guardados (src/lib/boostCopy.ts).
const pacotesBoost = (alertaVenda: boolean, alertaProximidade: boolean): PacoteBoost[] => [
  { type: '7d',    label: 'Boost 7 dias',   price: 'R$ 9,90',  desc: TEXTO_EFEITO_BOOST(7) },
  { type: '30d',   label: 'Boost 30 dias',  price: 'R$ 24,90', desc: alertaProximidade ? descBilling30d({ BOOST_ALERTA_PROXIMIDADE_ATIVO: '1' }) : descBilling30d({}) },
  ...(alertaVenda ? [{ type: 'alert', label: 'Alerta de Área', price: 'R$ 14,90', desc: alertaProximidade ? descBillingAlerta({ BOOST_ALERTA_PROXIMIDADE_ATIVO: '1' }) : descBillingAlerta({}) }] : []),
];

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—';
  try {
    return format(new Date(dateStr), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  } catch {
    return dateStr;
  }
}

// ─── Main content ─────────────────────────────────────────────────────────────
function BillingContent() {
  const { fetchMe } = useAuthStore();
  const searchParams = useSearchParams();
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgradeLoading, setUpgradeLoading] = useState<string | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  // Boost state
  const [boostStep, setBoostStep] = useState<null | PacoteBoost>(null);
  const [lostObjects, setLostObjects] = useState<OcorrenciaDoBoost[]>([]);
  const [loadingObjects, setLoadingObjects] = useState(false);
  const [boostLoading, setBoostLoading] = useState<string | null>(null);
  const boostCfg = useBoostConfig();
  const aceiteAtivo = boostCfg.aceite; const setAceiteAtivo = boostCfg.setAceite;
  const [aceitouBoost, setAceitouBoost] = useState(false);
  const [soForaDoBrasil, setSoForaDoBrasil] = useState(false);
  const [erroLista, setErroLista] = useState(false);

  const fetchBilling = () => {
    const token = Cookies.get('access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    fetch('/api/v1/billing', {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => setBilling(data.data || data))
      .catch(() => toast.error('Erro ao carregar dados de cobrança'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (searchParams.get('success') === 'true' || searchParams.get('type') === 'plan') {
      toast.success('Upgrade realizado com sucesso! Bem-vindo ao Pro 🎉');
      fetchMe();
    }
    fetchBilling();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpgrade = async (planSlug: string) => {
    const token = Cookies.get('access_token');
    if (!token) { window.location.href = '/auth/login'; return; }
    setUpgradeLoading(planSlug);
    try {
      const res = await fetch('/api/v1/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'upgrade', plan_slug: planSlug }),
      });
      const data = await res.json();
      const url = data.data?.url || data.url;
      if (url) {
        window.location.href = url;
      } else {
        toast.error(data.error || 'Erro ao iniciar checkout');
      }
    } catch {
      toast.error('Erro ao processar. Tente novamente.');
    } finally {
      setUpgradeLoading(null);
    }
  };

  const handleCancel = async () => {
    const token = Cookies.get('access_token');
    if (!token) return;
    setCancelLoading(true);
    try {
      const res = await fetch('/api/v1/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'cancel' }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Assinatura cancelada. Você terá acesso até o fim do período pago.');
        setShowCancelConfirm(false);
        fetchBilling();
        fetchMe();
      } else {
        toast.error(data.error || 'Erro ao cancelar assinatura');
      }
    } catch {
      toast.error('Erro ao cancelar. Tente novamente.');
    } finally {
      setCancelLoading(false);
    }
  };

  // ── Boost handlers ──────────────────────────────────────────────────────────
  const openBoostSelector = async (pkg: PacoteBoost) => {
    setBoostStep(pkg);
    setAceitouBoost(false);
    if (lostObjects.length > 0) return;
    setLoadingObjects(true);
    setErroLista(false);
    const token = Cookies.get('access_token');
    if (!token) { setLoadingObjects(false); return; }
    try {
      const { ocorrencias, soForaDoBrasil: soFora } = await carregarOcorrenciasParaBoost(token);
      setLostObjects(ocorrencias);
      setSoForaDoBrasil(soFora);
    } catch {
      setErroLista(true);
      toast.error('Erro ao carregar objetos');
    } finally {
      setLoadingObjects(false);
    }
  };

  const handleBoostObject = async (objectId: string) => {
    if (!boostStep) return;
    if (aceiteAtivo && !aceitouBoost) { toast.error('Marque a caixa de aceite do Boost para continuar.'); return; }
    const token = Cookies.get('access_token');
    if (!token) { window.location.href = '/auth/login'; return; }
    setBoostLoading(objectId);
    try {
      const res = await fetch('/api/v1/boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ object_id: objectId, type: boostStep.type, ...(aceiteAtivo && aceitouBoost ? { aceite_boost: { aceito: true, versao: VERSAO_AVISO_BOOST } } : {}) }),
      });
      const data = await res.json();
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else if (data.boost) {
        toast.success('Boost ativado com sucesso!');
        setBoostStep(null);
      } else {
        if (data.codigo === 'aceite_boost_obrigatorio') setAceiteAtivo(true);
        toast.error(data.detail || data.error || 'Erro ao ativar boost');
      }
    } catch {
      toast.error('Erro ao processar. Tente novamente.');
    } finally {
      setBoostLoading(null);
    }
  };

  const planCfg = PLAN_CONFIG[billing?.plan || 'free'] || PLAN_CONFIG.free;
  const isPaid = billing?.plan && billing.plan !== 'free';
  const isActive = isPaid && !billing?.is_cancelled;

  // ── Loading skeleton ────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-8 max-w-2xl space-y-4">
        <div className="h-8 w-48 bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-40 bg-white/[0.03] rounded-2xl animate-pulse" />
        <div className="h-32 bg-white/[0.03] rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-2xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-white">Plano e Cobrança</h1>
        <p className="text-white/40 text-sm mt-0.5">Gerencie sua assinatura e histórico de pagamentos</p>
      </div>

      {/* Plano atual */}
      <div className={`border rounded-2xl p-6 mb-5 ${
        billing?.plan === 'business' ? 'border-yellow-500/30 bg-yellow-500/[0.03]' :
        billing?.plan === 'pro'      ? 'border-teal-500/30 bg-teal-500/[0.04]' :
                                       'border-white/[0.08] bg-white/[0.02]'
      }`}>
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              billing?.plan === 'pro'      ? 'bg-teal-500/20 text-teal-400' :
              billing?.plan === 'business' ? 'bg-yellow-500/20 text-yellow-400' :
                                             'bg-white/[0.06] text-white/40'
            }`}>
              {planCfg.icon}
            </div>
            <div>
              <p className={`font-semibold text-base ${planCfg.color}`}>
                Plano {planCfg.label}
              </p>
              <p className="text-white/40 text-xs mt-0.5">{planCfg.price}</p>
            </div>
          </div>
          <span className={`text-xs font-bold px-3 py-1.5 rounded-full border ${
            isActive              ? 'bg-green-500/10 text-green-400 border-green-500/20' :
            billing?.is_cancelled ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                                    'bg-white/[0.06] text-white/40 border-white/[0.08]'
          }`}>
            {isActive ? 'Ativo' : billing?.is_cancelled ? 'Cancelado' : 'Gratuito'}
          </span>
        </div>

        {/* Detalhes da assinatura */}
        {isPaid && (
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Calendar className="w-3.5 h-3.5 text-white/30" />
                <span className="text-white/40 text-xs">
                  {billing?.is_cancelled ? 'Acesso até' : 'Renova em'}
                </span>
              </div>
              <p className="text-white text-sm font-medium">
                {formatDate(billing?.plan_expires_at || null)}
              </p>
            </div>
            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <CreditCard className="w-3.5 h-3.5 text-white/30" />
                <span className="text-white/40 text-xs">Provedor</span>
              </div>
              <p className="text-white text-sm font-medium">
                {billing?.provider ? PROVIDER_LABEL[billing.provider] : '—'}
              </p>
            </div>
          </div>
        )}

        {/* Aviso de cancelamento */}
        {billing?.is_cancelled && billing.plan_expires_at && (
          <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2.5 mb-4">
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-300 text-xs">
              Sua assinatura foi cancelada. Você terá acesso ao plano {planCfg.label} até {formatDate(billing.plan_expires_at)}.
            </p>
          </div>
        )}

        {/* Ações para plano pago ativo */}
        {isActive && !showCancelConfirm && (
          <button
            onClick={() => setShowCancelConfirm(true)}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-white/[0.06] hover:border-red-500/20 hover:bg-red-500/5 text-white/40 hover:text-red-400 text-sm transition-all"
          >
            <span>Cancelar assinatura</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {/* Confirmação de cancelamento */}
        {showCancelConfirm && (
          <div className="border border-red-500/20 bg-red-500/5 rounded-xl p-4">
            <p className="text-white text-sm font-medium mb-1">Confirmar cancelamento?</p>
            <p className="text-white/40 text-xs mb-4">
              Você continuará com acesso ao plano {planCfg.label} até {formatDate(billing?.plan_expires_at || null)}.
              Após essa data, sua conta voltará para o plano Gratuito.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                disabled={cancelLoading}
                className="flex-1 flex items-center justify-center gap-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 text-sm font-medium py-2 rounded-lg transition-all disabled:opacity-50"
              >
                {cancelLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Sim, cancelar'}
              </button>
              <button
                onClick={() => setShowCancelConfirm(false)}
                className="flex-1 py-2 rounded-lg border border-white/[0.08] text-white/50 hover:text-white text-sm transition-all"
              >
                Manter plano
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Aviso sobre Pix */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 mb-5 flex items-start gap-3">
        <Clock className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-blue-300 text-sm font-medium">Pagamento via Pix</p>
          <p className="text-blue-300/60 text-xs">
            A confirmação do Pix costuma levar de 1 a 5 minutos. Se você já pagou e o plano ainda não mudou, não se preocupe, o sistema atualizará automaticamente em breve.
          </p>
        </div>
      </div>

      {/* Upgrade (apenas para free ou cancelado). MODO CRESCIMENTO (PL-01): escondido; contas com plano pago continuam vendo o próprio plano. */}
      {!modoCrescimento() && (!isPaid || billing?.is_cancelled) && (
        <div className="border border-teal-500/20 bg-teal-500/[0.03] rounded-2xl p-6 mb-5">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 flex items-center justify-center flex-shrink-0">
              <Zap className="w-5 h-5 text-teal-400" />
            </div>
            <div>
              <p className="text-white font-semibold mb-1">Fazer upgrade</p>
              <p className="text-white/40 text-sm">
                {billing?.is_cancelled
                  ? 'Reative sua assinatura para continuar com todos os recursos.'
                  : 'Desbloqueie IA de matching, notificações push e muito mais.'}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {[
              { slug: 'pro',      label: 'Pro',      price: 'R$ 29,00/mês',  desc: '50 objetos · IA · Notificações · Suporte por email', color: 'teal' },
              { slug: 'business', label: 'Business', price: 'R$ 149,90/mês', desc: '500 objetos · Prioritário · 5 usuários · API',        color: 'yellow' },
            ].map(plan => (
              <button
                key={plan.slug}
                onClick={() => handleUpgrade(plan.slug)}
                disabled={!!upgradeLoading}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all disabled:opacity-60 ${
                  plan.color === 'teal'
                    ? 'border-teal-500/30 bg-teal-500/[0.06] hover:bg-teal-500/10 text-teal-300'
                    : 'border-yellow-500/20 bg-yellow-500/[0.04] hover:bg-yellow-500/[0.08] text-yellow-300'
                }`}
              >
                <div className="text-left">
                  <p className="font-semibold text-sm">{plan.label}</p>
                  <p className="text-xs opacity-60 mt-0.5">{plan.desc}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="font-bold text-sm">{plan.price}</span>
                  {upgradeLoading === plan.slug
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <ArrowRight className="w-4 h-4 opacity-60" />
                  }
                </div>
              </button>
            ))}
          </div>
          <p className="text-white/20 text-xs text-center mt-3 flex items-center justify-center gap-1.5">
            <Shield className="w-3 h-3" />
            Pagamento seguro via Mercado Pago · Cancele quando quiser
          </p>
        </div>
      )}

      {/* ── Seção de Boost ─────────────────────────────────────────────────── */}
      <div className="border border-orange-500/20 bg-orange-500/[0.03] rounded-2xl p-6 mb-5">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-orange-500/20 flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-orange-400" />
          </div>
          <div>
            <p className="text-white font-semibold mb-0.5">Boost — Impulsionar publicação</p>
            <p className="text-white/40 text-xs">
              Destaque um objeto perdido no mapa e feed para mais pessoas verem.
              Disponível para todos os planos.
            </p>
          </div>
        </div>

        {/* Seletor de pacote */}
        {!boostStep ? (
          <div className="space-y-2">
            {pacotesBoost(boostCfg.alertaVenda, boostCfg.alertaProximidade).map(pkg => (
              <button
                key={pkg.type}
                onClick={() => openBoostSelector(pkg)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-orange-500/20 bg-orange-500/[0.04] hover:bg-orange-500/10 text-orange-300 transition-all"
              >
                <div className="text-left">
                  <p className="font-semibold text-sm">{pkg.label}</p>
                  <p className="text-orange-400/60 text-xs mt-0.5">{pkg.desc}</p>
                  {valorDiaDoPlano(boostCfg.precos, pkg.type as PlanoBoost) && (
                    <p className="text-orange-300/80 text-xs mt-0.5" data-testid={`boost-valor-dia-${pkg.type}`}>
                      {valorDiaDoPlano(boostCfg.precos, pkg.type as PlanoBoost)}{pkg.type === '30d' && trintaMaisBaratoNaTela(boostCfg.precos) ? ` · ${ROTULO_MAIS_BARATO}` : ''}
                    </p>
                  )}
                </div>
                <span className="font-bold text-sm flex-shrink-0">{pkg.price}</span>
              </button>
            ))}
          </div>
        ) : (
          /* Seletor de objeto */
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-white text-sm font-medium">
                Escolha o objeto para{' '}
                <span className="text-orange-400">{boostStep.label}</span>
              </p>
              <button
                onClick={() => setBoostStep(null)}
                className="text-white/30 hover:text-white/60 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingObjects ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="w-5 h-5 text-orange-400 animate-spin" />
              </div>
            ) : erroLista ? (
              <p className="text-white/40 text-sm text-center py-6">Não foi possível carregar suas ocorrências. Feche e tente novamente.</p>
            ) : lostObjects.length === 0 && soForaDoBrasil ? (
              <p className="text-white/40 text-sm text-center py-6">{MSG_BOOST_FORA_DO_BRASIL}</p>
            ) : lostObjects.length === 0 ? (
              <div className="text-center py-6">
                <Package
 className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-white/40 text-sm">Nenhum objeto perdido ou roubado encontrado.</p>
                <p className="text-white/20 text-xs mt-1">
                  Registre um objeto com status &quot;Perdido&quot; ou &quot;Roubado&quot; para usar o Boost.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {aceiteAtivo && <BoostAviso plano={boostStep.type as PlanoBoost} aceito={aceitouBoost} onChange={setAceitouBoost} />}
                {lostObjects.map(obj => (
                  <button
                    key={obj.id}
                    onClick={() => handleBoostObject(obj.id)}
                    disabled={boostLoading === obj.id || (aceiteAtivo && !aceitouBoost)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-white transition-all disabled:opacity-50"
                  >
                    <div className="text-left">
                      <p className="font-medium text-sm">{obj.title}</p>
                      <p className="text-white/30 text-xs mt-0.5 capitalize">
                        {obj.status === 'lost' ? 'Perdido' : 'Roubado'}
                      </p>
                    </div>
                    {boostLoading === obj.id
                      ? <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
                      : <ArrowRight className="w-4 h-4 text-white/30" />
                    }
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Histórico de assinaturas */}
      {billing?.subscription_history && billing.subscription_history.length > 0 && (
        <div className="border border-white/[0.08] rounded-2xl p-5 mb-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold text-sm">Histórico de assinaturas</h3>
            <button
              onClick={fetchBilling}
              className="text-white/30 hover:text-white/60 transition-colors"
              title="Atualizar"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2">
            {billing.subscription_history.map((sub, i) => {
              const statusCfg = STATUS_LABEL[sub.status] || { label: sub.status, color: 'text-white/40' };
              const planLabel = PLAN_CONFIG[sub.plan_id]?.label || sub.plan_id;
              return (
                <div key={i} className="flex items-center justify-between py-2.5 border-b border-white/[0.04] last:border-0">
                  <div>
                    <p className="text-white text-sm font-medium">Plano {planLabel}</p>
                    <p className="text-white/30 text-xs mt-0.5">
                      {PROVIDER_LABEL[sub.provider] || sub.provider} · {formatDate(sub.current_period_start)}
                    </p>
                  </div>
                  <span className={`text-xs font-semibold ${statusCfg.color}`}>
                    {statusCfg.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Garantias */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        {[
          { icon: <Shield className="w-4 h-4 text-teal-400" />, label: 'Cancele quando quiser' },
          { icon: <Zap className="w-4 h-4 text-teal-400" />,    label: 'Ativação imediata' },
          { icon: <Clock className="w-4 h-4 text-teal-400" />,  label: 'Sem fidelidade' },
        ].map(f => (
          <div key={f.label} className="flex flex-col items-center gap-1.5 p-3 bg-white/[0.02] border border-white/[0.05] rounded-xl text-center">
            {f.icon}
            <p className="text-white/50 text-xs">{f.label}</p>
          </div>
        ))}
      </div>

      {/* Links */}
      <div className="flex items-center justify-between text-sm">
        {!modoCrescimento() ? (
          <Link href="/pricing" className="text-teal-400 hover:text-teal-300 transition-colors flex items-center gap-1">
            Ver todos os planos
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        ) : <span />}
        <a
          href="mailto:suporte@backfindr.com?subject=Dúvida sobre cobrança"
          className="text-white/30 hover:text-white/60 transition-colors"
        >
          Falar com suporte
        </a>
      </div>
    </div>
  );
}

// ─── Page wrapper ─────────────────────────────────────────────────────────────
export default function BillingPage() {
  return (
    <Suspense fallback={
      <div className="p-8 max-w-2xl space-y-4">
        <div className="h-8 w-48 bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-40 bg-white/[0.03] rounded-2xl animate-pulse" />
      </div>
    }>
      <BillingContent />
    </Suspense>
  );
}
