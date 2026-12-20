// Registro de uso do QR (qr_downloaded / qr_printed). Silencioso: nunca interrompe a ação do usuário.
import Cookies from 'js-cookie';

export function trackQrUsage(objectId: string | undefined, action: 'qr_downloaded' | 'qr_printed', format: string) {
  try {
    const token = Cookies.get('access_token');
    if (!objectId || !token) return;
    fetch(`/api/v1/objects/${objectId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action, format }),
    }).catch(() => {});
  } catch { /* silencioso */ }
}
