import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import Cookies from 'js-cookie';
import { AuthTokens } from '@/types';
import { modoCrescimento } from '@/lib/modoCrescimento';

// URL relativa: funciona em todos os domínios (backfindr.app, backfindr.com, backfindr.com.br, etc.)
const API_URL = '';

export const api: AxiosInstance = axios.create({
  baseURL: `${API_URL}/api/v1`,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = Cookies.get('access_token');
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Resposta do servidor dizendo que as credenciais são inválidas ou expiradas.
export const isInvalidSessionError = (e: unknown): boolean =>
  axios.isAxiosError(e) && e.response?.status === 401;

// Renova a sessão; em falha que não seja 401 (rede, timeout, 5xx) tenta mais uma vez.
const refreshSession = async (refresh: string) => {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await axios.post<AuthTokens>(`${API_URL}/api/v1/auth/refresh`, { refresh_token: refresh });
    } catch (e) {
      lastError = e;
      if (isInvalidSessionError(e)) throw e;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError;
};

let isRefreshing = false;
let queue: { resolve: (v: string) => void; reject: (e: unknown) => void }[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  queue.forEach(({ resolve, reject }) => error ? reject(error) : resolve(token!));
  queue = [];
};

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const isAuthRoute = original?.url?.includes('/auth/login') || original?.url?.includes('/auth/refresh');
    if (error.response?.status === 401 && !original._retry && !isAuthRoute) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => queue.push({ resolve, reject }))
          .then((token) => { original.headers.Authorization = `Bearer ${token}`; return api(original); });
      }
      original._retry = true;
      isRefreshing = true;
      const refresh = Cookies.get('refresh_token');
      if (!refresh) { clearTokens(); if (typeof window !== 'undefined') window.location.href = '/auth/login'; return Promise.reject(error); }
      try {
        const { data } = await refreshSession(refresh);
        setTokens(data);
        processQueue(null, data.access_token);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch (e) {
        processQueue(e, null);
        // A sessão só é encerrada quando o servidor recusa o token (401). Falha de rede,
        // timeout ou erro 5xx mantém a sessão e os tokens: o próximo pedido tenta de novo.
        if (isInvalidSessionError(e)) {
          clearTokens();
          if (typeof window !== 'undefined') window.location.href = '/auth/login';
        }
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const setTokens = (t: AuthTokens) => {
  Cookies.set('access_token', t.access_token, { expires: 30, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
  Cookies.set('refresh_token', t.refresh_token, { expires: 30, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
};
export const clearTokens = () => { Cookies.remove('access_token'); Cookies.remove('refresh_token'); };
export const parseApiError = (e: unknown): string => {
  if (axios.isAxiosError(e)) {
    const data = e.response?.data;
    // Tratar erro de limite de objetos por plano
    if (data?.error === 'limit_reached') {
      return data.message ?? (modoCrescimento() ? 'Limite de cadastros atingido. Arquive os objetos já resolvidos para continuar.' : 'Limite de objetos atingido. Faça upgrade do seu plano em /pricing.');
    }
    return data?.detail ?? data?.message ?? data?.error ?? e.message;
  }
  if (e instanceof Error) return e.message;
  return 'Erro desconhecido';
};

export const authApi = {
  login: (email: string, password: string) => api.post<AuthTokens>('/auth/login', { username: email, password }),
  register: (p: { name: string; email: string; password: string; phone?: string }) => api.post('/auth/register', p),
  me: () => api.get('/users/me'),
  logout: () => api.post('/auth/logout').finally(clearTokens),
};

export const objectsApi = {
  list: (params?: object) => api.get('/objects', { params }),
  get: (id: string) => api.get(`/objects/${id}`),
  create: (payload: FormData | Record<string, unknown>) => {
    if (payload instanceof FormData) {
      return api.post('/objects', payload, { headers: { 'Content-Type': 'multipart/form-data' } });
    }
    return api.post('/objects', payload);
  },
  update: (id: string, payload: object) => api.patch(`/objects/${id}`, payload),
  delete: (id: string) => api.delete(`/objects/${id}`),
  uploadImages: (id: string, images: string[]) => api.post(`/objects/${id}/images`, { images }),
  listImages: (id: string) => api.get(`/objects/${id}/images`),
  removeImage: (id: string, fotoId: string) => api.delete(`/objects/${id}/images/${fotoId}`),
  scan: (code: string) => api.get(`/objects/scan/${code}`),
  notify: (code: string) => api.post(`/objects/scan/${code}/notify`),
  listPublic: (params?: object) => api.get('/objects/public', { params }),
  getPosterUrl: (id: string, format: 'square' | 'vertical' | 'a4' = 'vertical') => `${api.defaults.baseURL}/objects/${id}/poster?format=${format}`,
};

export const matchesApi = {
  list: () => api.get('/matches'),
  confirm: (id: string) => api.post(`/matches/${id}`, { action: 'confirm' }),
  reject: (id: string) => api.post(`/matches/${id}`, { action: 'reject' }),
};

export const matchingApi = {
  // objectId vai no body — o backend lê de req.json(), não do path
  runForObject: (objectId: string) => api.post('/matching/run', { objectId }),
  runAll: () => api.post('/admin/matching/run-all'),
  // scores: rota não implementada no backend — removida para evitar 404 silencioso
};

export const adminApi = {
  stats: () => api.get('/admin/stats'),
};

export const publicApi = {
  getObject: (code: string) => api.get(`/objects/scan/${code}`),
  notifyOwner: (code: string) => api.post(`/objects/scan/${code}/notify`),
  getUserProfile: (id: string) => api.get(`/users/${id}/public`),
  listPublic: (params?: object) => api.get('/objects/public', { params }),
};

export const chatApi = {
  history: (matchId: string) => api.get(`/chat/${matchId}/messages`),
};

export const notificationsApi = {
  list: () => api.get('/notifications'),
  markRead: (id: string) => api.patch(`/notifications/${id}`),
  markAllRead: () => api.post('/notifications/read-all'),
  delete: (id: string) => api.delete(`/notifications/${id}`),
  subscribe: (sub: object) => api.post('/notifications/subscribe', sub),
  unsubscribe: (endpoint: string) => api.post('/notifications/unsubscribe', { endpoint }),
};
// Force rebuild 1776022871
// Deploy trigger Sun Apr 12 16:00:33 EDT 2026

// Área de mensagens entre quem achou e o dono (ligada no servidor por MENSAGENS_ATIVO=1)
export type FiltroConversas = 'aguardando_voce' | 'aguardando_dono' | 'abertas' | 'encerradas';
export const conversasApi = {
  config: () => api.get('/conversas/config'),
  resumo: () => api.get('/conversas/resumo'),
  list: (filtro?: FiltroConversas, objeto?: string) => api.get('/conversas', { params: { ...(filtro ? { filtro } : {}), ...(objeto ? { objeto } : {}) } }),
  get: (id: string) => api.get(`/conversas/${id}`),
  criar: (codigo: string, mensagem: string) => api.post('/conversas', { codigo, mensagem }),
  aceitar: (id: string) => api.post(`/conversas/${id}/aceitar`),
  recusar: (id: string) => api.post(`/conversas/${id}/recusar`),
  eOMeu: (id: string) => api.post(`/conversas/${id}/e-o-meu`),
  enviar: (id: string, texto: string) => api.post(`/conversas/${id}/enviar`, { texto }),
  encerrar: (id: string, motivo: 'devolvido' | 'desisti') => api.post(`/conversas/${id}/encerrar`, { motivo }),
  cancelar: (id: string) => api.post(`/conversas/${id}/cancelar`),
  lida: (id: string) => api.post(`/conversas/${id}/lida`),
};
