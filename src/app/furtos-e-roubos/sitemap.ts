// /furtos-e-roubos/sitemap.xml: só as páginas da onda atual (src/lib/furtos-roubos/ondas.ts). Estático: sem banco e com data fixa (nunca a data do momento).
// Não altera o sitemap principal, o de /achados-perdidos nem o robots.txt (o Marcos envia este pelo Search Console).
import type { MetadataRoute } from 'next';
import { DADOS_ATUALIZADOS_EM, urlsDoSitemap } from '@/lib/furtos-roubos/ondas';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(`${DADOS_ATUALIZADOS_EM}T00:00:00.000Z`);
  return urlsDoSitemap().map((url) => ({ url, lastModified }));
}
