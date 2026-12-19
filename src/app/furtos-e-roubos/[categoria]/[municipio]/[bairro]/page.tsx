import { notFound } from 'next/navigation';
import Pagina from '@/components/furtos-roubos/Pagina';
import { achaLugar, lugaresDe, categoriasComDados } from '@/lib/furtos-roubos/dados';
import { conteudoDe } from '@/lib/furtos-roubos/categorias';
import { metadadosDoLugar } from '@/lib/furtos-roubos/meta';

export const revalidate = 86400;
export const dynamicParams = false;
export const generateStaticParams = () => categoriasComDados().flatMap((categoria) => lugaresDe(categoria).filter((l) => l.nivel === 'bairro').map((l) => ({ categoria, municipio: l.municipio_slug!, bairro: l.slug })));

type Props = { params: { categoria: string; municipio: string; bairro: string } };
export function generateMetadata({ params }: Props) {
  const c = conteudoDe(params.categoria); const l = achaLugar(params.categoria, params.municipio, params.bairro);
  return c && l ? metadadosDoLugar(c, l) : {};
}
export default function Page({ params }: Props) {
  const c = conteudoDe(params.categoria); const l = achaLugar(params.categoria, params.municipio, params.bairro);
  if (!c || !l) notFound();
  return <Pagina c={c} l={l} />;
}
