// Política de Privacidade e Termos de Uso (20/12/2026): cada afirmação pública é conferida contra o código.
// Dúvidas que dependem do jurídico NÃO aparecem na página: ficam em docs/privacidade-confirmar-com-juridico.md.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { SECOES_POLITICA } from '@/lib/legal/politica';
import { SECOES_TERMOS } from '@/lib/legal/termos';
import { VERSAO_TEXTOS_LEGAIS, LINHA_VERSAO, dataPorExtenso, RESPONSAVEL_BACKFINDR } from '@/lib/legal/versao';
import { AVISO_IMEI_ACHADO, AVISO_IMEI_PROPRIETARIO, versaoAvisoImei } from '@/lib/legal/avisosImei';

const le = (p: string) => readFileSync(p, 'utf8');
const txt = (s: { titulo: string; paragrafos: string[]; itens?: string[]; depois?: string[] }) => [...s.paragrafos, ...(s.itens ?? []), ...(s.depois ?? [])].join('\n');
const S: Record<string, string> = Object.fromEntries(SECOES_POLITICA.map((s) => [s.titulo.match(/^(\d+)\./)![1], txt(s)]));
const T: Record<string, string> = Object.fromEntries(SECOES_TERMOS.map((s) => [s.titulo.match(/^(\d+)\./)![1], txt(s)]));
const TODA_POLITICA = Object.values(S).join('\n'); const TODOS_TERMOS = Object.values(T).join('\n');
const src = le('src/app/privacy/page.tsx'); const termosSrc = le('src/app/terms/page.tsx');

