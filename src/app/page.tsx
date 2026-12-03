// Home (servidor). Só monta a página: o conteúdo interativo continua em HomeClient.tsx (idêntico ao de antes).
// O que muda aqui: ocorrências recentes e o rodapé com links entram no HTML do SERVIDOR (links reais para /objeto, /achados-perdidos, /blog e /comunidade),
// para o Google descobrir essas páginas sem executar JavaScript. Revalidação a cada 10 minutos; se a leitura falhar, o bloco simplesmente não aparece.
import HomeClient from './HomeClient';
import OcorrenciasLista from '@/components/OcorrenciasLista';
import RodapePublico from '@/components/RodapePublico';
import { ocorrenciasRecentes } from '@/lib/ocorrenciasRegionais';

export const revalidate = 600;

export default async function HomePage() {
  const recentes = await ocorrenciasRecentes(12);
  return (
    <HomeClient
      extra={
        <>
          <div className="mx-auto max-w-5xl px-5">
            <OcorrenciasLista
              titulo="Ocorrências recentes"
              apoio="Registros de perdidos, achados e roubados feitos há pouco. Abra um para ver os detalhes."
              itens={recentes}
              ligacao={{ href: '/achados-perdidos', texto: 'Ver achados e perdidos por cidade' }}
            />
          </div>
          <RodapePublico />
        </>
      }
    />
  );
}
