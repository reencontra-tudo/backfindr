// Rodapé comum das páginas PÚBLICAS: links reais (<a href>) no HTML do servidor para as áreas que o Google precisa descobrir.
// Sem estado, sem efeitos. O link para o Feed vale SÓ AQUI (rodapé comum, inclusive o da home): fora do menu principal (decisão do fundador, 03/12/2026, que
// refina a de 12/11/2026). Não colocar o Feed em Navbar nem em menus.
// O link para o hub /furtos-e-roubos (Mapa de Ocorrências) também vale SÓ AQUI, no rodapé comum (autorizado pelo Marcos em 22/12/2026; antes o piloto não tinha link). Não colocar em Navbar,
// menus nem home fora do rodapé. Aponta só para o hub (index,follow, onda 1); nunca para /furtos-e-roubos/cartao/… (noindex).
// As cidades abaixo são capitais e cidades que EXISTEM em `municipalities` (conferido em 03/12/2026); a página da cidade devolve 404 se um slug sumir,
// e o teste `tests/ocorrencias-regionais.test.ts` trava a lista inteira contra o banco de teste quando há TEST_DATABASE_URL.
import Link from 'next/link';

export const CIDADES_DO_RODAPE: ReadonlyArray<{ slug: string; nome: string }> = [
  { slug: 'sao-paulo', nome: 'São Paulo' },
  { slug: 'rio-de-janeiro', nome: 'Rio de Janeiro' },
  { slug: 'belo-horizonte', nome: 'Belo Horizonte' },
  { slug: 'brasilia', nome: 'Brasília' },
  { slug: 'salvador', nome: 'Salvador' },
  { slug: 'fortaleza', nome: 'Fortaleza' },
  { slug: 'curitiba', nome: 'Curitiba' },
  { slug: 'porto-alegre', nome: 'Porto Alegre' },
  { slug: 'recife', nome: 'Recife' },
  { slug: 'goiania', nome: 'Goiânia' },
  { slug: 'manaus', nome: 'Manaus' },
  { slug: 'belem', nome: 'Belém' },
];

const link = 'text-white/55 hover:text-white transition-colors';

export default function RodapePublico() {
  return (
    <nav aria-label="Explore o Backfindr" data-rodape-publico className="border-t border-white/[0.06] px-5 py-8">
      <div className="mx-auto max-w-5xl">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
          <li><Link href="/achados-perdidos" className={link}>Achados e perdidos por cidade</Link></li>
          <li><Link href="/feed" className={link}>Ocorrências recentes (Feed)</Link></li>
          <li><Link href="/furtos-e-roubos" className={link}>Furtos e roubos de celular</Link></li>
          <li><Link href="/blog" className={link}>Blog</Link></li>
          <li><Link href="/comunidade" className={link}>Comunidade</Link></li>
        </ul>
        <p className="mt-5 mb-2 text-xs uppercase tracking-wide text-white/35">Achados e perdidos nas principais cidades</p>
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          {CIDADES_DO_RODAPE.map((c) => (
            <li key={c.slug}><Link href={`/achados-perdidos/${c.slug}`} className={link}>{c.nome}</Link></li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