describe('estrutura, versão e responsável', () => {
  it('14 seções da política, em ordem, e 12 dos termos; nada pendente nem dúvida jurídica no texto público', () => {
    expect(SECOES_POLITICA.map((s) => s.titulo.match(/^(\d+)\./)![1])).toEqual(Array.from({ length: 14 }, (_, i) => String(i + 1)));
    expect(SECOES_TERMOS.map((s) => s.titulo.match(/^(\d+)\./)![1])).toEqual(Array.from({ length: 12 }, (_, i) => String(i + 1)));
    for (const t of [TODA_POLITICA, TODOS_TERMOS]) { expect(t).not.toMatch(/PREENCHER|TODO|XXX/); expect(t).not.toMatch(/jurídico|confirmar com|a confirmar|proposta/i); }
    for (const f of ['docs/privacidade-legitimo-interesse.md', 'docs/privacidade-confirmar-com-juridico.md']) expect(le(f)).not.toMatch(/PREENCHER/);
  });
  it('versão e data vêm de UMA constante; as páginas não têm data escrita à mão', () => {
    expect(VERSAO_TEXTOS_LEGAIS).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(dataPorExtenso('2026-12-20')).toBe('20 de dezembro de 2026'); expect(LINHA_VERSAO).toContain(VERSAO_TEXTOS_LEGAIS);
    for (const f of [src, termosSrc]) { expect(f).toContain('LINHA_VERSAO'); expect(f).not.toMatch(/Última atualização/); }
    const todos = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? todos(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
    const definem = todos('src').filter((f) => /VERSAO_TEXTOS_LEGAIS\s*=\s*'/.test(le(f)));
    expect(definem).toEqual(['src/lib/legal/versao.ts']);
  });
  it('identifica o operador como pessoa física, com o canal do titular; sem CPF, endereço nem «DPO/Encarregado»', () => {
    expect(RESPONSAVEL_BACKFINDR).toBe('Backfindr, operado por Marcos Makarara, pessoa física');
    expect(S['1']).toContain('Backfindr, operado por Marcos Makarara, pessoa física'); expect(T['1']).toContain('Backfindr, operado por Marcos Makarara, pessoa física');
    expect(S['14']).toContain('Canal do titular de dados: privacidade@backfindr.com');
    expect(TODA_POLITICA + TODOS_TERMOS).not.toMatch(/DPO|Encarregad|\bCPF\b|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|M2R/);
  });
  it('a frase vetada e as promessas de contato protegido não aparecem', () => {
    for (const t of [TODA_POLITICA, TODOS_TERMOS]) expect(t).not.toMatch(/chat da plataforma|chat seguro|mediad|protegid/i);
    expect(S['4']).toContain('área de mensagens do Backfindr'); expect(S['4']).toContain('não mostra o e-mail nem o telefone do outro participante');
    expect(S['4']).toContain('não garante a identidade de quem avisa nem que haverá resposta'); expect(S['4']).toContain('seção 13');
  });
  it('não afirma «anônimos», «exclusivamente», «apenas os dados necessários», Meta Pixel nem Clarity ativo; mantém os comentários de revisão', () => {
    expect(TODA_POLITICA).not.toMatch(/an[ôo]nimos|exclusivamente|Coletamos apenas|anunciante|Meta Pixel|ceder/i);
    const fonte = le('src/lib/legal/politica.ts');
    expect(fonte).toContain('TEXTO A REVISAR por quem responde pela política'); expect(fonte).toContain('Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado');
  });
});

describe('seção 2 (dados) e 3 (bases legais)', () => {
  it('lista os dados que o código trata, sem «apenas»', () => {
    for (const t of ['nome completo', 'hash bcrypt', 'telefone, que é opcional', 'fotos', 'coordenadas', 'recompensa', 'bf_acquisition', 'endereço IP', 'hash com chave secreta', 'Mercado Pago', 'o Backfindr não recebe nem guarda o número do seu cartão', 'inscrição necessária', 'chave Pix']) expect(S['2'], t).toContain(t);
  });
  it('confere com o código: senha bcrypt, IP só em hash, cookie copiado ao cadastro, pagamento em página do provedor', () => {
    const reg = le('src/app/api/v1/auth/register/route.ts'); expect(reg).toContain('bcryptjs.hash'); expect(reg).toContain('landing_page'); expect(reg).toMatch(/consumeSendSlot/);
    const th = le('src/lib/sendThrottle.ts'); expect(th).toContain('nunca é gravado em claro'); expect(th).toContain("createHmac('sha256'");
    expect(le('src/app/api/v1/boost/route.ts')).toContain('init_point'); expect(le('src/app/api/stripe/checkout/route.ts')).toContain('url: session.url');
  });
  it('bases legais por atividade (art. 7º) e oposição ao legítimo interesse', () => {
    for (const t of ['execução de contrato (art. 7º, V)', 'Medição de uso do serviço (seção 11): legítimo interesse', 'Cookie bf_acquisition', 'prevenção de fraude e abuso: legítimo interesse', 'exercício regular de direitos (art. 7º, VI)', 'obrigação legal ou regulatória (art. 7º, II)', 'consentimento (art. 7º, I)', 'Não vendemos dados pessoais', 'publicidade comportamental', 'Google OAuth']) expect(S['3'], t).toContain(t);
    expect(S['3']).toContain('Você pode se opor (seção 9)');
  });
});

describe('seção 5 (publicidade dos registros) confere com as APIs públicas', () => {
  it('texto', () => {
    for (const t of ['páginas dos objetos', 'buscas e listas', 'mapa', 'páginas de cidades e de categorias', 'páginas públicas de colaboradores', 'mecanismos de busca externos', 'título, descrição, fotos', 'localização aproximada', 'recompensa', 'O Boost amplia a visibilidade', 'O e-mail, o telefone e o IMEI não são divulgados', 'dados pessoais desnecessários seus ou de terceiros', 'perfil público que mostra o nome']) expect(S['5'], t).toContain(t);
  });
  it('a lista pública não seleciona e-mail, telefone nem IMEI; endereço reduzido a bairro/cidade/UF e coordenada a 3 casas; Boost vem primeiro', () => {
    const pub = le('src/app/api/v1/objects/public/route.ts'); const sel = pub.match(/SELECT\s+id, title[\s\S]*?FROM objects/)![0];
    expect(sel).not.toMatch(/email|phone|telefone|imei|category_fields|user_id/i);
    expect(pub).toMatch(/is_boosted = true AND \(boost_expires_at IS NULL OR boost_expires_at > NOW\(\)\) THEN 0/);
    const loc = le('src/lib/publicLocation.ts'); expect(loc).toContain('«bairro, cidade - UF»'); expect(loc).toContain('Math.round(v * 1000) / 1000');
    expect(le('src/app/api/v1/users/[id]/public/route.ts')).toContain('SELECT id, name, created_at FROM users');
  });
});

describe('seção 6 (correspondências) confere com o código de matching', () => {
  it('texto: indício, não prova; dados enviados à IA; sem fotos; sem afirmar treinamento', () => {
    for (const t of ['apenas um indício', 'não é prova de propriedade', 'título, a descrição, a cor e a categoria dos dois registros', 'não recebe fotos', 'Anthropic']) expect(S['6'], t).toContain(t);
    expect(S['6']).toMatch(/não temos como afirmar/);
  });
  it('o prompt da etapa de IA só leva título, descrição, cor e categoria; sem foto, e-mail, telefone ou nome', () => {
    const m = le('src/lib/matching.ts'); const prompt = m.match(/const prompt = `[\s\S]*?`;/)![0];
    expect(prompt).toMatch(/\$\{obj\.title\}/); expect(prompt).toMatch(/\$\{obj\.description/); expect(prompt).toMatch(/\$\{obj\.color/); expect(prompt).toMatch(/obj\.category/);
    expect(prompt).not.toMatch(/image|foto|email|phone|telefone|user|nome/i); expect(m).toContain('https://api.anthropic.com/v1/messages');
  });
});

describe('seção 7 (segurança): só o que o código prova', () => {
  it('itens e provas', () => {
    for (const t of ['HTTPS', 'hash bcrypt', 'expiram automaticamente', 'AES-256-GCM', 'chave Pix de colaboradores é guardada cifrada', 'Podem existir cópias de segurança']) expect(S['7'], t).toContain(t);
    expect(S['7']).not.toMatch(/servidores seguros com criptografia|sempre|nunca será|100%/i);
    expect(le('src/lib/imei/cripto.ts')).toContain('AES-256-GCM'); expect(le('src/lib/jwt.ts')).toContain('expiresIn'); expect(le('src/lib/adminGuard.ts')).toContain("'super_admin'");
  });
});

describe('seção 8 (fornecedores e transferência internacional) só lista o que o código usa', () => {
  const dep = JSON.parse(le('package.json')).dependencies as Record<string, string>;
  it('cada fornecedor listado tem prova (dependência ou chamada) e o PostHog é nos EUA', () => {
    for (const t of ['Vercel', 'Supabase', 'Cloudflare R2', 'Resend', 'Mapbox', 'Mercado Pago', 'Stripe', 'Google Analytics 4 e PostHog', 'Anthropic', 'OpenAI', 'Google (login', 'push', 'WhatsApp']) expect(S['8'], t).toContain(t);
    for (const d of ['resend', 'mapbox-gl', 'mercadopago', 'stripe', 'posthog-js', 'web-push', '@aws-sdk/client-s3']) expect(dep[d], d).toBeTruthy();
    expect(le('src/app/api/v1/assistant/chat/route.ts')).toContain('https://api.openai.com/v1/chat/completions');
    expect(le('src/lib/notifyModulos.ts')).toContain('ZAPI_URL'); expect(le('src/lib/storage.ts')).toContain('R2_BUCKET_NAME');
    expect(S['8']).toContain('o PostHog trata dados nos Estados Unidos'); expect(S['8']).toContain('art. 33 da LGPD'); expect(S['8']).toContain('Não vendemos dados pessoais');
  });
  it('não afirma contrato nem cláusula específica de transferência que a documentação não prova', () => {
    expect(S['8']).not.toMatch(/cláusulas[- ]padrão|cláusulas contratuais|SCC|DPA|decisão de adequação|certificad/i);
  });
});

describe('seção 9 (direitos)', () => {
  it('lista completa do art. 18 e petição à ANPD', () => {
    for (const t of ['confirmação da existência de tratamento', 'acesso aos seus dados', 'correção de dados incompletos, inexatos ou desatualizados', 'anonimização, bloqueio ou eliminação de dados desnecessários, excessivos', 'portabilidade', 'informação sobre as entidades com as quais compartilhamos', 'possibilidade de não fornecer consentimento e sobre as consequências da recusa', 'retirada do consentimento', 'se opor ao tratamento feito com base em legítimo interesse', 'Autoridade Nacional de Proteção de Dados (ANPD)']) expect(S['9'], t).toContain(t);
  });
  it('a exclusão da conta é por pedido (a tela ainda não exclui sozinha)', () => {
    expect(le('src/app/dashboard/settings/page.tsx')).toContain('Em breve disponível. Entre em contato pelo suporte.');
    expect(S['9']).toContain('A exclusão da conta é tratada pela equipe a partir do seu pedido');
  });
});

describe('seção 11 (cookies e medição)', () => {
  it('GA4 e PostHog em uso; Clarity desativado, com prazos só dos dados antigos', () => {
    for (const t of ['Google Analytics 4', 'PostHog', 'bf_acquisition', 'vale por 90 dias, sem ser renovado a cada visita', 'enquanto a conta existir; não há hoje um prazo automático menor', 'não está em uso desde 19 de dezembro de 2026', 'Antes de qualquer religamento, esta política será atualizada', 'gravações por até 30 dias e dados agregados (cliques e mapas de calor) por até 13 meses', 'a gravação de sessões do PostHog está desativada na configuração do projeto', 'Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog', 'Não vendemos dados pessoais', 'bloquear ou limitar cookies']) expect(S['11'], t).toContain(t);
    expect(S['11']).not.toMatch(/O Microsoft Clarity registra|Clarity guarda as sessões marcadas/);
  });
  it('retenção por ferramenta, com «até» nos máximos', () => {
    expect(S['11']).toContain('o Google Analytics 4 guarda dados de evento e de usuário por 14 meses'); expect(S['11']).toContain('o PostHog guarda eventos por até 12 meses e não grava sessões');
    expect(S['11']).not.toMatch(/no máximo 14 meses|mesmo limite|adotamos/);
  });
  it('confere com o código: Clarity desligável por variável; cookie 90 dias gravado só se não existir; sem prazo de apagamento do bf_acquisition no banco', () => {
    expect(le('src/lib/clarity.ts')).toContain("NEXT_PUBLIC_CLARITY_DESLIGADO === '1'");
    const mw = le('src/middleware.ts'); expect(mw).toContain('60 * 60 * 24 * 90'); expect(mw).toMatch(/if \(existing\) \{[\s\S]*?return response;\s*\}/);   // cookie existente: a primeira visita não muda (só ganha o ref, se ainda não tiver)
    expect(le('src/providers/PostHogProvider.tsx')).toMatch(/identify:\s*\(userId: string\)\s*=>\s*\{\s*posthog\.identify\(userId\);\s*\}/);
    const todos = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? todos(p) : /\.(ts|tsx)$/.test(n) ? [p] : []; });
    for (const f of todos('src')) expect(le(f), f).not.toMatch(/SET (utm_source|landing_page)\s*=\s*NULL/);
  });
  it('só a seção 11 cita prazo de ferramenta de medição; os Termos não citam medição', () => {
    for (const n of Object.keys(S).filter((x) => x !== '11')) expect(S[n], n).not.toMatch(/Analytics.{0,80}\d+ meses|Clarity.{0,80}\d+ (meses|dias)/);
    expect(TODOS_TERMOS).not.toMatch(/Analytics|Clarity|PostHog|reten[cç][ãa]o da medi/i);
  });
});

describe('seção 12 (IMEI) confere com o código', () => {
  it('base legal por situação, «mais de um IMEI», retenção ligada à finalidade, acesso interno e backups', () => {
    for (const t of ['quando o aparelho possuir mais de um IMEI', 'É opcional', 'chave interna', 'consentimento (art. 7º, I)', 'Aparelho que você achou', 'legítimo interesse (art. 7º, IX)', 'somente você', 'não aparece em páginas públicas', 'nem seu nome, telefone ou e-mail', 'cifrado', 'suspeita de fraude', 'IMEI repetido em contas diferentes', 'apurar uma denúncia', 'obrigação legal', 'enquanto o registro existir e a finalidade existir', 'deixa de ser usado para avisos', 'ainda não há rotina automática que o elimine nesse caso', 'valor cifrado e o código de comparação (hash) são apagados', 'Cópias de segurança podem manter o IMEI, sempre cifrado']) expect(S['12'], t).toContain(t);
    expect(S['12']).not.toMatch(/um por chip|\d+ meses|\d+ anos/);
    expect(le('src/lib/matchingFiltro.ts')).toMatch(/if \(status === 'found'\) return \['lost', 'stolen'\];[\s\S]*?return \[\];/); // devolvido/arquivado não participam do aviso
    expect(S['12']).not.toMatch(/consult[aá]vel|busc[aá]vel|pesquis[aá]vel/i);
  });
  it('object_imeis e imei_disputas somem com o objeto e com a conta (ON DELETE CASCADE), e a retirada do IMEI limpa a marca de disputa', () => {
    const m = le('src/db/migrations/032_imei.sql');
    expect(m).toMatch(/object_id\s+UUID NOT NULL REFERENCES objects\(id\) ON DELETE CASCADE,\s*\n\s*user_id\s+UUID NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/);
    expect(m).toMatch(/imei_disputas[\s\S]*object_id\s+UUID NOT NULL REFERENCES objects\(id\) ON DELETE CASCADE,\s*\n\s*outro_object_id\s+UUID NOT NULL REFERENCES objects\(id\) ON DELETE CASCADE/);
    expect(le('src/lib/imei/armazenar.ts')).toContain('DELETE FROM imei_disputas WHERE (object_id = $1 OR outro_object_id = $1) AND NOT (imei_hash = ANY($2::text[]))');
    expect(le('src/app/api/v1/objects/[id]/route.ts')).toContain('DELETE FROM objects WHERE id = $1 AND user_id = $2');
  });
});

describe('seção 13 (conversas) confere com a migration e com a rotina de retenção', () => {
  it('12 meses; preservação em caso de denúncia etc.; exclusão a pedido; desvinculação (sem prometer anonimização); acesso restrito; registros de acesso', () => {
    for (const t of ['mantido por 12 meses e então apagado', 'denúncia, suspeita fundamentada de fraude, disputa, obrigação legal ou ordem judicial', 'por até 3 anos ou por prazo adicional', 'Você pode pedir a exclusão do conteúdo das suas conversas', 'desvinculação da identificação direta', 'acesso da equipe ao conteúdo das conversas é restrito e feito por motivo', 'Registros técnicos de acesso à aplicação são tratados separadamente do conteúdo das mensagens']) expect(S['13'], t).toContain(t);
    expect(S['13']).not.toMatch(/anonimiz/i);
  });
  it('confere com o código: MESES_GUARDA_APOS_ENCERRAR = 12; rotina preserva; conta excluída vira NULL; sem IP nas conversas', () => {
    expect(le('src/lib/conversas.ts')).toMatch(/MESES_GUARDA_APOS_ENCERRAR = 12;/);
    const r = le('src/lib/retencaoConversas.ts'); expect(r).toContain('NUNCA apaga conversa com marca de preservação'); expect(r).toContain("d.estado = 'aberta'");
    const m = le('src/db/migrations/025_conversas.sql'); expect(m).toMatch(/achador_id\s+UUID REFERENCES users\(id\) ON DELETE SET NULL/); expect(m).toMatch(/autor_id\s+UUID REFERENCES users\(id\) ON DELETE SET NULL/);
    expect(m).not.toMatch(/\bip\b|ip_address|user_agent/i);
  });
});

describe('seção 14 (canal e prazos)', () => {
  it('sem «15 dias úteis»; prazos da lei e art. 19 da LGPD', () => {
    expect(S['14']).not.toContain('15 dias úteis'); expect(S['14']).toContain('prazos previstos na legislação e na regulamentação'); expect(S['14']).toContain('art. 19');
  });
});

describe('Termos de Uso', () => {
  it('serviço atual, uso aceitável, coisa achada e segurança nas devoluções', () => {
    for (const t of ['QR Codes únicos', 'inteligência artificial', 'área de mensagens do Backfindr', 'IMEI', 'Boost']) expect(T['3'], t).toContain(t);
    for (const t of ['objetos próprios, objetos de terceiros com a autorização deles e objetos achados de forma legítima', 'reivindicar falsamente a propriedade', 'extorsão', 'bens de origem ilícita']) expect(T['4'], t).toContain(t);
    expect(T['4']).not.toContain('É proibido registrar objetos que não sejam de sua propriedade');
    expect(T['5']).toContain('não substitui a obrigação legal de restituí-lo ao dono ou de entregá-lo à autoridade competente'); expect(T['5']).toContain('coisa alheia perdida');
    for (const t of ['não incentiva abordagens pessoais arriscadas', 'procure as autoridades e evite confronto', 'não exige pagamento entre usuários para a devolução']) expect(T['6'], t).toContain(t);
  });
  it('confere com o código: nenhum fluxo de pagamento cobra entre usuários nem usa a recompensa', () => {
    for (const f of ['src/app/api/v1/checkout/mercadopago/route.ts', 'src/app/api/v1/webhooks/mercadopago/route.ts', 'src/app/api/v1/boost/route.ts', 'src/app/api/stripe/checkout/route.ts', 'src/app/api/v1/billing/route.ts']) expect(le(f), f).not.toMatch(/reward/);
    expect(le('src/app/api/v1/checkout/mercadopago/route.ts')).toMatch(/type === "plan"[\s\S]*type === "boost"/);
  });
  it('§8 remete à política sem listar dados; §9 sem permanência absoluta do QR Code', () => {
    expect(T['8']).toContain('Política de Privacidade'); expect(T['8']).not.toMatch(/nome, e-mail|localização aproximada|descrição dos objetos/);
    expect(T['9']).not.toMatch(/permanente\b/); expect(T['9']).toContain('não garante o funcionamento ininterrupto do serviço nem a permanência do QR Code em qualquer circunstância');
  });
  it('§10: Pro/Business indisponíveis (código bloqueia as 3 rotas); Boost com as condições reais; reembolso neutro', () => {
    expect(T['10']).toContain('temporariamente indisponíveis'); expect(T['10']).not.toMatch(/oferece recursos adicionais mediante assinatura mensal/);
    for (const f of ['src/app/api/stripe/checkout/route.ts', 'src/app/api/v1/checkout/mercadopago/route.ts', 'src/app/api/v1/billing/route.ts']) expect(le(f), f).toContain('assinaturasPausadas()');
    expect(le('src/lib/modoCrescimento.ts')).toContain("process.env.NEXT_PUBLIC_MODO_CRESCIMENTO !== '0'");
    const b = le('src/app/api/v1/boost/route.ts'); expect(b).toMatch(/'7d':\s*\{ title: 'Boost 7 dias',\s*days: 7/); expect(b).toMatch(/'30d':\s*\{ title: 'Boost 30 dias',\s*days: 30/); expect(b).toMatch(/'alert': \{ title: 'Alerta de Área', days: 7/);
    expect(le('src/app/api/v1/webhooks/mercadopago/route.ts')).toMatch(/starts_at, expires_at[\s\S]*?NOW\(\), \$6/);
    for (const t of ['pagamento único', 'Mercado Pago', '7 dias, de 30 dias ou, no alerta regional, de 7 dias', 'quando a confirmação do pagamento chega ao Backfindr', 'não garante a recuperação do objeto', 'fora do Brasil', 'Cancelamento, reembolso e direito de arrependimento: conforme a legislação aplicável']) expect(T['10'], t).toContain(t);
    expect(T['10']).not.toMatch(/R\$|reembolsamos|em até \d+ dias|7 dias para desistir/);
  });
  it('§11 sem limite ao valor pago e com a ressalva legal', () => {
    expect(T['11']).not.toMatch(/valor pago|12 meses/); for (const t of ['Não garantimos a recuperação dos objetos, a identidade dos usuários nem a veracidade das informações', 'tratativas entre usuários são de responsabilidade dos participantes', 'atos exclusivamente de terceiros, nas hipóteses admitidas em lei', 'proteção de dados e de defesa do consumidor']) expect(T['11'], t).toContain(t);
  });
});

describe('aviso junto ao campo de IMEI', () => {
  it('texto do proprietário igual ao aprovado e texto próprio para aparelho achado; o campo usa os dois e mantém o mascaramento', () => {
    expect(AVISO_IMEI_PROPRIETARIO).toBe('IMEI — preenchimento opcional. Ao informar o IMEI do seu aparelho, você autoriza o Backfindr a usá-lo para identificar possíveis correspondências com outros registros e enviar avisos que possam ajudar na recuperação do objeto. O IMEI é guardado cifrado e não é divulgado a outros usuários. Você pode retirar a autorização a qualquer momento removendo o IMEI do cadastro.');
    expect(AVISO_IMEI_ACHADO).toMatch(/aparelho achado.*apenas para tentar identificar o dono.*não é exibido a ninguém.*legítimo interesse/s);
    const c = le('src/components/ui/CampoImei.tsx');
    expect(c).toContain('AVISO_IMEI_ACHADO'); expect(c).toContain('AVISO_IMEI_PROPRIETARIO'); expect(c).toContain('data-ph-no-capture'); expect(c).toContain('data-clarity-mask="True"'); expect(c).toContain('autoComplete="off"');
    expect(c).not.toContain('nunca aparece para outras pessoas');
    expect(versaoAvisoImei('found')).toBe(`${VERSAO_TEXTOS_LEGAIS}:achado`); expect(versaoAvisoImei('lost')).toBe(`${VERSAO_TEXTOS_LEGAIS}:proprietario`);
  });
});
