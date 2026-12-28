'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Users, Package, Zap, Shield, BarChart2,
  Building2, Box, QrCode, Truck, Store, MapPin,
  CreditCard, TrendingUp, Mail, Send, Megaphone,
  FileBarChart, Server, Users2, LogOut, Menu, X,
  ChevronRight, Bell, Activity, LayoutGrid, Palette, MessageSquare, Radar, Newspaper, ExternalLink,
} from 'lucide-react';
import { useAuthStore } from '@/hooks/useAuth';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import AvisoInterruptores from '@/components/colaboradores/AvisoInterruptores';
import { SOCIAL_QUEUE_ATIVA } from '@/lib/socialQueueConfig';

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface AdminStats {
  pending_matches?: number;
  pending_reports?: number;
  pending_public_signals?: number;
}

// ─── Navegação por produto ────────────────────────────────────────────────────
//
// Estrutura: produto → seções → itens
// Cada produto tem uma cor de destaque para identificação visual rápida.
//
const NAV = [
  {
    section: 'Visão Geral',
    color: 'teal',
    items: [
      { href: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard',   badge: null,              superOnly: false },
      { href: '/admin/analytics', icon: BarChart2,       label: 'Analytics',   badge: null,              superOnly: true  },
      { href: '/feed',            icon: Newspaper,       label: 'Feed',        badge: null,              superOnly: false, external: true },
    ],
  },
  {
    section: 'P1 — Backfindr Core',
    color: 'teal',
    items: [
      { href: '/admin/objects',     icon: Package,  label: 'Objetos',      badge: null,              superOnly: false },
      { href: '/admin/users',       icon: Users,    label: 'Usuários',     badge: null,              superOnly: false },
      { href: '/admin/matches',     icon: Zap,      label: 'Matches IA',   badge: 'pending_matches', superOnly: false },
      { href: '/admin/publicacoes', icon: Megaphone,label: 'Publicações',  badge: null,              superOnly: false },
      { href: '/admin/moderacao',   icon: Shield,   label: 'Moderação',    badge: 'pending_reports', superOnly: false },
      { href: '/admin/public-signals', icon: Radar, label: 'Public Signals', badge: 'pending_public_signals', superOnly: false },
    ],
  },
  {
    section: 'P2 — B2B',
    color: 'blue',
    items: [
      { href: '/admin/b2b',        icon: Building2, label: 'Parceiros B2B', badge: null, superOnly: false },
      { href: '/admin/b2b-portal', icon: LayoutGrid,label: 'Portal B2B',    badge: null, superOnly: true  },
    ],
  },
  {
    section: 'P3 — Condomínios',
    color: 'purple',
    items: [
      { href: '/admin/condominios',   icon: Building2, label: 'Condomínios',  badge: null, superOnly: false },
      { href: '/admin/custody',       icon: Box,       label: 'Custódia',     badge: null, superOnly: false },
      { href: '/admin/custody/scan',  icon: QrCode,    label: 'Scanner QR',   badge: null, superOnly: false },
    ],
  },
  {
    section: 'P4 — Delivery',
    color: 'amber',
    items: [
      { href: '/admin/delivery/parceiros', icon: Store,  label: 'Parceiros',  badge: null, superOnly: false },
      { href: '/admin/delivery/entregas',  icon: Truck,  label: 'Entregas',   badge: null, superOnly: false },
      { href: '/admin/delivery/rastreio',  icon: MapPin, label: 'Rastreio',   badge: null, superOnly: false },
    ],
  },
  {
    section: 'Marketing',
    color: 'teal',
    items: [
      { href: '/admin/marketing/leads',      icon: Users,  label: 'Leads',       badge: null, superOnly: false },
      { href: '/admin/marketing/automacao',  icon: Zap,    label: 'Automação',   badge: null, superOnly: false },
      { href: '/admin/marketing/reativacao', icon: Mail,   label: 'Reativação',  badge: null, superOnly: false },
      // «Social Auto» some do menu enquanto a fila está desligada (SOCIAL-01); a página do Social Auto continua existindo.
      ...(SOCIAL_QUEUE_ATIVA ? [{ href: '/admin/social-posts',         icon: Send,   label: 'Social Auto', badge: null, superOnly: false }] : []),
      { href: '/admin/emails',               icon: Mail,   label: 'E-mails',     badge: null, superOnly: false },
      { href: '/admin/marketing/brand',       icon: Palette,        label: 'Brand Book',  badge: null, superOnly: true  },
      { href: '/admin/comunidade',              icon: MessageSquare,  label: 'Comunidade',  badge: null, superOnly: true  },
    ],
  },
  {
    section: 'Financeiro',
    color: 'teal',
    items: [
      { href: '/admin/financeiro', icon: CreditCard,  label: 'Financeiro', badge: null, superOnly: false },
      { href: '/admin/planos',     icon: TrendingUp,  label: 'Planos',     badge: null, superOnly: false },
    ],
  },
  {
    section: 'Sistema',
    color: 'teal',
    items: [
      { href: '/admin/relatorios', icon: FileBarChart, label: 'Relatórios', badge: null, superOnly: false },
      { href: '/admin/sistema',    icon: Server,       label: 'Sistema',    badge: null, superOnly: false },
      { href: '/admin/colaboradores', icon: Users,    label: 'Colaboradores', badge: null, superOnly: false },
      { href: '/admin/equipe',     icon: Users2,       label: 'Equipe',     badge: null, superOnly: true  },
    ],
  },
];

// Cor de destaque por seção de produto
const PRODUCT_ACCENT: Record<string, string> = {
  'P1 — Backfindr Core': 'text-teal-400/60',
  'P2 — B2B':            'text-blue-400/60',
  'P3 — Condomínios':    'text-purple-400/60',
  'P4 — Delivery':       'text-amber-400/60',
};

const PRODUCT_BAR: Record<string, string> = {
  'P1 — Backfindr Core': 'bg-teal-500/30',
  'P2 — B2B':            'bg-blue-500/30',
  'P3 — Condomínios':    'bg-purple-500/30',
  'P4 — Delivery':       'bg-amber-500/30',
};

// ─── Sidebar ──────────────────────────────────────────────────────────────────

function Sidebar({ onClose, stats }: { onClose?: () => void; stats: AdminStats }) {
  const pathname = usePathname();
  const router   = useRouter();
  const { user, logout } = useAuthStore();

  const isSuperAdmin = user?.role === 'super_admin';

  const getBadge = (key: string | null) => {
    if (!key) return 0;
    return (stats as Record<string, number>)[key] ?? 0;
  };

  return (
    <div className="flex flex-col h-full">

      {/* Brand */}
      <div className="px-4 py-3.5 border-b border-white/[0.06] flex items-center justify-between flex-shrink-0">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-teal-500 flex items-center justify-center">
            <Activity className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
          </div>
          <div>
            <span className="text-white font-bold text-[13px] block leading-none tracking-tight">Backfindr</span>
            <span className="text-teal-400/60 text-[9px] font-mono uppercase tracking-widest">Superadmin</span>
          </div>
        </Link>
        {onClose && (
          <button onClick={onClose} className="md:hidden text-white/30 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2.5 py-3 overflow-y-auto space-y-5">
        {NAV.map(({ section, items }) => {
          const visibleItems = items.filter(item => !item.superOnly || isSuperAdmin);
          if (visibleItems.length === 0) return null;

          const isProduct = section.startsWith('P');
          const accent    = PRODUCT_ACCENT[section];
          const bar       = PRODUCT_BAR[section];

          return (
            <div key={section}>
              <div className="flex items-center gap-1.5 px-2.5 mb-1.5">
                {isProduct && <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${bar ?? 'bg-white/10'}`} />}
                <p className={`text-[9px] font-bold uppercase tracking-[0.18em] ${isProduct ? (accent ?? 'text-white/30') : 'text-white/15'}`}>
                  {section}
                </p>
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const { href, icon: Icon, label, badge } = item;
                  const external = 'external' in item && item.external === true;
                  const active     = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
                  const badgeCount = getBadge(badge);
                  if (external) { // atalho para uma página pública: abre em nova aba
                    return (
                      <a key={href} href={href} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] transition-all group text-white/35 hover:text-white/80 hover:bg-white/[0.04]">
                        <Icon className="w-4 h-4 flex-shrink-0 transition-colors text-white/25 group-hover:text-white/50" />
                        <span className="flex-1 font-medium">{label}</span>
                        <ExternalLink className="w-3 h-3 text-white/25" aria-hidden />
                      </a>
                    );
                  }
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] transition-all group ${
                        active
                          ? 'bg-teal-500/12 text-teal-300 border border-teal-500/20'
                          : 'text-white/35 hover:text-white/80 hover:bg-white/[0.04]'
                      }`}
                    >
                      <Icon className={`w-4 h-4 flex-shrink-0 transition-colors ${active ? 'text-teal-400' : 'text-white/25 group-hover:text-white/50'}`} />
                      <span className="flex-1 font-medium">{label}</span>
                      {badgeCount > 0 && (
                        <span className="min-w-[18px] h-[18px] flex items-center justify-center bg-red-500/90 text-white text-[9px] font-bold rounded-full px-1">
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                      {active && !badgeCount && <ChevronRight className="w-3 h-3 text-teal-500/40" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="px-2.5 py-3 border-t border-white/[0.06] space-y-1 flex-shrink-0">
        <div className="flex items-center gap-2.5 px-2.5 py-2 mb-1">
          <div className="w-7 h-7 rounded-full bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-300 text-xs font-bold flex-shrink-0">
            {user?.name?.[0]?.toUpperCase() ?? 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white/70 text-xs font-semibold truncate leading-none">{user?.name ?? 'Admin'}</p>
            <p className="text-teal-400/50 text-[9px] font-mono mt-0.5">
              {isSuperAdmin ? 'Superadmin' : user?.role === 'admin' ? 'Colaborador' : 'Admin B2B'}
            </p>
          </div>
          <div className="w-1.5 h-1.5 bg-green-400 rounded-full flex-shrink-0" />
        </div>

        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-white/25 hover:text-teal-400 hover:bg-teal-500/[0.06] text-xs transition-all"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Ver como usuário</span>
        </Link>

        <button
          onClick={() => logout().then(() => router.push('/auth/login'))}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-white/25 hover:text-red-400 hover:bg-red-500/[0.06] text-xs transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );
}

// ─── Sino de pendências ───────────────────────────────────────────────────────
// Reaproveita o /admin/stats já carregado pelo layout (sem chamada nova).

const BELL_ITEMS: { key: keyof AdminStats; href: string; label: string }[] = [
  { key: 'pending_matches',        href: '/admin/matches',        label: 'Matches para revisar' },
  { key: 'pending_reports',        href: '/admin/moderacao',      label: 'Denúncias para moderar' },
  { key: 'pending_public_signals', href: '/admin/public-signals', label: 'Public Signals pendentes' },
];

function BellMenu({ stats, total }: { stats: AdminStats; total: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Fecha ao navegar
  useEffect(() => { setOpen(false); }, [pathname]);

  // Fecha ao clicar fora e com Esc (só enquanto aberto)
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-label={total > 0 ? `Pendências: ${total}` : 'Pendências'}
        aria-haspopup="true"
        aria-expanded={open}
        className="relative w-8 h-8 flex items-center justify-center text-white/25 hover:text-white transition-colors"
      >
        <Bell className="w-4 h-4" />
        {total > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] flex items-center justify-center bg-red-500 text-white text-[8px] font-bold rounded-full px-0.5 ring-2 ring-[#060a12]">
            {total > 9 ? '9+' : total}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Pendências"
          className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2rem)] z-50 rounded-xl border border-white/[0.08] bg-[#0a0f1a] shadow-xl p-1.5"
        >
          {total === 0 ? (
            <p className="px-3 py-3 text-[13px] text-white/40">Nada pendente</p>
          ) : (
            BELL_ITEMS.map(({ key, href, label }) => {
              const count = stats[key] ?? 0;
              return (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-[13px] text-white/70 hover:bg-white/[0.05] hover:text-white transition-colors"
                >
                  <span>{label}</span>
                  <span className={`min-w-[20px] text-center text-[11px] font-bold rounded-full px-1.5 py-0.5 ${count > 0 ? 'bg-red-500/90 text-white' : 'bg-white/[0.06] text-white/30'}`}>
                    {count}
                  </span>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const { user, isAuthenticated, fetchMe } = useAuthStore();

  // Registra push notification pro admin logado — mesmo hook do /dashboard,
  // reaproveitando a mesma subscription (é o mesmo user_id). Sem isso, o
  // painel admin nunca pedia permissão de notificação, então pushes
  // endereçados a um admin não tinham pra onde ir (achado em 19/08/2026,
  // ao desenhar o alerta de conclusão do ingest do Public Signals).
  usePushNotifications();

  const [open,        setOpen]        = useState(false);
  const [stats,       setStats]       = useState<AdminStats>({});
  const [totalAlerts, setTotalAlerts] = useState(0);
  const [checking,    setChecking]    = useState(true);

  // 1. Verificar auth
  useEffect(() => {
    const check = async () => {
      if (!isAuthenticated) await fetchMe().catch(() => {});
      setChecking(false);
    };
    check();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Redirect por role
  useEffect(() => {
    if (checking) return;
    if (!user) {
      router.replace('/auth/login?redirect=/admin/dashboard');
      return;
    }
    const role = user.role ?? 'user';
    if (role === 'b2b_admin') {
      if (!pathname.startsWith('/admin/b2b-portal')) router.replace('/admin/b2b-portal');
      return;
    }
    if (role !== 'super_admin' && role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [checking, user, pathname, router]);

  // 3. Fechar drawer mobile ao navegar
  useEffect(() => { setOpen(false); }, [pathname]);

  // 4. Buscar stats para badges
  useEffect(() => {
    if (!user || (user.role !== 'super_admin' && user.role !== 'admin')) return;
    fetch('/api/v1/admin/stats')
      .then(r => r.json())
      .then(d => {
        setStats(d);
        setTotalAlerts((d.pending_matches ?? 0) + (d.pending_reports ?? 0) + (d.pending_public_signals ?? 0));
      })
      .catch(() => {});
  }, [pathname, user]);

  // Label do breadcrumb
  const pageLabel = pathname
    .replace('/admin', '')
    .replace(/^\//, '')
    .replace(/\/.*/, '')
    || 'dashboard';

  // ── Loading ────────────────────────────────────────────────────────────────
  if (checking) {
    return (
      <div className="min-h-screen bg-[#050810] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-teal-500/30 border-t-teal-400 rounded-full animate-spin" />
          <p className="text-white/30 text-sm">Verificando acesso…</p>
        </div>
      </div>
    );
  }

  if (!user || (user.role !== 'super_admin' && user.role !== 'admin' && user.role !== 'b2b_admin')) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#050810] text-white flex">

      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-52 flex-shrink-0 bg-[#080c14] border-r border-white/[0.05] flex-col">
        <Sidebar stats={stats} />
      </aside>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-52 bg-[#080c14] border-r border-white/[0.05] flex flex-col transition-transform duration-300 md:hidden ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar stats={stats} onClose={() => setOpen(false)} />
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Topbar */}
        <header className="flex items-center gap-3 px-4 md:px-6 border-b border-white/[0.05] bg-[#060a12] flex-shrink-0" style={{ height: '52px' }}>
          <button onClick={() => setOpen(true)} className="md:hidden text-white/30 hover:text-white transition-colors">
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden md:flex items-center gap-1.5 text-xs text-white/20">
            <span className="font-mono">admin</span>
            <ChevronRight className="w-3 h-3 text-white/10" />
            <span className="text-white/40 capitalize font-medium">{pageLabel}</span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <BellMenu stats={stats} total={totalAlerts} />

            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-green-500/8 border border-green-500/15 rounded-full">
              <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
              <span className="text-green-400/80 text-[10px] font-medium">Online</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto">
          {/* Programa de Colaboradores: aviso só quando os dois interruptores estão diferentes (não renderiza nada quando iguais) */}
          <AvisoInterruptores />
          {children}
        </main>
      </div>
    </div>
  );
}
