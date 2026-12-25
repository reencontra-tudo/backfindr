'use client';

import posthogSdk from 'posthog-js';
import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { useEffect, Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { sanitizePostHogProps, sanitizeTrackedUrl } from '@/lib/trackingGuard';
import { consentimentoAtivo, EVENTO_CONSENTIMENTO, lerEscolha, medicaoPermitida } from '@/lib/consentimento';

// ─── Init ─────────────────────────────────────────────────────────────────────
let iniciado = false;
function iniciarPostHog() {
  const chave = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (iniciado || typeof window === 'undefined' || !chave) return;
  iniciado = true;
  posthogSdk.init(chave, {
    api_host:          process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://app.posthog.com',
    capture_pageview:  false, // manual via usePageView
    capture_pageleave: true,
    persistence:       'localStorage',
    autocapture:       true,
    // Privacidade (02/10/2026): nenhum texto de tela, atributo de elemento ou
    // dado pessoal em URL vai para o PostHog — nem no autocapture, nem na
    // gravação de sessão (que passa a mascarar campos E textos).
    mask_all_text:                  true,
    mask_all_element_attributes:    true,
    mask_personal_data_properties:  true,
    // A política de privacidade diz que a gravação de sessões do PostHog está desativada: o código garante, sem depender do painel.
    disable_session_recording:      true,
    session_recording: { maskAllInputs: true, maskTextSelector: '*' },
    // Credenciais na URL (F-35): toda URL enviada passa por trackingGuard antes de sair —
    // $pageview, autocapture, saída de página e gravação de sessão (inclusive $set/$set_once
    // e os eventos de navegação do snapshot). Só URL/caminho mudam; nomes e demais propriedades não.
    before_send: (event) => {
      if (!event) return event;
      event.properties = sanitizePostHogProps(event.properties);
      if (event.$set) event.$set = sanitizePostHogProps(event.$set);
      if (event.$set_once) event.$set_once = sanitizePostHogProps(event.$set_once);
      return event;
    },
  });
}

// Sem NEXT_PUBLIC_CONSENTIMENTO_ATIVO=1 inicia agora, exatamente como antes. Com ele, só inicia com «aceito» (na carga ou quando a pessoa aceitar):
// antes disso o PostHog não faz NENHUMA chamada de rede e não grava nada no navegador.
if (!consentimentoAtivo() || lerEscolha() === 'aceito') iniciarPostHog();

// O restante do arquivo continua chamando `posthog.capture(...)`/`identify`/`reset` como antes (testes existentes travam esse texto).
// `posthog` agora é este envoltório: antes de o SDK iniciar (consentimento ligado e ainda sem «aceito») `capture` é ignorado em silêncio;
// depois de iniciar (ou sempre, com o consentimento desligado) repassa tudo ao SDK, sem alterar argumentos.
const posthog = {
  capture: (...a: Parameters<typeof posthogSdk.capture>) => { if (iniciado) posthogSdk.capture(...a); },
  identify: (...a: Parameters<typeof posthogSdk.identify>) => { if (iniciado) posthogSdk.identify(...a); },
  reset: (...a: Parameters<typeof posthogSdk.reset>) => { if (iniciado) posthogSdk.reset(...a); },
};

// ─── Page view tracker ────────────────────────────────────────────────────────
function PageViewTrackerInner() {
  const pathname     = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!pathname) return;
    const url = searchParams.toString() ? `${pathname}?${searchParams}` : pathname;
    posthog.capture('$pageview', { $current_url: sanitizeTrackedUrl(window.location.origin + url) });
  }, [pathname, searchParams]);

  return null;
}

function PageViewTracker() {
  return (
    <Suspense fallback={null}>
      <PageViewTrackerInner />
    </Suspense>
  );
}

// Segue a escolha do banner (só com NEXT_PUBLIC_CONSENTIMENTO_ATIVO=1): «Aceitar» inicia (ou religa) a captura; «Recusar» desliga.
function ConsentimentoPostHog() {
  useEffect(() => {
    if (!consentimentoAtivo()) return;
    const aplica = () => {
      if (medicaoPermitida(true, lerEscolha())) { if (iniciado) posthogSdk.opt_in_capturing(); else iniciarPostHog(); }
      else if (iniciado) posthogSdk.opt_out_capturing();
    };
    window.addEventListener(EVENTO_CONSENTIMENTO, aplica);
    return () => window.removeEventListener(EVENTO_CONSENTIMENTO, aplica);
  }, []);
  return null;
}

