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
      content: 'Coletamos apenas os dados necessários: nome completo, endereço de e-mail, telefone (opcional), descrição e fotos dos objetos registrados, localização aproximada do objeto (com sua permissão), as mensagens que você troca na área de mensagens do Backfindr (seção 10), o IMEI de celulares e eletrônicos, se você optar por informá-lo (seção 9), e dados de uso e de navegação (como páginas visitadas, tipo de aparelho e interações, associados ao identificador interno da sua conta quando você está conectado) para medir e melhorar o serviço. Quando você utiliza o login via Google, recebemos apenas seu nome, endereço de e-mail e foto de perfil associados à sua conta Google.',
    },
    {
      title: '2. Como Usamos seus Dados',
      // A REVISAR por quem responde pela política (19/12/2026): esta seção foi alinhada às seções 5 e 8 (decisão do Marcos).
      // CONFIRMAR COM O JURÍDICO: bases legais desta seção (legítimo interesse na medição; consentimento no IMEI). Ver docs/privacidade-confirmar-com-juridico.md.
      content: 'Seus dados são usados para: autenticar sua conta, operar o sistema de QR Codes e matching, enviar notificações sobre seus objetos, mediar comunicações com outros usuários e medir o uso do serviço (seção 8). O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais. Base legal da medição de uso: legítimo interesse do Backfindr em entender e melhorar o serviço (art. 7º, IX, da LGPD); você pode se opor a essa medição pelo e-mail indicado na seção 6. Base legal do IMEI: o seu consentimento (art. 7º, I), dado quando você preenche o campo opcional, que pode ser retirado a qualquer momento (seção 9). Nunca vendemos seus dados a terceiros. Os dados obtidos via Google OAuth são usados estritamente para facilitar seu acesso à plataforma e criar seu perfil de usuário.',
    },
    {
      title: '3. Privacidade nas Comunicações',
      content: 'O aviso de quem achou um objeto seu chega pelo Backfindr. Seu e-mail, seu telefone e sua localização exata não aparecem nas páginas públicas do objeto nem para quem escaneia o QR Code. Se você aceitar o aviso, vocês trocam mensagens na área de mensagens do Backfindr, que não mostra o e-mail nem o telefone do outro participante. Tudo o que você escrever nas mensagens fica visível para a outra pessoa; por isso, não envie telefone, e-mail nem endereço. O Backfindr não garante a identidade de quem avisa nem que haverá resposta. Por quanto tempo guardamos as conversas: seção 10.',
    },
    {
      title: '4. Armazenamento e Segurança',
      content: 'Seus dados são armazenados em servidores seguros com criptografia. Utilizamos HTTPS em todas as comunicações. Senhas são armazenadas com hash bcrypt. Tokens de autenticação expiram automaticamente. O IMEI é guardado cifrado e nunca é exibido em páginas públicas.',
    },
    {
      title: '5. Compartilhamento de Dados',
      // CONFIRMAR COM O JURÍDICO: país de armazenamento da hospedagem e do banco; mecanismo de transferência internacional (art. 33 da LGPD). Ver docs/privacidade-confirmar-com-juridico.md.
      content: 'Compartilhamos dados pessoais com fornecedores de hospedagem e e-mail para operar o serviço e com os fornecedores das ferramentas Google Analytics 4, Microsoft Clarity e PostHog para as finalidades de análise de uso descritas na seção 8. O Microsoft Clarity realiza gravação de sessões de navegação. Também podemos compartilhar dados para cumprir obrigações legais ou ordens judiciais e, quando a base legal aplicável for o consentimento, mediante sua obtenção. Não vendemos dados pessoais. Transferência internacional: o PostHog trata dados nos Estados Unidos; o Google Analytics 4, o Microsoft Clarity e os fornecedores de hospedagem e de e-mail podem tratar dados em outros países, inclusive nos Estados Unidos. Essas transferências são feitas para as finalidades descritas nesta política, com base no art. 33 da LGPD, por meio das cláusulas contratuais e dos compromissos de proteção de dados de cada fornecedor.',
    },
    {
      title: '6. Seus Direitos (LGPD)',
      content: 'De acordo com a Lei Geral de Proteção de Dados (LGPD), você tem direito a: acessar seus dados, corrigir informações incorretas, exportar seus dados, solicitar a exclusão da sua conta e dados, retirar o consentimento que tenha dado (como o do IMEI) e se opor ao tratamento feito com base em legítimo interesse (como a medição de uso). Exerça seus direitos pelo e-mail: privacidade@backfindr.com',
    },
    {
      title: '7. Uso de Dados do Google (Google API Services User Data Policy)',
      content: 'O uso e a transferência de informações recebidas das APIs do Google para qualquer outro aplicativo pelo Backfindr obedecerão à Política de Dados do Usuário dos Serviços de API do Google (Google API Services User Data Policy), incluindo os requisitos de Uso Limitado (Limited Use). Não utilizamos os dados do Google para veicular anúncios.',
    },
    {
      title: '8. Cookies',
      // TEXTO A REVISAR por quem responde pela política (19/12/2026). Decisão do Marcos: consentimento adiado; dados usados internamente, não vendidos.
      // Reincluir Meta Pixel na política no mesmo dia em que o NEXT_PUBLIC_META_PIXEL_ID for configurado (em 19/12/2026 o pixelId vinha como $undefined em produção).
      // PRAZOS DE RETENÇÃO: GA4 14 meses (conferido na tela de configuração do GA4, 19/12/2026); PostHog e Clarity vêm da documentação pública dos fornecedores, NÃO verificados na conta (ver docs/privacidade-confirmar-com-juridico.md, item 4).
      content: 'Utilizamos cookies essenciais para autenticação e preferências de sessão. Também guardamos no seu navegador um cookie próprio, chamado bf_acquisition, para atribuição de origem da visita: ele registra de qual canal você chegou ao Backfindr (parâmetros de campanha, site de origem e página de entrada), é gravado na primeira visita que traz algum sinal de origem e vale por 90 dias, sem ser renovado a cada visita, e é copiado para o seu cadastro se você criar uma conta. Usamos também ferramentas de medição de terceiros para entender como o serviço é usado e melhorá-lo. O Google Analytics 4 mede as páginas visitadas e o uso do site. O Microsoft Clarity registra a interação com a página (como cliques e rolagem) em modo de mascaramento rígido, em que todo o texto da tela é mascarado. O PostHog mede eventos de uso e associa esses eventos ao identificador interno da conta quando você está conectado; a gravação de sessões do PostHog está desativada na configuração do projeto. Desde julho de 2026, o PostHog recebe apenas esse identificador interno, sem e-mail nem nome; dados de cadastro enviados antes dessa data podem continuar armazenados no PostHog. Essas ferramentas podem gravar cookies ou dados no seu navegador e receber informações como páginas visitadas, tipo de aparelho e interações. O Backfindr utiliza esses dados para medir o uso, analisar os fluxos de navegação e melhorar o serviço, com o apoio dos fornecedores indicados na seção 5. Não vendemos dados pessoais. Prazo de retenção da medição, por ferramenta: o Google Analytics 4 guarda dados de evento e de usuário por 14 meses; o PostHog guarda eventos por até 12 meses e não grava sessões; o Microsoft Clarity guarda as gravações por 30 dias, os dados agregados (cliques e mapas de calor) por até 13 meses e as sessões marcadas ou favoritadas por até 9 meses. Você pode bloquear ou limitar cookies e rastreadores nas configurações do seu navegador.',
    },
    {
      title: '9. IMEI do Aparelho (opcional)',
      // CONFIRMAR COM O JURÍDICO: base legal (consentimento) e prazo de retenção do IMEI. Ver docs/privacidade-confirmar-com-juridico.md.
      content: 'Ao registrar um celular ou eletrônico, você pode informar o IMEI (até dois, um por chip). É opcional. Finalidade: usar o IMEI apenas como chave interna para avisar você, ou quem registrou o aparelho como achado, quando outro cadastro do Backfindr traz o mesmo IMEI. Quem vê: somente você, na edição do seu cadastro. O IMEI não aparece em páginas públicas, buscas, mensagens, e-mails nem notificações, e o aviso de coincidência não traz o IMEI, nem seu nome, telefone ou e-mail; quem recebe o aviso decide se quer conversar. Pode haver revisão interna da equipe do Backfindr em caso de suspeita de fraude ou de IMEI repetido em contas diferentes, sem que o IMEI seja mostrado a outros usuários. Base legal: seu consentimento, que você pode retirar a qualquer momento removendo o IMEI do cadastro. Armazenamento: cifrado. Prazo: guardamos o IMEI enquanto o cadastro do objeto existir; ele é apagado quando você o remove, exclui o objeto ou pede a exclusão da conta (seção 6).',
    },
    {
      title: '10. Conversas entre Quem Achou e o Dono',
      // CONFIRMAR COM O JURÍDICO: prazos de 12 meses e 3 anos e a base legal da guarda. Ver docs/privacidade-confirmar-com-juridico.md.
      content: 'As mensagens trocadas na área de mensagens do Backfindr ficam guardadas para permitir a devolução do objeto e para o caso de você precisar delas depois. Depois que a conversa é encerrada, o conteúdo das mensagens é mantido por 12 meses e então apagado. Se a conversa for denunciada ou entrar em disputa, o conteúdo pode ser mantido por até 3 anos, para apuração e para o exercício de direitos. Você pode pedir a exclusão do conteúdo das suas conversas pelo e-mail da seção 6; atendemos o pedido, salvo quando a guarda for necessária para cumprir obrigação legal, apurar uma denúncia ou exercer direitos em processo. Se você excluir sua conta, o seu nome deixa de ser associado às mensagens.',
    },
    {
      title: '11. Contato DPO',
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
