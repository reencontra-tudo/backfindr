export const dynamic = 'force-dynamic';
import { origemRefAtivo, refValido } from '@/lib/origemCadastro';
import { NextRequest } from 'next/server';
import bcryptjs from 'bcryptjs';
import { query } from '@/lib/db';
import { createAccessToken, createRefreshToken } from '@/lib/jwt';
import { successResponse, errorResponse, conflictResponse, internalErrorResponse } from '@/lib/response';
import { sendWelcomeEmail } from '@/lib/email';
import { consumeSendSlot, clientIpFromHeaders } from '@/lib/sendThrottle';
import { awaitSends } from '@/lib/awaitSends';
import { registrarAceiteCadastro } from '@/lib/legal/registroAceite';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, password, phone } = body;

    // Validação
    if (!name || !email || !password) {
      return errorResponse('Name, email and password are required', 400);
    }

    if (password.length < 8) {
      return errorResponse('Password must be at least 8 characters', 400);
    }

    // Verificar se usuário já existe
    const userExists = await query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (userExists.rows.length > 0) {
      return conflictResponse('User with this email already exists');
    }

    // Hash da senha
    const hashedPassword = await bcryptjs.hash(password, 10);

    // Ler cookie de origem de aquisição (definido pelo middleware na primeira visita)
    let acquisition: {
      utm_source?: string | null; utm_medium?: string | null; utm_campaign?: string | null;
      utm_content?: string | null; utm_term?: string | null; referrer?: string | null; landing_page?: string | null; ref?: string | null;
    } = {};
    try {
      const cookieValue = request.cookies.get('bf_acquisition')?.value;
      if (cookieValue) acquisition = JSON.parse(cookieValue);
    } catch { /* cookie ausente ou inválido — segue sem atribuição */ }

    // Criar usuário
    const result = await query(
      `INSERT INTO users (
         name, email, password, phone,
         utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, landing_page,
         created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
       RETURNING id, email, name`,
      [
        name, email.toLowerCase(), hashedPassword, phone || null,
        acquisition.utm_source || null, acquisition.utm_medium || null, acquisition.utm_campaign || null,
        acquisition.utm_content || null, acquisition.utm_term || null,
        acquisition.referrer || null, acquisition.landing_page || null,
      ]
    );

    const user = result.rows[0];

    // Marcador de origem (?ref= do botão da nossa página). Só com ORIGEM_REF_ATIVO=1 e a migration 035 aplicada; nunca falha o cadastro.
    if (origemRefAtivo()) {
      const ref = refValido(acquisition.ref);
      if (ref) {
        try { await query('UPDATE users SET acquisition_ref = $1 WHERE id = $2', [ref, user.id]); }
        catch (e) { console.error('[register] marcador de origem não gravado', e instanceof Error ? e.message : e); }
      }
    }

    // Registro de aceite (versão dos Termos/Política e data): desligado por padrão e nunca falha o cadastro (migration 033).
    await registrarAceiteCadastro(user.id);

    // Boas-vindas com limite de envios por origem (5 em 24 h). Acima do limite, ou se o controle
    // estiver indisponível, o cadastro segue normal e só o e-mail não é enviado.
    const welcomeAllowed = await consumeSendSlot({
      kind: 'welcome_ip',
      key: clientIpFromHeaders(request.headers),
      limit: 5,
      windowSeconds: 24 * 60 * 60,
    });
    if (welcomeAllowed) {
      // Enviar e-mail de boas-vindas (uma falha não derruba o cadastro); a rota espera o envio
      // terminar antes de responder, para a função serverless não encerrá-lo no meio.
      await awaitSends([sendWelcomeEmail({ name: user.name, email: user.email }).catch(() => {})]);
    }

    // Gerar tokens
    const accessToken = createAccessToken(user.id, user.email);
    const refreshToken = createRefreshToken(user.id, user.email);

    return successResponse(
      {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'bearer',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
      201
    );
  } catch (error) {
    return internalErrorResponse(error);
  }
}