// ─── Provider ─────────────────────────────────────────────────────────────────
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  return (
    <PHProvider client={posthogSdk}>
      <PageViewTracker />
      <ConsentimentoPostHog />
      {children}
    </PHProvider>
  );
}

// ─── Event helpers ────────────────────────────────────────────────────────────
export const analytics = {
  // Auth
  signUp:        (method: string) => posthog.capture('sign_up', { method }),
  login:         (method: string) => posthog.capture('login', { method }),
  logout:        ()               => posthog.capture('logout'),

  // Objetos
  objectCreated: (category: string, status: string) =>
    posthog.capture('object_created', { category, status }),
  objectViewed:  (code: string, category: string) =>
    posthog.capture('object_viewed', { code, category }),
  qrScanned:     (code: string, location?: string) =>
    posthog.capture('qr_scanned', { code, location }),

  // Matches
  matchViewed:   (matchId: string, score: number) =>
    posthog.capture('match_viewed', { match_id: matchId, confidence_score: score }),
  matchConfirmed:(matchId: string) =>
    posthog.capture('match_confirmed', { match_id: matchId }),
  matchRejected: (matchId: string) =>
    posthog.capture('match_rejected', { match_id: matchId }),

  // Chat
  chatOpened:    (matchId: string) => posthog.capture('chat_opened', { match_id: matchId }),
  messageSent:   (matchId: string) => posthog.capture('message_sent', { match_id: matchId }),

  // Conversão
  upgradeClicked:(plan: string, from: string) =>
    posthog.capture('upgrade_clicked', { plan, from_page: from }),
  upgradeSuccess:(plan: string) =>
    posthog.capture('upgrade_success', { plan }),

  // Findr
  findrOpened:   ()               => posthog.capture('findr_opened'),
  findrQuery:    (query: string)  => posthog.capture('findr_query', { query: query.slice(0, 100) }),

  // Fluxos de conversão (/flow/*)
  flowStarted:   (flow: string)              => posthog.capture('flow_started',   { flow }),
  flowStep:      (flow: string, step: number, total: number) =>
    posthog.capture('flow_step',     { flow, step, total }),
  flowCompleted: (flow: string, hasMatches: boolean) =>
    posthog.capture('flow_completed', { flow, has_matches: hasMatches }),
  flowAbandoned: (flow: string, step: number) =>
    posthog.capture('flow_abandoned', { flow, at_step: step }),
  flowMatchClicked: (flow: string, objectCode: string) =>
    posthog.capture('flow_match_clicked', { flow, object_code: objectCode }),
  // Passo 2 dos fluxos /flow/found e /flow/lost: só o fluxo de origem (nunca o texto digitado nem dado pessoal)
  flowMatchNeedsDetailsShown: (flow: string, recentCount: number) =>
    posthog.capture('flow_match_needs_details_shown', { flow, recent_count: recentCount }),
  flowMatchNoneShown:         (flow: string) => posthog.capture('flow_match_none_shown', { flow }),

  // Aviso «Você já tem um objeto parecido» ao registrar (/dashboard/objects/new). SÓ a categoria, a quantidade e a escolha: nunca título, descrição nem
  // id de objeto. Serve para medir se o aviso aparece e o que as pessoas escolhem (sem isso não dá para saber se uma duplicata passou com ou sem aviso).
  avisoParecidoExibido: (categoria: string, quantidade: number) =>
    posthog.capture('aviso_parecido_exibido', { categoria, quantidade }),
  avisoParecidoEscolha: (escolha: 'ver_existente' | 'registrar_mesmo_assim' | 'fechar', categoria: string) =>
    posthog.capture('aviso_parecido_escolha', { escolha, categoria }),

  // Identify
  // Só o id interno: e-mail, nome e qualquer outro dado pessoal NÃO vão para o
  // PostHog (a assinatura não aceita propriedades de propósito).
  identify:      (userId: string) => {
    posthog.identify(userId);
  },
  reset:         ()               => posthog.reset(),
};
