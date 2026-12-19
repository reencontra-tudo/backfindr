// /furtos-e-roubos/{categoria}: visão geral da categoria (estado). Servida do agregado, sem banco. Categoria desconhecida → 404 (dynamicParams=false + notFound).
import { notFound } from 'next/navigation';
import Pagina from '@/components/furtos-roubos/Pagina';
import { achaLugar, categoriasComDados } from '@/lib/furtos-roubos/dados';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';
import { metadadosDoLugar } from '@/lib/furtos-roubos/meta';

export const revalidate = 86400;
export const dynamicParams = false;
export const generateStaticParams = () => categoriasComDados().map((categoria) => ({ categoria }));

type Props = { params: { categoria: string } };
export function generateMetadata({ params }: Props) {
  const c = conteudoDe(params.categoria); const l = achaLugar(params.categoria);
  return c && l ? metadadosDoLugar(c, l) : {};
}
export default function Page({ params }: Props) {
  const c = conteudoDe(params.categoria); const l = achaLugar(params.categoria);
  if (!c || !l) notFound();
  return <Pagina c={c} l={l} />;
}
