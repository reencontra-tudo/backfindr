import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Política de Privacidade',
  description: 'Saiba como o Backfindr coleta, usa e protege seus dados pessoais. Transparência total sobre privacidade e segurança da informação.',
  alternates: { canonical: 'https://backfindr.com/privacy' },
  openGraph: {
    title: 'Política de Privacidade | Backfindr',
    description: 'Como coletamos, usamos e protegemos seus dados.',
    url: 'https://backfindr.com/privacy',
    type: 'website',
  },
  robots: { index: true, follow: false },
};

export default function PrivacyPage() {
  const sections = [
    {
      title: '1. Dados que Coletamos',
      // A REVISAR por quem responde pela política (19/12/2026): esta seção foi alinhada às seções 5 e 8 (decisão do Marcos).
      content: 'Coletamos apenas os dados necessários: nome completo, endereço de e-mail, telefone (opcional), descrição e fotos dos objetos registrados, localização aproximada do objeto (com sua permissão), e dados de uso e de navegação (como páginas visitadas, tipo de aparelho e interações, associados ao identificador interno da sua conta quando você está conectado) para medir e melhorar o serviço. Quando você utiliza o login via Google, recebemos apenas seu nome, endereço de e-mail e foto de perfil associados à sua conta Google.',
    },
    {
      title: '2. Como Usamos seus Dados',
      // A REVISAR por quem responde pela política (19/12/2026): esta seção foi alinhada às seções 5 e 8 (decisão do Marcos).
      content: 'Seus dados são usados para: autenticar sua conta, operar o sistema de QR Codes e matching, enviar notificações sobre seus objetos, mediar comunicações com outros usuários e medir o uso do serviço (seção 8). O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais. Base legal da medição de uso: PREENCHER: base legal (legítimo interesse ou consentimento), conforme o revisor. Nunca vendemos seus dados a terceiros. Os dados obtidos via Google OAuth são usados estritamente para facilitar seu acesso à plataforma e criar seu perfil de usuário.',
    },
    {
      title: '3. Privacidade nas Comunicações',
      content: 'Toda comunicação entre usuários é mediada pelo Backfindr. Quando alguém escaneia o QR Code do seu objeto, seu e-mail, telefone ou localização real não são expostos. A comunicação ocorre através do nosso sistema de chat seguro.',
    },
    {
      title: '4. Armazenamento e Segurança',
      content: 'Seus dados são armazenados em servidores seguros com criptografia. Utilizamos HTTPS em todas as comunicações. Senhas são armazenadas com hash bcrypt. Tokens de autenticação expiram automaticamente.',
    },
    {
      title: '5. Compartilhamento de Dados',
      content: 'Compartilhamos dados pessoais com fornecedores de hospedagem e e-mail para operar o serviço e com os fornecedores das ferramentas Google Analytics 4, Microsoft Clarity e PostHog para as finalidades de análise de uso descritas na seção 8. O Microsoft Clarity realiza gravação de sessões de navegação. Também podemos compartilhar dados para cumprir obrigações legais ou ordens judiciais e, quando a base legal aplicável for o consentimento, mediante sua obtenção. Não vendemos dados pessoais. Transferência internacional: o PostHog trata dados nos Estados Unidos; país de tratamento do Google Analytics 4: PREENCHER: país; país de tratamento do Microsoft Clarity: PREENCHER: país; mecanismo de transferência e contratos aplicáveis: PREENCHER: mecanismo e contratos.',
    },
    {
      title: '6. Seus Direitos (LGPD)',
      content: 'De acordo com a Lei Geral de Proteção de Dados (LGPD), você tem direito a: acessar seus dados, corrigir informações incorretas, exportar seus dados, e solicitar a exclusão da sua conta e dados. Exerça seus direitos pelo e-mail: privacidade@backfindr.com',
    },
    {
      title: '7. Uso de Dados do Google (Google API Services User Data Policy)',
      content: 'O uso e a transferência de informações recebidas das APIs do Google para qualquer outro aplicativo pelo Backfindr obedecerão à Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data Policy), incluindo os requisitos de Uso Limitado (Limited Use). Não utilizamos os dados do Google para veicular anúncios.',
    },
    {
      title: '8. Cookies',
      // TEXTO A REVISAR por quem responde pela política (19/12/2026). Decisão do Marcos: consentimento adiado; dados usados internamente, não vendidos.
      // Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado (em 19/12/2026 o pixelId vinha como $undefined em produção).
      content: 'Utilizamos cookies essenciais para autenticação e preferências de sessão. Também guardamos no seu navegador um cookie próprio, chamado bf_acquisition, para atribuição de origem da visita: ele registra de qual canal você chegou ao Backfindr (parâmetros de campanha, site de origem e página de entrada), é gravado na primeira visita que traz algum sinal de origem e vale por 90 dias, sem ser renovado a cada visita, e é copiado para o seu cadastro se você criar uma conta. Usamos também ferramentas de medição de terceiros para entender como o serviço é usado e melhorá-lo. O Google Analytics 4 mede as páginas visitadas e o uso do site. O Microsoft Clarity registra a interação com a página (como cliques e rolagem) em modo de mascaramento rígido, em que todo o texto da tela é mascarado. O PostHog mede eventos de uso e associa esses eventos ao identificador interno da conta quando você está conectado; a gravação de sessões do PostHog está desativada na configuração do projeto. Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog. Essas ferramentas podem gravar cookies ou dados no seu navegador e receber informações como páginas visitadas, tipo de aparelho e interações. O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais. Prazo de retenção: Google Analytics 4: PREENCHER: prazo; Microsoft Clarity: PREENCHER: prazo; PostHog: PREENCHER: prazo. Você pode bloquear ou limitar cookies e rastreadores nas configurações do seu navegador.',
    },
    {
      title: '9. Contato DPO',
      content: 'Encarregado de Proteção de Dados: privacidade@backfindr.com. Responderemos em até 15 dias úteis.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#080b0f] text-white">
      <nav className="border-b border-white/[0.06] px-5 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-teal-500 flex items-center justify-center">
            <MapPin className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
          </div>
          <span className="text-white font-semibold text-[15px]">Backfindr</span>
        </Link>
      </nav>

      <div className="max-w-2xl mx-auto px-5 py-12">
        <div className="mb-10">
          <p className="text-teal-500 text-xs uppercase tracking-widest mb-3">Legal</p>
          <h1 className="text-3xl font-bold text-white tracking-tight mb-2">Política de Privacidade</h1>
          <p className="text-white/30 text-sm">Última atualização: Dezembro de 2026</p>
        </div>

        <div className="space-y-8">
          {sections.map(s => (
            <div key={s.title}>
              <h2 className="text-white font-semibold mb-2">{s.title}</h2>
              <p className="text-white/40 text-sm leading-relaxed">{s.content}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-white/[0.06] flex items-center justify-between">
          <Link href="/terms" className="text-teal-400 hover:text-teal-300 text-sm transition-colors">
            Termos de Uso →
          </Link>
          <Link href="/" className="text-white/30 hover:text-white text-sm transition-colors">
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
